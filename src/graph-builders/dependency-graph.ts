import { CodeGraph, CodeNode, GraphEdge, NodeType, BusinessDomain } from '../types';
import { DependencyExtractionResult } from '../analyzers/dependency-extractor';

/**
 * 图构建器配置
 */
export interface GraphBuilderConfig {
  includeNodeTypes: NodeType[];
  edgeTypes: Record<string, string>;
}

/**
 * 图构建器
 */
export class GraphBuilder {
  private config: GraphBuilderConfig;

  constructor(config: GraphBuilderConfig) {
    this.config = config;
  }

  /**
   * 构建完整的依赖关系图
   */
  async build(extractionResult: DependencyExtractionResult): Promise<CodeGraph> {
    console.log('开始构建依赖关系图...');

    // 过滤节点类型
    const filteredNodes = extractionResult.nodes.filter(node =>
      this.config.includeNodeTypes.includes(node.type)
    );

    // 创建图谱
    const graph: CodeGraph = {
      metadata: {
        projectName: 'v3-labscare',
        projectPath: 'unknown', // 将在外部设置
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
        totalNodes: filteredNodes.length,
        totalEdges: extractionResult.edges.length,
        analysisDuration: 0 // 将在外部设置
      },
      nodes: filteredNodes,
      edges: extractionResult.edges,
      enrichment: {
        reverseIndex: {},
        impactAnalysis: {},
        dependencyClosures: {},
        centrality: {}
      },
      flows: []
    };

    // 计算基本统计信息
    this.calculateStatistics(graph);

    console.log(`依赖关系图构建完成: ${graph.nodes.length} 节点, ${graph.edges.length} 边`);
    return graph;
  }

  /**
   * 计算图谱统计信息
   */
  private calculateStatistics(graph: CodeGraph): void {
    const stats = {
      byType: {} as Record<NodeType, number>,
      byBusinessDomain: {} as Record<BusinessDomain, number>,
      edgeByType: {} as Record<string, number>,
      maxDependencies: 0,
      minDependencies: Infinity,
      avgDependencies: 0
    };

    // 节点类型统计
    graph.nodes.forEach(node => {
      // 按类型统计
      stats.byType[node.type] = (stats.byType[node.type] || 0) + 1;

      // 按业务域统计
      node.businessDomains.forEach(domain => {
        stats.byBusinessDomain[domain] = (stats.byBusinessDomain[domain] || 0) + 1;
      });

      // 依赖数量统计
      const depCount = node.dependencies.length;
      stats.maxDependencies = Math.max(stats.maxDependencies, depCount);
      stats.minDependencies = Math.min(stats.minDependencies, depCount);
      stats.avgDependencies += depCount;
    });

    // 边类型统计
    graph.edges.forEach(edge => {
      stats.edgeByType[edge.type] = (stats.edgeByType[edge.type] || 0) + 1;
    });

    // 计算平均依赖数
    if (graph.nodes.length > 0) {
      stats.avgDependencies = stats.avgDependencies / graph.nodes.length;
    }

    // 将统计信息添加到元数据
    (graph.metadata as any)['statistics'] = stats;

    console.log('图谱统计信息:');
    console.log(`  节点类型分布:`);
    Object.entries(stats.byType).forEach(([type, count]) => {
      const percentage = ((count / graph.nodes.length) * 100).toFixed(1);
      console.log(`    ${type}: ${count} (${percentage}%)`);
    });

    console.log(`  边类型分布:`);
    Object.entries(stats.edgeByType).forEach(([type, count]) => {
      const percentage = ((count / graph.edges.length) * 100).toFixed(1);
      console.log(`    ${type}: ${count} (${percentage}%)`);
    });

    console.log(`  依赖数量: 平均 ${stats.avgDependencies.toFixed(1)}, 最小 ${stats.minDependencies}, 最大 ${stats.maxDependencies}`);
  }

  /**
   * 验证图谱完整性
   */
  validateGraph(graph: CodeGraph): { isValid: boolean; issues: string[] } {
    const issues: string[] = [];

    // 检查节点唯一性
    const nodeIds = new Set<string>();
    const duplicateNodes: string[] = [];

    graph.nodes.forEach(node => {
      if (nodeIds.has(node.id)) {
        duplicateNodes.push(node.id);
      }
      nodeIds.add(node.id);
    });

    if (duplicateNodes.length > 0) {
      issues.push(`存在重复的节点ID: ${duplicateNodes.slice(0, 5).join(', ')}${duplicateNodes.length > 5 ? '...' : ''}`);
    }

    // 检查边引用
    const missingNodes: string[] = [];
    const missingEdges: string[] = [];

    graph.edges.forEach(edge => {
      const sourceNode = graph.nodes.find(n => n.id === edge.source);
      const targetNode = graph.nodes.find(n => n.id === edge.target);

      if (!sourceNode) {
        missingNodes.push(edge.source);
      }
      if (!targetNode) {
        missingNodes.push(edge.target);
      }

      // 检查边是否在节点的依赖列表中
      if (sourceNode && !sourceNode.dependencies.includes(edge.target)) {
        missingEdges.push(`节点 ${edge.source} 缺少对 ${edge.target} 的依赖记录`);
      }
    });

    if (missingNodes.length > 0) {
      const uniqueMissing = [...new Set(missingNodes)];
      issues.push(`边引用了不存在的节点: ${uniqueMissing.slice(0, 5).join(', ')}${uniqueMissing.length > 5 ? '...' : ''}`);
    }

    if (missingEdges.length > 0) {
      issues.push(...missingEdges.slice(0, 5));
      if (missingEdges.length > 5) {
        issues.push(`... 还有 ${missingEdges.length - 5} 个缺失的边记录`);
      }
    }

    // 检查业务域
    const nodesWithoutBusinessDomain = graph.nodes.filter(n => n.businessDomains.length === 0);
    if (nodesWithoutBusinessDomain.length > 0) {
      issues.push(`${nodesWithoutBusinessDomain.length} 个节点没有业务域标签`);
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  /**
   * 优化图谱结构
   */
  optimizeGraph(graph: CodeGraph): CodeGraph {
    console.log('开始优化图谱结构...');

    // 1. 移除孤立的导入节点（没有其他依赖关系）
    const optimizedNodes = this.removeIsolatedImportNodes(graph);

    // 2. 合并重复的依赖边
    const optimizedEdges = this.mergeDuplicateEdges(graph.edges);

    // 3. 移除自环边（节点依赖自己）
    const cleanedEdges = optimizedEdges.filter(edge => edge.source !== edge.target);

    // 4. 更新节点的依赖列表
    const nodeMap = new Map(optimizedNodes.map(node => [node.id, node]));
    this.updateNodeDependencies(nodeMap, cleanedEdges);

    // 创建优化后的图谱
    const optimizedGraph: CodeGraph = {
      ...graph,
      nodes: optimizedNodes,
      edges: cleanedEdges
    };

    // 更新元数据
    optimizedGraph.metadata.totalNodes = optimizedNodes.length;
    optimizedGraph.metadata.totalEdges = cleanedEdges.length;

    console.log(`图谱优化完成: 移除 ${graph.nodes.length - optimizedNodes.length} 个孤立节点, 合并 ${graph.edges.length - cleanedEdges.length} 条重复边`);

    return optimizedGraph;
  }

  /**
   * 移除孤立的导入节点
   */
  private removeIsolatedImportNodes(graph: CodeGraph): CodeNode[] {
    // 收集有实际依赖关系的节点
    const referencedNodes = new Set<string>();

    // 从边中收集所有被引用的节点
    graph.edges.forEach(edge => {
      referencedNodes.add(edge.source);
      referencedNodes.add(edge.target);
    });

    // 保留所有非导入节点，以及被引用的导入节点
    return graph.nodes.filter(node => {
      // 不是导入节点
      if (!node.id.includes(':import:')) {
        return true;
      }

      // 是导入节点但被引用
      if (referencedNodes.has(node.id)) {
        return true;
      }

      // 是导入节点且有依赖关系
      if (node.dependencies.length > 0) {
        return true;
      }

      // 孤立的导入节点，移除
      return false;
    });
  }

  /**
   * 合并重复的依赖边
   */
  private mergeDuplicateEdges(edges: GraphEdge[]): GraphEdge[] {
    const edgeMap = new Map<string, GraphEdge>();

    edges.forEach(edge => {
      const key = `${edge.source}->${edge.target}:${edge.type}`;

      if (edgeMap.has(key)) {
        // 合并重复边，增加权重
        const existingEdge = edgeMap.get(key)!;
        existingEdge.weight += edge.weight;

        // 合并描述
        if (edge.description && !existingEdge.description?.includes(edge.description)) {
          existingEdge.description = existingEdge.description
            ? `${existingEdge.description}, ${edge.description}`
            : edge.description;
        }
      } else {
        edgeMap.set(key, { ...edge });
      }
    });

    return Array.from(edgeMap.values());
  }

  /**
   * 更新节点的依赖列表
   */
  private updateNodeDependencies(nodeMap: Map<string, CodeNode>, edges: GraphEdge[]): void {
    // 重置所有节点的依赖列表
    nodeMap.forEach(node => {
      node.dependencies = [];
    });

    // 根据边重新构建依赖关系
    edges.forEach(edge => {
      const sourceNode = nodeMap.get(edge.source);
      if (sourceNode && !sourceNode.dependencies.includes(edge.target)) {
        sourceNode.dependencies.push(edge.target);
      }
    });
  }

  /**
   * 导出为不同格式
   */
  exportToFormats(graph: CodeGraph): {
    json: string;
    csvNodes: string;
    csvEdges: string;
    dot: string;
  } {
    return {
      json: JSON.stringify(graph, null, 2),
      csvNodes: this.exportNodesToCSV(graph.nodes),
      csvEdges: this.exportEdgesToCSV(graph.edges),
      dot: this.exportToDOT(graph)
    };
  }

  /**
   * 导出节点为 CSV
   */
  private exportNodesToCSV(nodes: CodeNode[]): string {
    const headers = ['id', 'type', 'name', 'filePath', 'businessDomains', 'dependencies', 'keywords'];
    const rows = nodes.map(node => [
      node.id,
      node.type,
      node.name,
      node.filePath,
      node.businessDomains.join(';'),
      node.dependencies.join(';'),
      node.keywords.join(';')
    ]);

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }

  /**
   * 导出边为 CSV
   */
  private exportEdgesToCSV(edges: GraphEdge[]): string {
    const headers = ['id', 'source', 'target', 'type', 'weight', 'description'];
    const rows = edges.map(edge => [
      edge.id,
      edge.source,
      edge.target,
      edge.type,
      edge.weight,
      edge.description || ''
    ]);

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }

  /**
   * 导出为 DOT 格式（Graphviz）
   */
  private exportToDOT(graph: CodeGraph): string {
    let dot = 'digraph CodeGraph {\n';
    dot += '  rankdir=LR;\n';
    dot += '  node [shape=box, style=filled];\n\n';

    // 定义节点颜色映射
    const nodeColors: Record<NodeType, string> = {
      [NodeType.COMPONENT]: 'lightblue',
      [NodeType.API]: 'lightgreen',
      [NodeType.STORE]: 'lightcoral',
      [NodeType.ROUTE]: 'lightyellow',
      [NodeType.DIRECTIVE]: 'lightgray',
      [NodeType.MIXIN]: 'lightpink',
      [NodeType.UTIL]: 'wheat',
      [NodeType.VIEW]: 'lightcyan',
      [NodeType.LAYOUT]: 'lightseagreen',
      [NodeType.PLUGIN]: 'lightsalmon'
    };

    // 添加节点
    graph.nodes.forEach(node => {
      const label = `${node.name}\\n(${node.type})`;
      const color = nodeColors[node.type] || 'white';
      dot += `  "${node.id}" [label="${label}", fillcolor="${color}"];\n`;
    });

    dot += '\n';

    // 添加边
    graph.edges.forEach(edge => {
      const edgeStyle = this.getEdgeStyle(edge.type);
      dot += `  "${edge.source}" -> "${edge.target}" [${edgeStyle}];\n`;
    });

    dot += '}\n';
    return dot;
  }

  /**
   * 获取边样式
   */
  private getEdgeStyle(edgeType: string): string {
    const styles: Record<string, string> = {
      'uses': 'color=blue, style=solid',
      'calls': 'color=green, style=dashed',
      'references': 'color=red, style=dotted',
      'navigates': 'color=purple, style=bold',
      'extends': 'color=orange, style=dashed',
      'imports': 'color=gray, style=solid'
    };

    return styles[edgeType] || 'color=black, style=solid';
  }
}