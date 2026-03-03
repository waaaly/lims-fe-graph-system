import { CodeGraph, RAGChunk, CodeNode, BusinessDomain, GraphEdge } from '../types';

/**
 * RAG Chunk 生成器配置
 */
export interface ChunkGeneratorConfig {
  chunkTypes: string[];
  chunkSize: Record<string, number>;
  embedding: {
    dimension: number;
    injectGraphContext: boolean;
    includeRelations: boolean;
  };
  metadata: {
    includeDependencies: boolean;
    includeBusinessDomain: boolean;
    includeKeywords: boolean;
    maxKeywords: number;
  };
}

/**
 * 优化后的 RAG Chunk 生成器配置
 */
export interface OptimizedChunkGeneratorConfig extends ChunkGeneratorConfig {
  performance?: {
    enableCaching?: boolean;
    batchSize?: number;
    parallelProcessing?: boolean;
    maxConcurrency?: number;
    useBatchedIO?: boolean;
    similarityThreshold?: number;
    maxSimilarChunks?: number;
  };
}

/**
 * Chunk 生成器（优化版）
 */
export class ChunkGenerator {
  private config: ChunkGeneratorConfig;
  private performanceMonitor: PerformanceMonitor;
  private cache: Map<string, RAGChunk> = new Map();
  private cacheEnabled: boolean;
  private batchSize: number;
  private parallelProcessing: boolean;
  private maxConcurrency: number;
  private useBatchedIO: boolean;
  private similarityThreshold: number;
  private maxSimilarChunks: number;

  constructor(config: ChunkGeneratorConfig & {
    performance?: {
      enableCaching?: boolean;
      batchSize?: number;
      parallelProcessing?: boolean;
      maxConcurrency?: number;
      useBatchedIO?: boolean;
      similarityThreshold?: number;
      maxSimilarChunks?: number;
    };
  }) {
    this.config = config;
    this.performanceMonitor = new PerformanceMonitor();
    this.cacheEnabled = config.performance?.enableCaching || false;
    this.batchSize = config.performance?.batchSize || 50;
    this.parallelProcessing = config.performance?.parallelProcessing || false;
    this.maxConcurrency = config.performance?.maxConcurrency || 4;
    this.useBatchedIO = config.performance?.useBatchedIO || false;
    this.similarityThreshold = config.performance?.similarityThreshold || 0.2;
    this.maxSimilarChunks = config.performance?.maxSimilarChunks || 5;
  }

  /**
   * 生成所有 RAG Chunk（优化版）
   */
  async generate(graph: CodeGraph): Promise<RAGChunk[]> {
    this.performanceMonitor.start('总生成时间');
    console.log('开始生成 RAG Chunk（优化版）...');
    console.log(`图谱包含 ${graph.nodes.length} 个节点, ${graph.flows.length} 个流程`);

    const chunks: RAGChunk[] = [];

    // 生成组件级 chunk
    if (this.config.chunkTypes.includes('component')) {
      this.performanceMonitor.start('组件chunk生成');
      const componentChunks = this.parallelProcessing 
        ? await this.generateComponentChunksParallel(graph)
        : this.generateComponentChunks(graph);
      chunks.push(...componentChunks);
      this.performanceMonitor.end('组件chunk生成');
    }

    // 生成 API 级 chunk
    if (this.config.chunkTypes.includes('api')) {
      this.performanceMonitor.start('API chunk生成');
      const apiChunks = this.parallelProcessing 
        ? await this.generateApiChunksParallel(graph)
        : this.generateApiChunks(graph);
      chunks.push(...apiChunks);
      this.performanceMonitor.end('API chunk生成');
    }

    // 生成 Store 级 chunk
    if (this.config.chunkTypes.includes('store')) {
      this.performanceMonitor.start('Store chunk生成');
      const storeChunks = this.parallelProcessing 
        ? await this.generateStoreChunksParallel(graph)
        : this.generateStoreChunks(graph);
      chunks.push(...storeChunks);
      this.performanceMonitor.end('Store chunk生成');
    }

    // 生成业务流程级 chunk
    if (this.config.chunkTypes.includes('flow')) {
      this.performanceMonitor.start('流程chunk生成');
      const flowChunks = this.generateFlowChunks(graph);
      chunks.push(...flowChunks);
      this.performanceMonitor.end('流程chunk生成');
    }

    // 生成 chunk 关系
    this.performanceMonitor.start('chunk关系生成');
    this.generateOptimizedChunkRelations(chunks, graph);
    this.performanceMonitor.end('chunk关系生成');

    // 生成 Embedding（优化版）
    if (this.config.embedding.injectGraphContext) {
      this.performanceMonitor.start('嵌入向量生成');
      this.generateOptimizedEmbeddings(chunks, graph);
      this.performanceMonitor.end('嵌入向量生成');
    }

    this.performanceMonitor.end('总生成时间');
    console.log(`RAG Chunk 生成完成: ${chunks.length} 个 chunk`);
    
    // 打印性能统计
    this.performanceMonitor.printStats();
    this.performanceMonitor.measureMemory('生成完成后');

    return chunks;
  }

  /**
   * 生成组件级 chunk
   */
  private generateComponentChunks(graph: CodeGraph): RAGChunk[] {
    const chunks: RAGChunk[] = [];
    const componentNodes = graph.nodes.filter(node => node.type === 'component');

    console.log(`  生成组件级 chunk: ${componentNodes.length} 个组件`);

    componentNodes.forEach(node => {
      const chunk = this.createComponentChunk(node, graph);
      chunks.push(chunk);
    });

    return chunks;
  }

  /**
   * 生成 API 级 chunk
   */
  private generateApiChunks(graph: CodeGraph): RAGChunk[] {
    const chunks: RAGChunk[] = [];
    const apiNodes = graph.nodes.filter(node => node.type === 'api');

    console.log(`  生成 API 级 chunk: ${apiNodes.length} 个 API`);

    apiNodes.forEach(node => {
      const chunk = this.createApiChunk(node, graph);
      chunks.push(chunk);
    });

    return chunks;
  }

  /**
   * 生成 Store 级 chunk
   */
  private generateStoreChunks(graph: CodeGraph): RAGChunk[] {
    const chunks: RAGChunk[] = [];
    const storeNodes = graph.nodes.filter(node => node.type === 'store');

    console.log(`  生成 Store 级 chunk: ${storeNodes.length} 个 Store`);

    storeNodes.forEach(node => {
      const chunk = this.createStoreChunk(node, graph);
      chunks.push(chunk);
    });

    return chunks;
  }

  /**
   * 并行生成组件级 chunk
   */
  private async generateComponentChunksParallel(graph: CodeGraph): Promise<RAGChunk[]> {
    const componentNodes = graph.nodes.filter(node => node.type === 'component');
    console.log(`  并行生成组件级 chunk: ${componentNodes.length} 个组件`);

    // 将组件分批处理
    const batches: CodeNode[][] = [];
    for (let i = 0; i < componentNodes.length; i += this.batchSize) {
      batches.push(componentNodes.slice(i, i + this.batchSize));
    }

    // 限制并发数
    const results: RAGChunk[][] = [];
    for (let i = 0; i < batches.length; i += this.maxConcurrency) {
      const currentBatches = batches.slice(i, i + this.maxConcurrency);
      console.log(`    处理批次 ${Math.floor(i / this.maxConcurrency) + 1}/${Math.ceil(batches.length / this.maxConcurrency)}`);
      
      const batchPromises = currentBatches.map((batch, batchIndex) => 
        this.processBatch(batch, graph, `组件批次 ${i / this.maxConcurrency + batchIndex + 1}`)
      );
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results.flat();
  }

  /**
   * 处理单个批次
   */
  private async processBatch(nodes: CodeNode[], graph: CodeGraph, batchName: string): Promise<RAGChunk[]> {
    this.performanceMonitor.start(batchName);
    
    const chunks = nodes.map(node => {
      if (this.cacheEnabled) {
        return this.createCachedComponentChunk(node, graph);
      }
      return this.createComponentChunk(node, graph);
    });
    
    this.performanceMonitor.end(batchName);
    return chunks;
  }

  /**
   * 并行生成 API 级 chunk
   */
  private async generateApiChunksParallel(graph: CodeGraph): Promise<RAGChunk[]> {
    const apiNodes = graph.nodes.filter(node => node.type === 'api');
    console.log(`  并行生成 API 级 chunk: ${apiNodes.length} 个 API`);

    // 将 API 分批处理
    const batches: CodeNode[][] = [];
    for (let i = 0; i < apiNodes.length; i += this.batchSize) {
      batches.push(apiNodes.slice(i, i + this.batchSize));
    }

    // 限制并发数
    const results: RAGChunk[][] = [];
    for (let i = 0; i < batches.length; i += this.maxConcurrency) {
      const currentBatches = batches.slice(i, i + this.maxConcurrency);
      
      const batchPromises = currentBatches.map((batch, batchIndex) => 
        this.processApiBatch(batch, graph, `API批次 ${i / this.maxConcurrency + batchIndex + 1}`)
      );
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results.flat();
  }

  /**
   * 处理 API 批次
   */
  private async processApiBatch(nodes: CodeNode[], graph: CodeGraph, batchName: string): Promise<RAGChunk[]> {
    this.performanceMonitor.start(batchName);
    
    const chunks = nodes.map(node => this.createApiChunk(node, graph));
    
    this.performanceMonitor.end(batchName);
    return chunks;
  }

  /**
   * 并行生成 Store 级 chunk
   */
  private async generateStoreChunksParallel(graph: CodeGraph): Promise<RAGChunk[]> {
    const storeNodes = graph.nodes.filter(node => node.type === 'store');
    console.log(`  并行生成 Store 级 chunk: ${storeNodes.length} 个 Store`);

    // 将 Store 分批处理
    const batches: CodeNode[][] = [];
    for (let i = 0; i < storeNodes.length; i += this.batchSize) {
      batches.push(storeNodes.slice(i, i + this.batchSize));
    }

    // 限制并发数
    const results: RAGChunk[][] = [];
    for (let i = 0; i < batches.length; i += this.maxConcurrency) {
      const currentBatches = batches.slice(i, i + this.maxConcurrency);
      
      const batchPromises = currentBatches.map((batch, batchIndex) => 
        this.processStoreBatch(batch, graph, `Store批次 ${i / this.maxConcurrency + batchIndex + 1}`)
      );
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results.flat();
  }

  /**
   * 处理 Store 批次
   */
  private async processStoreBatch(nodes: CodeNode[], graph: CodeGraph, batchName: string): Promise<RAGChunk[]> {
    this.performanceMonitor.start(batchName);
    
    const chunks = nodes.map(node => this.createStoreChunk(node, graph));
    
    this.performanceMonitor.end(batchName);
    return chunks;
  }

  /**
   * 生成业务流程级 chunk
   */
  private generateFlowChunks(graph: CodeGraph): RAGChunk[] {
    const chunks: RAGChunk[] = [];

    console.log(`  生成业务流程级 chunk: ${graph.flows.length} 个业务流程`);

    graph.flows.forEach(flow => {
      const chunk = this.createFlowChunk(flow, graph);
      chunks.push(chunk);
    });

    return chunks;
  }

  /**
   * 创建组件 chunk
   */
  private createComponentChunk(node: CodeNode, graph: CodeGraph): RAGChunk {
    const content = this.generateComponentContent(node, graph);

    const chunk: RAGChunk = {
      id: `chunk:component:${node.id}`,
      type: 'component',
      content,
      metadata: {
        sourceNode: node.id,
        businessDomains: this.config.metadata.includeBusinessDomain ? node.businessDomains : [],
        dependencies: this.config.metadata.includeDependencies ? node.dependencies : [],
        keywords: this.config.metadata.includeKeywords ? node.keywords.slice(0, this.config.metadata.maxKeywords) : [],
        size: content.length
      },
      chunkRelations: {
        parentChunks: [],
        childChunks: [],
        relatedFlows: [],
        similarChunks: []
      }
    };

    return chunk;
  }

  /**
   * 创建 API chunk
   */
  private createApiChunk(node: CodeNode, graph: CodeGraph): RAGChunk {
    const content = this.generateApiContent(node, graph);

    const chunk: RAGChunk = {
      id: `chunk:api:${node.id}`,
      type: 'api',
      content,
      metadata: {
        sourceNode: node.id,
        businessDomains: this.config.metadata.includeBusinessDomain ? node.businessDomains : [],
        dependencies: this.config.metadata.includeDependencies ? node.dependencies : [],
        keywords: this.config.metadata.includeKeywords ? node.keywords.slice(0, this.config.metadata.maxKeywords) : [],
        size: content.length
      },
      chunkRelations: {
        parentChunks: [],
        childChunks: [],
        relatedFlows: [],
        similarChunks: []
      }
    };

    return chunk;
  }

  /**
   * 创建 Store chunk
   */
  private createStoreChunk(node: CodeNode, graph: CodeGraph): RAGChunk {
    const content = this.generateStoreContent(node, graph);

    const chunk: RAGChunk = {
      id: `chunk:store:${node.id}`,
      type: 'store',
      content,
      metadata: {
        sourceNode: node.id,
        businessDomains: this.config.metadata.includeBusinessDomain ? node.businessDomains : [],
        dependencies: this.config.metadata.includeDependencies ? node.dependencies : [],
        keywords: this.config.metadata.includeKeywords ? node.keywords.slice(0, this.config.metadata.maxKeywords) : [],
        size: content.length
      },
      chunkRelations: {
        parentChunks: [],
        childChunks: [],
        relatedFlows: [],
        similarChunks: []
      }
    };

    return chunk;
  }

  /**
   * 创建业务流程 chunk
   */
  private createFlowChunk(flow: any, graph: CodeGraph): RAGChunk {
    const content = this.generateFlowContent(flow, graph);

    const chunk: RAGChunk = {
      id: `chunk:flow:${flow.id}`,
      type: 'flow',
      content,
      metadata: {
        sourceNode: flow.id,
        businessDomains: [flow.businessDomain],
        dependencies: flow.codeNodes,
        keywords: this.extractFlowKeywords(flow, graph),
        size: content.length
      },
      chunkRelations: {
        parentChunks: [],
        childChunks: [],
        relatedFlows: [],
        similarChunks: []
      }
    };

    return chunk;
  }

  /**
   * 生成组件内容
   */
  private generateComponentContent(node: CodeNode, graph: CodeGraph): string {
    let content = `组件名称: ${node.name}\n`;
    content += `文件路径: ${node.filePath}\n`;
    content += `组件类型: ${node.type}\n\n`;

    // 业务域
    if (node.businessDomains.length > 0) {
      content += `业务域: ${node.businessDomains.join('、')}\n`;
    }

    // 描述
    if (node.description) {
      content += `描述: ${node.description}\n`;
    }

    // 依赖信息
    if (node.dependencies.length > 0) {
      content += `\n主要依赖:\n`;
      const topDependencies = node.dependencies.slice(0, 10);
      topDependencies.forEach(depId => {
        const depNode = graph.nodes.find(n => n.id === depId);
        if (depNode) {
          content += `  - ${depNode.name} (${depNode.type})\n`;
        }
      });

      if (node.dependencies.length > 10) {
        content += `  ... 还有 ${node.dependencies.length - 10} 个依赖\n`;
      }
    }

    // 反向依赖（被谁使用）
    const dependents = graph.enrichment.reverseIndex?.[node.id] || [];
    if (dependents.length > 0) {
      content += `\n被以下组件使用:\n`;
      const topDependents = dependents.slice(0, 10);
      topDependents.forEach(depId => {
        const depNode = graph.nodes.find(n => n.id === depId);
        if (depNode) {
          content += `  - ${depNode.name} (${depNode.type})\n`;
        }
      });

      if (dependents.length > 10) {
        content += `  ... 还有 ${dependents.length - 10} 个使用者\n`;
      }
    }

    // 影响分析
    const impactAnalysis = graph.enrichment.impactAnalysis?.[node.id];
    if (impactAnalysis) {
      content += `\n影响分析:\n`;
      content += `  - 直接影响: ${impactAnalysis.directImpact.length} 个节点\n`;
      content += `  - 传递影响: ${impactAnalysis.transitiveImpact.length} 个节点\n`;
      content += `  - 风险评分: ${impactAnalysis.riskScore.toFixed(3)}\n`;
    }

    // 关键词
    if (node.keywords.length > 0) {
      content += `\n关键词: ${node.keywords.join('、')}\n`;
    }

    // 截断到指定大小
    const maxSize = this.config.chunkSize.component || 1000;
    if (content.length > maxSize) {
      content = content.substring(0, maxSize - 3) + '...';
    }

    return content;
  }

  /**
   * 生成 API 内容
   */
  private generateApiContent(node: CodeNode, graph: CodeGraph): string {
    let content = `API 名称: ${node.name}\n`;
    content += `文件路径: ${node.filePath}\n`;
    content += `API 类型: ${node.type}\n\n`;

    // 端点信息
    if (node.metadata?.endpointPath) {
      content += `端点路径: ${node.metadata.endpointPath}\n`;
    }

    // 业务域
    if (node.businessDomains.length > 0) {
      content += `业务域: ${node.businessDomains.join('、')}\n`;
    }

    // 被哪些组件调用
    const callers = graph.edges
      .filter(edge => edge.target === node.id && edge.type === 'calls')
      .map(edge => edge.source);

    if (callers.length > 0) {
      content += `\n被以下组件调用:\n`;
      const topCallers = callers.slice(0, 10);
      topCallers.forEach(callerId => {
        const callerNode = graph.nodes.find(n => n.id === callerId);
        if (callerNode) {
          content += `  - ${callerNode.name} (${callerNode.type})\n`;
        }
      });

      if (callers.length > 10) {
        content += `  ... 还有 ${callers.length - 10} 个调用者\n`;
      }
    }

    // 调用哪些其他 API
    const calledApis = graph.edges
      .filter(edge => edge.source === node.id && edge.type === 'calls')
      .map(edge => edge.target);

    if (calledApis.length > 0) {
      content += `\n调用以下 API:\n`;
      calledApis.forEach(apiId => {
        const apiNode = graph.nodes.find(n => n.id === apiId);
        if (apiNode) {
          content += `  - ${apiNode.name} (${apiNode.type})\n`;
        }
      });
    }

    // 影响分析
    const impactAnalysis = graph.enrichment.impactAnalysis?.[node.id];
    if (impactAnalysis) {
      content += `\n影响分析:\n`;
      content += `  - 直接影响: ${impactAnalysis.directImpact.length} 个组件\n`;
      content += `  - 风险评分: ${impactAnalysis.riskScore.toFixed(3)}\n`;
    }

    // 截断到指定大小
    const maxSize = this.config.chunkSize.api || 800;
    if (content.length > maxSize) {
      content = content.substring(0, maxSize - 3) + '...';
    }

    return content;
  }

  /**
   * 生成 Store 内容
   */
  private generateStoreContent(node: CodeNode, graph: CodeGraph): string {
    let content = `Store 名称: ${node.name}\n`;
    content += `文件路径: ${node.filePath}\n`;
    content += `Store 类型: ${node.type}\n\n`;

    // 业务域
    if (node.businessDomains.length > 0) {
      content += `业务域: ${node.businessDomains.join('、')}\n`;
    }

    // 被哪些组件引用
    const referrers = graph.edges
      .filter(edge => edge.target === node.id && edge.type === 'references')
      .map(edge => edge.source);

    if (referrers.length > 0) {
      content += `\n被以下组件引用:\n`;
      const topReferrers = referrers.slice(0, 10);
      topReferrers.forEach(referrerId => {
        const referrerNode = graph.nodes.find(n => n.id === referrerId);
        if (referrerNode) {
          content += `  - ${referrerNode.name} (${referrerNode.type})\n`;
        }
      });

      if (referrers.length > 10) {
        content += `  ... 还有 ${referrers.length - 10} 个引用者\n`;
      }
    }

    // 影响分析（Store 变更影响大）
    const impactAnalysis = graph.enrichment.impactAnalysis?.[node.id];
    if (impactAnalysis) {
      content += `\n影响分析:\n`;
      content += `  - 直接影响: ${impactAnalysis.directImpact.length} 个组件\n`;
      content += `  - 传递影响: ${impactAnalysis.transitiveImpact.length} 个组件\n`;
      content += `  - 风险评分: ${impactAnalysis.riskScore.toFixed(3)} (高风险)\n`;

      // 显示关键路径
      if (impactAnalysis.criticalPaths && impactAnalysis.criticalPaths.length > 0) {
        content += `  - 关键路径示例:\n`;
        const firstPath = impactAnalysis.criticalPaths[0];
        firstPath.slice(0, 3).forEach(nodeId => {
          const pathNode = graph.nodes.find(n => n.id === nodeId);
          if (pathNode) {
            content += `    -> ${pathNode.name}\n`;
          }
        });
        if (firstPath.length > 3) {
          content += `    ... 还有 ${firstPath.length - 3} 个节点\n`;
        }
      }
    }

    // 截断到指定大小
    const maxSize = this.config.chunkSize.store || 1200;
    if (content.length > maxSize) {
      content = content.substring(0, maxSize - 3) + '...';
    }

    return content;
  }

  /**
   * 生成业务流程内容
   */
  private generateFlowContent(flow: any, graph: CodeGraph): string {
    let content = `业务流程: ${flow.name}\n`;
    content += `业务域: ${flow.businessDomain}\n`;
    content += `描述: ${flow.description}\n\n`;

    // 流程指标
    content += `流程指标:\n`;
    content += `  - 节点数: ${flow.nodes.length}\n`;
    content += `  - 边数: ${flow.edges.length}\n`;
    content += `  - 复杂度: ${flow.complexity.toFixed(3)}\n`;
    content += `  - 平均路径长度: ${flow.avgPathLength.toFixed(2)}\n`;
    content += `  - 关键路径长度: ${flow.criticalPathLength}\n\n`;

    // 流程步骤
    content += `主要步骤:\n`;
    flow.sequence.slice(0, 10).forEach((step: any) => {
      content += `  ${step.step}. ${step.action}\n`;

      if (step.codeNodeId) {
        const codeNode = graph.nodes.find(n => n.id === step.codeNodeId);
        if (codeNode) {
          content += `     对应代码: ${codeNode.name} (${codeNode.type})\n`;
        }
      }

      if (step.conditions && step.conditions.length > 0) {
        content += `     条件: ${step.conditions.join('、')}\n`;
      }
    });

    if (flow.sequence.length > 10) {
      content += `  ... 还有 ${flow.sequence.length - 10} 个步骤\n`;
    }

    // 涉及的组件
    content += `\n涉及的主要组件:\n`;
    const componentNodes = flow.codeNodes
      .map((nodeId: string) => graph.nodes.find(n => n.id === nodeId))
      .filter(Boolean)
      .filter((node: any) => node.type === 'component')
      .slice(0, 10);

    componentNodes.forEach((node: any) => {
      content += `  - ${node.name} (${node.filePath})\n`;
    });

    if (componentNodes.length > 10) {
      content += `  ... 还有 ${flow.codeNodes.length - componentNodes.length} 个代码节点\n`;
    }

    // 截断到指定大小
    const maxSize = this.config.chunkSize.flow || 2000;
    if (content.length > maxSize) {
      content = content.substring(0, maxSize - 3) + '...';
    }

    return content;
  }

  /**
   * 提取流程关键词
   */
  private extractFlowKeywords(flow: any, graph: CodeGraph): string[] {
    const keywords = new Set<string>();

    // 从流程名称提取
    flow.name.split(/[\s\-_]+/).forEach((word: string) => {
      if (word.length > 1) {
        keywords.add(word.toLowerCase());
      }
    });

    // 从涉及的节点提取关键词
    flow.codeNodes.slice(0, 10).forEach((nodeId: string) => {
      const node = graph.nodes.find(n => n.id === nodeId);
      if (node) {
        node.keywords.slice(0, 3).forEach(keyword => {
          keywords.add(keyword.toLowerCase());
        });
      }
    });

    return Array.from(keywords).slice(0, this.config.metadata.maxKeywords);
  }

  /**
   * 优化后的 chunk 关系生成
   */
  private generateOptimizedChunkRelations(chunks: RAGChunk[], graph: CodeGraph): void {
    console.log('  生成优化的 chunk 关系...');
    
    // 构建索引以提高查找效率
    const chunkMap = new Map(chunks.map(chunk => [chunk.id, chunk]));
    
    // 构建类型索引
    const typeIndex = new Map<string, RAGChunk[]>();
    chunks.forEach(chunk => {
      if (!typeIndex.has(chunk.type)) {
        typeIndex.set(chunk.type, []);
      }
      typeIndex.get(chunk.type)!.push(chunk);
    });
    
    // 构建业务域索引
    const domainIndex = new Map<string, RAGChunk[]>();
    chunks.forEach(chunk => {
      chunk.metadata.businessDomains.forEach(domain => {
        if (!domainIndex.has(domain)) {
          domainIndex.set(domain, []);
        }
        domainIndex.get(domain)!.push(chunk);
      });
    });
    
    // 并行处理关系建立
    const relationPromises = chunks.map((chunk, index) => {
      return new Promise<void>((resolve) => {
        // 根据依赖关系建立父子关系
        const dependencies = chunk.metadata.dependencies;
        dependencies.forEach(depId => {
          const depChunk = this.findChunkForNode(depId, chunkMap);
          if (depChunk && depChunk.id !== chunk.id) {
            if (!chunk.chunkRelations.parentChunks.includes(depChunk.id)) {
              chunk.chunkRelations.parentChunks.push(depChunk.id);
            }
            if (!depChunk.chunkRelations.childChunks.includes(chunk.id)) {
              depChunk.chunkRelations.childChunks.push(chunk.id);
            }
          }
        });
        
        // 查找相关业务流程
        if (chunk.type === 'component' || chunk.type === 'api' || chunk.type === 'store') {
          const relatedFlows = graph.flows.filter(flow =>
            flow.codeNodes.includes(chunk.metadata.sourceNode)
          );
          chunk.chunkRelations.relatedFlows = relatedFlows.map(flow => `chunk:flow:${flow.id}`);
        }
        
        // 使用索引查找相似 chunk
        const similarChunks = this.findSimilarChunksOptimized(chunk, chunks, typeIndex, domainIndex);
        chunk.chunkRelations.similarChunks = similarChunks.map(c => c.id);
        
        resolve();
      });
    });
    
    // 等待所有关系建立完成
    Promise.all(relationPromises).then(() => {
      console.log('  chunk 关系生成完成');
    });
  }

  /**
   * 查找节点对应的 chunk
   */
  private findChunkForNode(nodeId: string, chunkMap: Map<string, RAGChunk>): RAGChunk | null {
    // 尝试各种 chunk 类型
    const possibleIds = [
      `chunk:component:${nodeId}`,
      `chunk:api:${nodeId}`,
      `chunk:store:${nodeId}`,
      nodeId // flow chunk 的 ID 就是 flow.id
    ];

    for (const id of possibleIds) {
      const chunk = chunkMap.get(id);
      if (chunk) {
        return chunk;
      }
    }

    return null;
  }

  /**
   * 优化后的相似度计算 - 使用索引预筛选
   */
  private findSimilarChunksOptimized(
    chunk: RAGChunk, 
    allChunks: RAGChunk[], 
    typeIndex: Map<string, RAGChunk[]>,
    domainIndex: Map<string, RAGChunk[]>
  ): RAGChunk[] {
    // 使用索引快速筛选候选 chunk
    const candidates = new Set<RAGChunk>();
    
    // 相同类型的 chunk
    const sameTypeChunks = typeIndex.get(chunk.type) || [];
    sameTypeChunks.forEach(c => candidates.add(c));
    
    // 相同业务域的 chunk
    chunk.metadata.businessDomains.forEach(domain => {
      const sameDomainChunks = domainIndex.get(domain) || [];
      sameDomainChunks.forEach(c => candidates.add(c));
    });
    
    // 只对候选 chunk 计算相似度
    const similar: Array<{ chunk: RAGChunk; score: number }> = [];
    
    candidates.forEach(otherChunk => {
      if (otherChunk.id === chunk.id) {
        return;
      }
      
      let score = 0;
      
      // 相同类型的 chunk 更相似
      if (otherChunk.type === chunk.type) {
        score += 0.3;
      }
      
      // 相同业务域的 chunk 更相似
      const commonDomains = chunk.metadata.businessDomains.filter(domain =>
        otherChunk.metadata.businessDomains.includes(domain)
      );
      score += commonDomains.length * 0.2;
      
      // 共享关键词的 chunk 更相似
      const commonKeywords = chunk.metadata.keywords.filter(keyword =>
        otherChunk.metadata.keywords.includes(keyword)
      );
      score += commonKeywords.length * 0.1;
      
      if (score > this.similarityThreshold) {
        similar.push({ chunk: otherChunk, score });
      }
    });
    
    // 按相似度排序，返回前N个
    return similar
      .sort((a, b) => b.score - a.score)
      .slice(0, this.maxSimilarChunks)
      .map(item => item.chunk);
  }

  /**
   * 优化后的嵌入向量生成
   */
  private generateOptimizedEmbeddings(chunks: RAGChunk[], graph: CodeGraph): void {
    console.log('  生成优化的嵌入向量...');
    
    // 使用更低的维度
    const dimension = Math.min(this.config.embedding.dimension, 256);
    
    chunks.forEach((chunk, index) => {
      if (index % 100 === 0) {
        console.log(`    生成嵌入向量 ${index + 1}/${chunks.length}`);
      }
      
      // 使用优化的向量生成方法
      const embedding = this.generateOptimizedEmbedding(chunk, dimension);
      
      // 存储 Embedding
      chunk.metadata.embedding = embedding;
      chunk.metadata.embeddingModel = 'graph-injected-optimized';
      chunk.metadata.embeddingTimestamp = new Date().toISOString();
    });
  }

  /**
   * 优化的嵌入向量生成方法
   */
  private generateOptimizedEmbedding(chunk: RAGChunk, dimension: number): number[] {
    const embedding = new Array(dimension).fill(0);
    const content = chunk.content;
    
    // 1. 基于内容的哈希特征（更确定性）
    const contentHash = this.simpleHash(content);
    embedding[0] = (contentHash % 1000) / 1000;
    
    // 2. 类型编码
    const typeEncodings: Record<string, number> = {
      'component': 0.1,
      'api': 0.2,
      'store': 0.3,
      'flow': 0.4
    };
    embedding[1] = typeEncodings[chunk.type] || 0;
    
    // 3. 业务域编码
    if (chunk.metadata.businessDomains.length > 0) {
      const domainIndex = Object.values(BusinessDomain).indexOf(chunk.metadata.businessDomains[0]);
      embedding[2] = domainIndex / Object.values(BusinessDomain).length;
    }
    
    // 4. 基于关键词的特征
    const keywordHash = chunk.metadata.keywords.reduce((hash, keyword) => {
      return hash + this.simpleHash(keyword);
    }, 0);
    embedding[3] = (keywordHash % 1000) / 1000;
    
    // 5. 基于大小的特征
    embedding[4] = Math.min(chunk.metadata.size / 5000, 1);
    
    // 6. 使用伪随机序列（基于内容哈希作为种子）
    const seed = contentHash;
    let random = this.seededRandom(seed);
    for (let i = 5; i < dimension; i++) {
      embedding[i] = random() * 0.1;
    }
    
    return embedding;
  }

  /**
   * 简单哈希函数
   */
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash);
  }

  /**
   * 基于种子的伪随机数生成器
   */
  private seededRandom(seed: number): () => number {
    let m = 0x80000000; // 2**31
    let a = 1103515245;
    let c = 12345;
    let state = seed ? seed : Math.floor(Math.random() * (m - 1));
    
    return function() {
      state = (a * state + c) % m;
      return state / (m - 1);
    };
  }

  /**
   * 创建带缓存的组件 chunk
   */
  private createCachedComponentChunk(node: CodeNode, graph: CodeGraph): RAGChunk {
    const cacheKey = `component:${node.id}:${this.getNodeHash(node)}`;
    
    // 检查缓存
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }
    
    // 生成新的 chunk
    const chunk = this.createComponentChunk(node, graph);
    
    // 存入缓存
    this.cache.set(cacheKey, chunk);
    
    return chunk;
  }

  /**
   * 获取节点哈希值（用于检测变更）
   */
  private getNodeHash(node: CodeNode): string {
    const content = `${node.id}:${node.name}:${node.filePath}:${node.dependencies.join(',')}:${node.keywords.join(',')}`;
    return this.simpleHash(content).toString();
  }
}

/**
 * 性能监控器
 */
class PerformanceMonitor {
  private timers: Map<string, number> = new Map();
  private stats: Map<string, number> = new Map();

  start(label: string): void {
    this.timers.set(label, Date.now());
  }

  end(label: string): number {
    const startTime = this.timers.get(label);
    if (!startTime) return 0;
    
    const duration = Date.now() - startTime;
    console.log(`${label}: ${duration}ms`);
    this.stats.set(label, duration);
    this.timers.delete(label);
    
    return duration;
  }

  measureMemory(label: string): void {
    const usage = process.memoryUsage();
    console.log(`${label} 内存使用: ${(usage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
  }

  printStats(): void {
    console.log('\n性能统计:');
    this.stats.forEach((duration, label) => {
      console.log(`  ${label}: ${duration}ms`);
    });
  }
}