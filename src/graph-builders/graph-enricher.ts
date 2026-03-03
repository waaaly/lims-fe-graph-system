import { CodeGraph, GraphEnrichment, CodeNode, GraphEdge, NodeType, BusinessDomain } from '../types';

/**
 * 图增强器配置
 */
export interface GraphEnricherConfig {
  generateReverseIndex: boolean;
  calculateImpactAnalysis: boolean;
  generateDependencyClosures: boolean;
  riskScoreThreshold: number;
}

/**
 * 图增强器
 */
export class GraphEnricher {
  private config: GraphEnricherConfig;

  constructor(config: GraphEnricherConfig) {
    this.config = config;
  }

  /**
   * 增强图谱
   */
  async enrich(graph: CodeGraph): Promise<CodeGraph> {
    console.log('开始图增强分析...');

    const enrichedGraph = { ...graph };

    // 1. 生成反向索引
    if (this.config.generateReverseIndex) {
      console.log('  生成反向索引...');
      enrichedGraph.enrichment.reverseIndex = this.generateReverseIndex(graph);
    }

    // 2. 计算影响分析
    if (this.config.calculateImpactAnalysis) {
      console.log('  计算影响分析...');
      enrichedGraph.enrichment.impactAnalysis = this.calculateImpactAnalysis(graph);
    }

    // 3. 生成依赖闭包
    if (this.config.generateDependencyClosures) {
      console.log('  生成依赖闭包...');
      enrichedGraph.enrichment.dependencyClosures = this.generateDependencyClosures(graph);
    }

    // 4. 计算中心性指标
    console.log('  计算中心性指标...');
    enrichedGraph.enrichment.centrality = this.calculateCentrality(graph);

    // 5. 更新节点的反向依赖
    this.updateNodeDependents(enrichedGraph);

    console.log('图增强分析完成');
    return enrichedGraph;
  }

  /**
   * 生成反向索引
   */
  private generateReverseIndex(graph: CodeGraph): Record<string, string[]> {
    const reverseIndex: Record<string, string[]> = {};

    // 初始化所有节点的反向索引
    graph.nodes.forEach(node => {
      reverseIndex[node.id] = [];
    });

    // 从边构建反向索引
    graph.edges.forEach(edge => {
      if (!reverseIndex[edge.target]) {
        reverseIndex[edge.target] = [];
      }
      if (!reverseIndex[edge.target].includes(edge.source)) {
        reverseIndex[edge.target].push(edge.source);
      }
    });

    // 从节点的直接依赖构建反向索引
    graph.nodes.forEach(node => {
      node.dependencies.forEach(depId => {
        if (!reverseIndex[depId]) {
          reverseIndex[depId] = [];
        }
        if (!reverseIndex[depId].includes(node.id)) {
          reverseIndex[depId].push(node.id);
        }
      });
    });

    return reverseIndex;
  }

  /**
   * 计算影响分析
   */
  private calculateImpactAnalysis(graph: CodeGraph): Record<string, any> {
    const impactAnalysis: Record<string, any> = {};
    const reverseIndex = this.generateReverseIndex(graph);

    graph.nodes.forEach(node => {
      const nodeId = node.id;

      // 计算直接影响
      const directImpact = reverseIndex[nodeId] || [];

      // 计算传递影响
      const transitiveImpact = this.calculateTransitiveImpact(nodeId, graph, reverseIndex);

      // 计算风险评分
      const riskScore = this.calculateRiskScore(node, directImpact, transitiveImpact, graph);

      impactAnalysis[nodeId] = {
        directImpact,
        transitiveImpact,
        riskScore,
        criticalPaths: this.findCriticalPaths(nodeId, graph)
      };
    });

    return impactAnalysis;
  }

  /**
   * 计算传递影响
   */
  private calculateTransitiveImpact(
    nodeId: string,
    graph: CodeGraph,
    reverseIndex: Record<string, string[]>
  ): string[] {
    const visited = new Set<string>();
    const queue = [...(reverseIndex[nodeId] || [])];
    const transitiveImpact: string[] = [];

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (visited.has(current)) {
        continue;
      }

      visited.add(current);
      transitiveImpact.push(current);

      // 将当前节点的依赖者加入队列
      const dependents = reverseIndex[current] || [];
      dependents.forEach(dep => {
        if (!visited.has(dep)) {
          queue.push(dep);
        }
      });
    }

    return transitiveImpact;
  }

  /**
   * 计算风险评分
   */
  private calculateRiskScore(
    node: CodeNode,
    directImpact: string[],
    transitiveImpact: string[],
    graph: CodeGraph
  ): number {
    let score = 0;

    // 1. 基于影响范围的评分
    const totalImpact = directImpact.length + transitiveImpact.length;
    const maxNodes = graph.nodes.length;
    const impactRatio = totalImpact / maxNodes;
    score += impactRatio * 0.4; // 占40%

    // 2. 基于节点类型的评分
    const typeScore = this.getNodeTypeRiskScore(node.type);
    score += typeScore * 0.3; // 占30%

    // 3. 基于业务域的评分
    const domainScore = this.getBusinessDomainRiskScore(node.businessDomains);
    score += domainScore * 0.2; // 占20%

    // 4. 基于依赖数量的评分
    const dependencyRatio = node.dependencies.length / (graph.nodes.length - 1);
    score += Math.min(dependencyRatio * 0.1, 0.1); // 占10%

    // 确保分数在0-1之间
    return Math.min(Math.max(score, 0), 1);
  }

  /**
   * 获取节点类型风险评分
   */
  private getNodeTypeRiskScore(type: NodeType): number {
    const riskScores: Record<NodeType, number> = {
      [NodeType.STORE]: 0.9,      // Store 变更影响最大
      [NodeType.API]: 0.8,        // API 变更影响较大
      [NodeType.COMPONENT]: 0.6,  // 组件变更影响中等
      [NodeType.ROUTE]: 0.7,      // 路由变更影响较大
      [NodeType.UTIL]: 0.4,       // 工具函数影响较小
      [NodeType.MIXIN]: 0.5,      // Mixin 影响中等
      [NodeType.DIRECTIVE]: 0.5,  // 指令影响中等
      [NodeType.VIEW]: 0.7,       // 视图影响较大
      [NodeType.LAYOUT]: 0.8,     // 布局影响较大
      [NodeType.PLUGIN]: 0.6      // 插件影响中等
    };

    return riskScores[type] || 0.5;
  }

  /**
   * 获取业务域风险评分
   */
  private getBusinessDomainRiskScore(domains: BusinessDomain[]): number {
    if (domains.length === 0) {
      return 0.5;
    }

    const domainRiskScores: Record<BusinessDomain, number> = {
      [BusinessDomain.PERMISSION_MANAGEMENT]: 0.9,  // 权限管理风险最高
      [BusinessDomain.WORKFLOW_MANAGEMENT]: 0.8,    // 流程管理风险高
      [BusinessDomain.SAMPLE_MANAGEMENT]: 0.7,      // 样本管理风险中等偏高
      [BusinessDomain.DETECTION_MANAGEMENT]: 0.7,   // 检验管理风险中等偏高
      [BusinessDomain.REPORT_MANAGEMENT]: 0.6,      // 报告管理风险中等
      [BusinessDomain.INSTRUMENT_MANAGEMENT]: 0.5,  // 仪器管理风险中等
      [BusinessDomain.DASHBOARD]: 0.4,              // 仪表盘风险较低
      [BusinessDomain.SYSTEM_CONFIG]: 0.3,          // 系统配置风险低
      [BusinessDomain.USER_MANAGEMENT]: 0.5,        // 用户管理风险中等
      [BusinessDomain.QUALITY_CONTROL]: 0.6         // 质量控制风险中等
    };

    // 取最高风险分
    let maxScore = 0;
    domains.forEach(domain => {
      const score = domainRiskScores[domain] || 0.5;
      if (score > maxScore) {
        maxScore = score;
      }
    });

    return maxScore;
  }

  /**
   * 查找关键路径
   */
  private findCriticalPaths(nodeId: string, graph: CodeGraph): string[][] {
    const paths: string[][] = [];
    const reverseIndex = this.generateReverseIndex(graph);

    // 找到所有依赖此节点的叶子节点（不再被其他节点依赖）
    const leafNodes = this.findLeafNodes(nodeId, graph, reverseIndex);

    // 为每个叶子节点找到一条关键路径
    leafNodes.slice(0, 5).forEach(leafNodeId => { // 最多找5条路径
      const path = this.findPath(nodeId, leafNodeId, graph, reverseIndex);
      if (path.length > 1) {
        paths.push(path);
      }
    });

    return paths;
  }

  /**
   * 查找叶子节点
   */
  private findLeafNodes(
    startNodeId: string,
    graph: CodeGraph,
    reverseIndex: Record<string, string[]>
  ): string[] {
    const leafNodes: string[] = [];
    const visited = new Set<string>();
    const queue = [startNodeId];

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (visited.has(current)) {
        continue;
      }

      visited.add(current);

      const dependents = reverseIndex[current] || [];

      if (dependents.length === 0) {
        // 没有依赖者，是叶子节点
        leafNodes.push(current);
      } else {
        // 继续遍历依赖者
        dependents.forEach(dep => {
          if (!visited.has(dep)) {
            queue.push(dep);
          }
        });
      }
    }

    return leafNodes;
  }

  /**
   * 查找路径
   */
  private findPath(
    startNodeId: string,
    endNodeId: string,
    graph: CodeGraph,
    reverseIndex: Record<string, string[]>
  ): string[] {
    // 使用 BFS 查找路径
    const queue: { node: string; path: string[] }[] = [{ node: startNodeId, path: [startNodeId] }];
    const visited = new Set<string>([startNodeId]);

    while (queue.length > 0) {
      const { node, path } = queue.shift()!;

      if (node === endNodeId) {
        return path;
      }

      const dependents = reverseIndex[node] || [];

      for (const dep of dependents) {
        if (!visited.has(dep)) {
          visited.add(dep);
          queue.push({ node: dep, path: [...path, dep] });
        }
      }
    }

    return [startNodeId]; // 如果没有找到路径，返回只包含起点的路径
  }

  /**
   * 生成依赖闭包
   */
  private generateDependencyClosures(graph: CodeGraph): Record<string, string[]> {
    const closures: Record<string, string[]> = {};

    // 为每个节点计算依赖闭包
    graph.nodes.forEach(node => {
      closures[node.id] = this.calculateDependencyClosure(node.id, graph);
    });

    return closures;
  }

  /**
   * 计算依赖闭包
   */
  private calculateDependencyClosure(nodeId: string, graph: CodeGraph): string[] {
    const visited = new Set<string>();
    const closure: string[] = [];

    // 深度优先遍历所有依赖
    const dfs = (currentNodeId: string) => {
      if (visited.has(currentNodeId)) {
        return;
      }

      visited.add(currentNodeId);

      // 找到当前节点
      const currentNode = graph.nodes.find(n => n.id === currentNodeId);
      if (!currentNode) {
        return;
      }

      // 添加当前节点的直接依赖到闭包
      currentNode.dependencies.forEach(depId => {
        if (!visited.has(depId)) {
          closure.push(depId);
          dfs(depId);
        }
      });
    };

    dfs(nodeId);
    return closure;
  }

  /**
   * 计算中心性指标
   */
  private calculateCentrality(graph: CodeGraph): Record<string, any> {
    const centrality: Record<string, any> = {};

    // 初始化
    graph.nodes.forEach(node => {
      centrality[node.id] = {
        degree: 0,
        betweenness: 0,
        closeness: 0,
        pagerank: 0
      };
    });

    // 1. 度中心性（直接连接数）
    this.calculateDegreeCentrality(graph, centrality);

    // 2. 中介中心性（需要图算法，这里简化实现）
    this.calculateBetweennessCentrality(graph, centrality);

    // 3. 接近中心性（需要图算法，这里简化实现）
    this.calculateClosenessCentrality(graph, centrality);

    // 4. PageRank（简化实现）
    this.calculatePageRank(graph, centrality);

    return centrality;
  }

  /**
   * 计算度中心性
   */
  private calculateDegreeCentrality(graph: CodeGraph, centrality: Record<string, any>): void {
    graph.nodes.forEach(node => {
      // 入度（被依赖数）
      const inDegree = graph.edges.filter(e => e.target === node.id).length;

      // 出度（依赖其他节点数）
      const outDegree = node.dependencies.length;

      // 总度
      centrality[node.id].degree = inDegree + outDegree;
    });

    // 归一化
    const maxDegree = Math.max(...Object.values(centrality).map(c => c.degree));
    if (maxDegree > 0) {
      graph.nodes.forEach(node => {
        centrality[node.id].degree /= maxDegree;
      });
    }
  }

  /**
   * 计算中介中心性（简化版）
   */
  private calculateBetweennessCentrality(graph: CodeGraph, centrality: Record<string, any>): void {
    // 简化实现：基于节点的位置和连接性
    graph.nodes.forEach(node => {
      // 节点是否在多个组件之间起到桥梁作用
      let betweenness = 0;

      // 检查节点是否连接不同类型的节点
      const connectedNodes = new Set<string>();
      graph.edges.forEach(edge => {
        if (edge.source === node.id) {
          connectedNodes.add(edge.target);
        }
        if (edge.target === node.id) {
          connectedNodes.add(edge.source);
        }
      });

      // 统计连接的不同类型
      const connectedTypes = new Set<string>();
      Array.from(connectedNodes).forEach(nodeId => {
        const connectedNode = graph.nodes.find(n => n.id === nodeId);
        if (connectedNode) {
          connectedTypes.add(connectedNode.type);
        }
      });

      betweenness = connectedTypes.size / Object.values(NodeType).length;
      centrality[node.id].betweenness = betweenness;
    });
  }

  /**
   * 计算接近中心性（简化版）
   */
  private calculateClosenessCentrality(graph: CodeGraph, centrality: Record<string, any>): void {
    // 简化实现：基于平均路径长度
    graph.nodes.forEach(node => {
      const distances = this.calculateDistances(node.id, graph);
      const totalDistance = Object.values(distances).reduce((sum, dist) => sum + dist, 0);
      const reachableNodes = Object.keys(distances).length;

      if (reachableNodes > 0 && totalDistance > 0) {
        centrality[node.id].closeness = reachableNodes / totalDistance;
      } else {
        centrality[node.id].closeness = 0;
      }
    });

    // 归一化
    const maxCloseness = Math.max(...Object.values(centrality).map(c => c.closeness));
    if (maxCloseness > 0) {
      graph.nodes.forEach(node => {
        centrality[node.id].closeness /= maxCloseness;
      });
    }
  }

  /**
   * 计算距离
   */
  private calculateDistances(startNodeId: string, graph: CodeGraph): Record<string, number> {
    const distances: Record<string, number> = {};
    const queue: { nodeId: string; distance: number }[] = [{ nodeId: startNodeId, distance: 0 }];
    const visited = new Set<string>([startNodeId]);

    while (queue.length > 0) {
      const { nodeId, distance } = queue.shift()!;
      distances[nodeId] = distance;

      // 找到当前节点
      const currentNode = graph.nodes.find(n => n.id === nodeId);
      if (!currentNode) {
        continue;
      }

      // 遍历依赖的节点
      currentNode.dependencies.forEach(depId => {
        if (!visited.has(depId)) {
          visited.add(depId);
          queue.push({ nodeId: depId, distance: distance + 1 });
        }
      });

      // 遍历依赖此节点的节点（反向）
      graph.edges.forEach(edge => {
        if (edge.target === nodeId && !visited.has(edge.source)) {
          visited.add(edge.source);
          queue.push({ nodeId: edge.source, distance: distance + 1 });
        }
      });
    }

    return distances;
  }

  /**
   * 计算 PageRank（简化版）
   */
  private calculatePageRank(graph: CodeGraph, centrality: Record<string, any>): void {
    const dampingFactor = 0.85;
    const iterations = 10;
    const nodeCount = graph.nodes.length;

    // 初始化 PageRank 值
    const pageRank: Record<string, number> = {};
    graph.nodes.forEach(node => {
      pageRank[node.id] = 1 / nodeCount;
    });

    // 构建邻接表
    const adjacency: Record<string, string[]> = {};
    graph.nodes.forEach(node => {
      adjacency[node.id] = node.dependencies;
    });

    // 迭代计算
    for (let i = 0; i < iterations; i++) {
      const newPageRank: Record<string, number> = {};

      graph.nodes.forEach(node => {
        let sum = 0;

        // 收集所有指向此节点的 PageRank 贡献
        graph.edges.forEach(edge => {
          if (edge.target === node.id) {
            const sourceOutDegree = adjacency[edge.source]?.length || 1;
            sum += pageRank[edge.source] / sourceOutDegree;
          }
        });

        // PageRank 公式
        newPageRank[node.id] = (1 - dampingFactor) / nodeCount + dampingFactor * sum;
      });

      // 更新 PageRank
      Object.assign(pageRank, newPageRank);
    }

    // 归一化并存储
    const maxPageRank = Math.max(...Object.values(pageRank));
    if (maxPageRank > 0) {
      graph.nodes.forEach(node => {
        centrality[node.id].pagerank = pageRank[node.id] / maxPageRank;
      });
    }
  }

  /**
   * 更新节点的反向依赖
   */
  private updateNodeDependents(graph: CodeGraph): void {
    const reverseIndex = graph.enrichment.reverseIndex;

    graph.nodes.forEach(node => {
      node.dependents = reverseIndex[node.id] || [];
    });
  }

  /**
   * 生成风险报告
   */
  generateRiskReport(graph: CodeGraph): string {
    let report = '风险分析报告\n';
    report += '================\n\n';

    // 按风险评分排序
    const riskEntries = Object.entries(graph.enrichment.impactAnalysis)
      .filter(([_, analysis]) => analysis.riskScore >= this.config.riskScoreThreshold)
      .sort((a, b) => b[1].riskScore - a[1].riskScore);

    report += `高风险节点（评分 ≥ ${this.config.riskScoreThreshold}）:\n`;
    report += '----------------------------------------\n';

    riskEntries.forEach(([nodeId, analysis]) => {
      const node = graph.nodes.find(n => n.id === nodeId);
      if (node) {
        report += `${node.name} (${node.type})\n`;
        report += `  风险评分: ${analysis.riskScore.toFixed(3)}\n`;
        report += `  直接影响: ${analysis.directImpact.length} 个节点\n`;
        report += `  传递影响: ${analysis.transitiveImpact.length} 个节点\n`;
        report += `  文件路径: ${node.filePath}\n`;
        report += `  业务域: ${node.businessDomains.join(', ')}\n\n`;
      }
    });

    // 按节点类型统计风险
    const riskByType: Record<string, { count: number; avgRisk: number }> = {};
    graph.nodes.forEach(node => {
      const analysis = graph.enrichment.impactAnalysis[node.id];
      if (analysis) {
        const type = node.type;
        if (!riskByType[type]) {
          riskByType[type] = { count: 0, avgRisk: 0 };
        }
        riskByType[type].count++;
        riskByType[type].avgRisk += analysis.riskScore;
      }
    });

    Object.keys(riskByType).forEach(type => {
      riskByType[type].avgRisk /= riskByType[type].count;
    });

    report += '\n按节点类型的平均风险:\n';
    report += '----------------------------------------\n';
    Object.entries(riskByType)
      .sort((a, b) => b[1].avgRisk - a[1].avgRisk)
      .forEach(([type, stats]) => {
        report += `${type}: ${stats.avgRisk.toFixed(3)} (${stats.count} 个节点)\n`;
      });

    return report;
  }
}