import { CodeGraph, BusinessFlow, FlowNode, FlowEdge, FlowStep, BusinessDomain, CodeNode, GraphEdge } from '../types';

/**
 * 流程建模器
 */
export class FlowModeler {
  /**
   * 业务流程建模
   */
  async model(graph: CodeGraph): Promise<CodeGraph> {
    console.log('开始业务流程建模...');
    console.log(`输入图谱信息: ${graph.nodes.length} 个节点, ${graph.edges.length} 条边`);

    const flows: BusinessFlow[] = [];

    // 1. 识别常见业务流程
    console.log('步骤 1/5: 识别常见业务流程...');
    const startTime1 = Date.now();
    const commonFlows = await this.identifyCommonFlows(graph);
    flows.push(...commonFlows);
    const endTime1 = Date.now();
    console.log(`步骤 1/5 完成: 识别出 ${commonFlows.length} 个常见业务流程 (耗时: ${endTime1 - startTime1}ms)`);

    // 2. 基于业务域聚合流程
    console.log('步骤 2/5: 基于业务域聚合流程...');
    const startTime2 = Date.now();
    const domainFlows = await this.aggregateByBusinessDomain(graph);
    flows.push(...domainFlows);
    const endTime2 = Date.now();
    console.log(`步骤 2/5 完成: 识别出 ${domainFlows.length} 个业务域流程 (耗时: ${endTime2 - startTime2}ms)`);

    // 3. 基于依赖模式识别流程
    console.log('步骤 3/5: 基于依赖模式识别流程...');
    const startTime3 = Date.now();
    const patternFlows = await this.identifyByDependencyPatterns(graph);
    flows.push(...patternFlows);
    const endTime3 = Date.now();
    console.log(`步骤 3/5 完成: 识别出 ${patternFlows.length} 个依赖模式流程 (耗时: ${endTime3 - startTime3}ms)`);

    // 4. 生成 Flow Embedding
    console.log('步骤 4/5: 生成流程嵌入向量...');
    const startTime4 = Date.now();
    flows.forEach((flow, index) => {
      console.log(`  生成嵌入向量 ${index + 1}/${flows.length}: ${flow.name}`);
      flow.embedding = this.generateFlowEmbedding(flow, graph);
    });
    const endTime4 = Date.now();
    console.log(`步骤 4/5 完成: 为 ${flows.length} 个流程生成嵌入向量 (耗时: ${endTime4 - startTime4}ms)`);

    // 5. 计算流程指标
    console.log('步骤 5/5: 计算流程指标...');
    const startTime5 = Date.now();
    flows.forEach((flow, index) => {
      console.log(`  计算指标 ${index + 1}/${flows.length}: ${flow.name}`);
      this.calculateFlowMetrics(flow, graph);
    });
    const endTime5 = Date.now();
    console.log(`步骤 5/5 完成: 为 ${flows.length} 个流程计算指标 (耗时: ${endTime5 - startTime5}ms)`);

    console.log(`业务流程建模完成: 识别出 ${flows.length} 个业务流程`);
    console.log('流程列表:');
    flows.forEach((flow, index) => {
      console.log(`  ${index + 1}. ${flow.name} (业务域: ${flow.businessDomain}, 节点数: ${flow.nodes.length})`);
    });

    // 创建更新后的图谱
    const modeledGraph: CodeGraph = {
      ...graph,
      flows
    };

    return modeledGraph;
  }

  /**
   * 识别常见业务流程
   */
  private async identifyCommonFlows(graph: CodeGraph): Promise<BusinessFlow[]> {
    const flows: BusinessFlow[] = [];

    // 1. 样本审核流程
    const sampleReviewFlow = this.identifySampleReviewFlow(graph);
    if (sampleReviewFlow) {
      flows.push(sampleReviewFlow);
    }

    // 2. 报告生成流程
    const reportGenerationFlow = this.identifyReportGenerationFlow(graph);
    if (reportGenerationFlow) {
      flows.push(reportGenerationFlow);
    }

    // 3. 仪器校准流程
    const instrumentCalibrationFlow = this.identifyInstrumentCalibrationFlow(graph);
    if (instrumentCalibrationFlow) {
      flows.push(instrumentCalibrationFlow);
    }

    // 4. 权限审批流程
    const permissionApprovalFlow = this.identifyPermissionApprovalFlow(graph);
    if (permissionApprovalFlow) {
      flows.push(permissionApprovalFlow);
    }

    return flows;
  }

  /**
   * 识别样本审核流程
   */
  private identifySampleReviewFlow(graph: CodeGraph): BusinessFlow | null {
    // 查找与样本审核相关的节点
    const sampleReviewNodes = graph.nodes.filter(node =>
      this.isSampleReviewNode(node, graph)
    );

    if (sampleReviewNodes.length < 3) { // 至少需要3个节点构成流程
      return null;
    }

    // 构建流程
    const flow: BusinessFlow = {
      id: 'flow:sample-review',
      name: '样本审核流程',
      description: '处理样本接收、审核、批准、归档的完整流程',
      businessDomain: BusinessDomain.SAMPLE_MANAGEMENT,
      nodes: this.createFlowNodes(sampleReviewNodes, '样本审核'),
      edges: this.createFlowEdges(sampleReviewNodes, graph),
      sequence: this.createFlowSequence(sampleReviewNodes, graph),
      codeNodes: sampleReviewNodes.map(n => n.id),
      complexity: 0,
      avgPathLength: 0,
      criticalPathLength: 0
    };

    return flow;
  }

  /**
   * 识别报告生成流程
   */
  private identifyReportGenerationFlow(graph: CodeGraph): BusinessFlow | null {
    const reportNodes = graph.nodes.filter(node =>
      node.businessDomains.includes(BusinessDomain.REPORT_MANAGEMENT) ||
      node.name.toLowerCase().includes('report') ||
      node.name.toLowerCase().includes('文档') ||
      node.name.toLowerCase().includes('模板')
    );

    if (reportNodes.length < 3) {
      return null;
    }

    const flow: BusinessFlow = {
      id: 'flow:report-generation',
      name: '报告生成流程',
      description: '从数据收集、报告模板选择、内容填充到最终生成的完整流程',
      businessDomain: BusinessDomain.REPORT_MANAGEMENT,
      nodes: this.createFlowNodes(reportNodes, '报告生成'),
      edges: this.createFlowEdges(reportNodes, graph),
      sequence: this.createFlowSequence(reportNodes, graph),
      codeNodes: reportNodes.map(n => n.id),
      complexity: 0,
      avgPathLength: 0,
      criticalPathLength: 0
    };

    return flow;
  }

  /**
   * 识别仪器校准流程
   */
  private identifyInstrumentCalibrationFlow(graph: CodeGraph): BusinessFlow | null {
    const instrumentNodes = graph.nodes.filter(node =>
      node.businessDomains.includes(BusinessDomain.INSTRUMENT_MANAGEMENT) ||
      node.name.toLowerCase().includes('instrument') ||
      node.name.toLowerCase().includes('equipment') ||
      node.name.toLowerCase().includes('仪器') ||
      node.name.toLowerCase().includes('设备')
    );

    if (instrumentNodes.length < 3) {
      return null;
    }

    const flow: BusinessFlow = {
      id: 'flow:instrument-calibration',
      name: '仪器校准流程',
      description: '仪器设备校准、验证、记录和报告的完整流程',
      businessDomain: BusinessDomain.INSTRUMENT_MANAGEMENT,
      nodes: this.createFlowNodes(instrumentNodes, '仪器校准'),
      edges: this.createFlowEdges(instrumentNodes, graph),
      sequence: this.createFlowSequence(instrumentNodes, graph),
      codeNodes: instrumentNodes.map(n => n.id),
      complexity: 0,
      avgPathLength: 0,
      criticalPathLength: 0
    };

    return flow;
  }

  /**
   * 识别权限审批流程
   */
  private identifyPermissionApprovalFlow(graph: CodeGraph): BusinessFlow | null {
    const permissionNodes = graph.nodes.filter(node =>
      node.businessDomains.includes(BusinessDomain.PERMISSION_MANAGEMENT) ||
      node.name.toLowerCase().includes('auth') ||
      node.name.toLowerCase().includes('permission') ||
      node.name.toLowerCase().includes('role') ||
      node.name.toLowerCase().includes('权限') ||
      node.name.toLowerCase().includes('角色')
    );

    if (permissionNodes.length < 3) {
      return null;
    }

    const flow: BusinessFlow = {
      id: 'flow:permission-approval',
      name: '权限审批流程',
      description: '用户权限申请、审核、批准和分配的完整流程',
      businessDomain: BusinessDomain.PERMISSION_MANAGEMENT,
      nodes: this.createFlowNodes(permissionNodes, '权限审批'),
      edges: this.createFlowEdges(permissionNodes, graph),
      sequence: this.createFlowSequence(permissionNodes, graph),
      codeNodes: permissionNodes.map(n => n.id),
      complexity: 0,
      avgPathLength: 0,
      criticalPathLength: 0
    };

    return flow;
  }

  /**
   * 检查是否为样本审核节点
   */
  private isSampleReviewNode(node: CodeNode, graph: CodeGraph): boolean {
    // 基于节点属性判断
    if (node.businessDomains.includes(BusinessDomain.SAMPLE_MANAGEMENT)) {
      return true;
    }

    if (node.name.toLowerCase().includes('sample') ||
        node.name.toLowerCase().includes('specimen') ||
        node.name.toLowerCase().includes('样本') ||
        node.name.toLowerCase().includes('标本') ||
        node.name.toLowerCase().includes('审核') ||
        node.name.toLowerCase().includes('approval') ||
        node.name.toLowerCase().includes('review')) {
      return true;
    }

    // 基于依赖关系判断
    const hasSampleDependencies = node.dependencies.some(depId => {
      const depNode = graph.nodes.find(n => n.id === depId);
      return depNode && depNode.businessDomains.includes(BusinessDomain.SAMPLE_MANAGEMENT);
    });

    return hasSampleDependencies;
  }

  /**
   * 基于业务域聚合流程
   */
  private async aggregateByBusinessDomain(graph: CodeGraph): Promise<BusinessFlow[]> {
    const flows: BusinessFlow[] = [];

    // 按业务域分组
    const nodesByDomain = new Map<BusinessDomain, CodeNode[]>();
    graph.nodes.forEach(node => {
      node.businessDomains.forEach(domain => {
        if (!nodesByDomain.has(domain)) {
          nodesByDomain.set(domain, []);
        }
        nodesByDomain.get(domain)!.push(node);
      });
    });

    // 为每个业务域创建流程（如果节点足够多）
    nodesByDomain.forEach((nodes, domain) => {
      if (nodes.length >= 5) { // 至少5个节点才构成有意义的流程
        const flow: BusinessFlow = {
          id: `flow:domain:${domain.replace(/\s+/g, '-').toLowerCase()}`,
          name: `${domain}业务流程`,
          description: `${domain}相关的完整业务流程`,
          businessDomain: domain,
          nodes: this.createFlowNodes(nodes, domain),
          edges: this.createFlowEdges(nodes, graph),
          sequence: this.createFlowSequence(nodes, graph),
          codeNodes: nodes.map(n => n.id),
          complexity: 0,
          avgPathLength: 0,
          criticalPathLength: 0
        };

        flows.push(flow);
      }
    });

    return flows;
  }

  /**
   * 基于依赖模式识别流程
   */
  private async identifyByDependencyPatterns(graph: CodeGraph): Promise<BusinessFlow[]> {
    const flows: BusinessFlow[] = [];

    // 识别线性依赖链（A -> B -> C）
    const linearChains = this.findLinearDependencyChains(graph);
    linearChains.forEach((chain, index) => {
      if (chain.length >= 3) {
        const flow: BusinessFlow = {
          id: `flow:linear-chain:${index}`,
          name: `线性处理流程 ${index + 1}`,
          description: '基于线性依赖关系的处理流程',
          businessDomain: this.detectChainBusinessDomain(chain, graph),
          nodes: this.createFlowNodes(chain, '线性流程'),
          edges: this.createFlowEdges(chain, graph),
          sequence: this.createFlowSequence(chain, graph),
          codeNodes: chain.map(n => n.id),
          complexity: 0,
          avgPathLength: 0,
          criticalPathLength: 0
        };
        flows.push(flow);
      }
    });

    // 识别星型依赖模式（中心节点连接多个叶子节点）
    const starPatterns = this.findStarDependencyPatterns(graph);
    starPatterns.forEach((pattern, index) => {
      const flow: BusinessFlow = {
        id: `flow:star-pattern:${index}`,
        name: `中心协调流程 ${index + 1}`,
        description: '基于中心节点协调多个子流程的处理模式',
        businessDomain: this.detectChainBusinessDomain(pattern.nodes, graph),
        nodes: this.createFlowNodes(pattern.nodes, '星型流程'),
        edges: this.createFlowEdges(pattern.nodes, graph),
        sequence: this.createFlowSequence(pattern.nodes, graph),
        codeNodes: pattern.nodes.map(n => n.id),
        complexity: 0,
        avgPathLength: 0,
        criticalPathLength: 0
      };
      flows.push(flow);
    });

    return flows;
  }

  /**
   * 查找线性依赖链
   */
  private findLinearDependencyChains(graph: CodeGraph): CodeNode[][] {
    const chains: CodeNode[][] = [];
    const visited = new Set<string>();

    graph.nodes.forEach(node => {
      if (visited.has(node.id)) {
        return;
      }

      // 查找以当前节点为起点的链
      const chain = this.traceDependencyChain(node, graph, visited);
      if (chain.length >= 3) { // 至少3个节点构成链
        chains.push(chain);
      }
    });

    return chains;
  }

  /**
   * 追踪依赖链
   */
  private traceDependencyChain(startNode: CodeNode, graph: CodeGraph, visited: Set<string>): CodeNode[] {
    const chain: CodeNode[] = [startNode];
    visited.add(startNode.id);

    let currentNode = startNode;

    // 向前追踪（依赖其他节点）
    while (currentNode.dependencies.length > 0) {
      // 选择第一个依赖（简化处理）
      const nextNodeId = currentNode.dependencies[0];
      const nextNode = graph.nodes.find(n => n.id === nextNodeId);

      if (!nextNode || visited.has(nextNode.id)) {
        break;
      }

      chain.push(nextNode);
      visited.add(nextNode.id);
      currentNode = nextNode;
    }

    // 重置到起始节点，向后追踪（被其他节点依赖）
    currentNode = startNode;
    const reverseIndex = graph.enrichment.reverseIndex || {};

    while (reverseIndex[currentNode.id] && reverseIndex[currentNode.id].length > 0) {
      // 选择第一个依赖者（简化处理）
      const prevNodeId = reverseIndex[currentNode.id][0];
      const prevNode = graph.nodes.find(n => n.id === prevNodeId);

      if (!prevNode || visited.has(prevNode.id)) {
        break;
      }

      chain.unshift(prevNode);
      visited.add(prevNode.id);
      currentNode = prevNode;
    }

    return chain;
  }

  /**
   * 查找星型依赖模式
   */
  private findStarDependencyPatterns(graph: CodeGraph): Array<{ center: CodeNode; nodes: CodeNode[] }> {
    const patterns: Array<{ center: CodeNode; nodes: CodeNode[] }> = [];

    graph.nodes.forEach(centerNode => {
      // 中心节点应该有多个依赖者或多个依赖的节点
      const dependents = graph.enrichment.reverseIndex?.[centerNode.id] || [];
      const dependencies = centerNode.dependencies;

      if (dependents.length >= 3 || dependencies.length >= 3) {
        const relatedNodes = [
          centerNode,
          ...dependents.map(id => graph.nodes.find(n => n.id === id)).filter(Boolean) as CodeNode[],
          ...dependencies.map(id => graph.nodes.find(n => n.id === id)).filter(Boolean) as CodeNode[]
        ];

        patterns.push({
          center: centerNode,
          nodes: relatedNodes
        });
      }
    });

    return patterns;
  }

  /**
   * 检测依赖链的业务域
   */
  private detectChainBusinessDomain(chain: CodeNode[], graph: CodeGraph): BusinessDomain {
    // 统计链中节点的业务域
    const domainCount = new Map<BusinessDomain, number>();

    chain.forEach(node => {
      node.businessDomains.forEach(domain => {
        domainCount.set(domain, (domainCount.get(domain) || 0) + 1);
      });
    });

    // 返回出现最多的业务域
    let maxDomain = BusinessDomain.SAMPLE_MANAGEMENT;
    let maxCount = 0;

    domainCount.forEach((count, domain) => {
      if (count > maxCount) {
        maxCount = count;
        maxDomain = domain;
      }
    });

    return maxDomain;
  }

  /**
   * 创建流程节点
   */
  private createFlowNodes(codeNodes: CodeNode[], flowType: string): FlowNode[] {
    return codeNodes.map((node, index) => {
      let type: FlowNode['type'] = 'action';

      // 根据节点位置和类型确定流程节点类型
      if (index === 0) {
        type = 'start';
      } else if (index === codeNodes.length - 1) {
        type = 'end';
      } else if (node.type === 'component' && node.name.toLowerCase().includes('decision')) {
        type = 'decision';
      } else if (node.dependencies.length > 3) {
        type = 'parallel';
      }

      return {
        id: `flow-node:${node.id}`,
        name: `${flowType}:${node.name}`,
        type,
        codeNodeIds: [node.id],
        description: `${node.type} ${node.name}`,
        conditions: node.keywords.slice(0, 3)
      };
    });
  }

  /**
   * 创建流程边
   */
  private createFlowEdges(codeNodes: CodeNode[], graph: CodeGraph): FlowEdge[] {
    const edges: FlowEdge[] = [];
    const nodeIds = codeNodes.map(n => n.id);

    // 在代码节点间查找依赖关系
    for (let i = 0; i < codeNodes.length; i++) {
      const sourceNode = codeNodes[i];

      for (let j = i + 1; j < codeNodes.length; j++) {
        const targetNode = codeNodes[j];

        // 检查是否存在依赖关系
        const hasDependency = this.hasDependency(sourceNode, targetNode, graph) ||
                             this.hasDependency(targetNode, sourceNode, graph);

        if (hasDependency) {
          // 确定方向（source -> target）
          const sourceToTarget = this.hasDependency(sourceNode, targetNode, graph);
          const targetToSource = this.hasDependency(targetNode, sourceNode, graph);

          let sourceId = `flow-node:${sourceNode.id}`;
          let targetId = `flow-node:${targetNode.id}`;

          // 根据依赖关系确定方向
          if (sourceToTarget && !targetToSource) {
            // source -> target
          } else if (targetToSource && !sourceToTarget) {
            // target -> source，交换方向
            [sourceId, targetId] = [targetId, sourceId];
          } else {
            // 双向依赖或不确定，按顺序连接
            if (i > j) {
              [sourceId, targetId] = [targetId, sourceId];
            }
          }

          edges.push({
            id: `flow-edge:${sourceId}:${targetId}`,
            source: sourceId,
            target: targetId,
            type: 'sequence',
            condition: this.generateEdgeCondition(sourceNode, targetNode, graph)
          });
        }
      }
    }

    return edges;
  }

  /**
   * 检查依赖关系
   */
  private hasDependency(sourceNode: CodeNode, targetNode: CodeNode, graph: CodeGraph): boolean {
    // 直接依赖
    if (sourceNode.dependencies.includes(targetNode.id)) {
      return true;
    }

    // 通过边检查
    const hasEdge = graph.edges.some(edge =>
      edge.source === sourceNode.id && edge.target === targetNode.id
    );

    return hasEdge;
  }

  /**
   * 生成边条件
   */
  private generateEdgeCondition(sourceNode: CodeNode, targetNode: CodeNode, graph: CodeGraph): string | undefined {
    // 查找连接两个节点的边
    const edge = graph.edges.find(e =>
      e.source === sourceNode.id && e.target === targetNode.id
    );

    if (edge) {
      return edge.description || `${sourceNode.name} 完成`;
    }

    return undefined;
  }

  /**
   * 创建流程步骤序列
   */
  private createFlowSequence(codeNodes: CodeNode[], graph: CodeGraph): FlowStep[] {
    // 尝试构建合理的步骤序列
    const steps: FlowStep[] = [];

    // 简单实现：按节点在数组中的顺序
    codeNodes.forEach((node, index) => {
      steps.push({
        step: index + 1,
        nodeId: `flow-node:${node.id}`,
        action: this.generateStepAction(node, index, codeNodes.length),
        codeNodeId: node.id,
        conditions: node.keywords.slice(0, 2),
        expectedResult: this.generateExpectedResult(node)
      });
    });

    return steps;
  }

  /**
   * 生成步骤动作描述
   */
  private generateStepAction(node: CodeNode, index: number, total: number): string {
    const actions = [
      '开始处理',
      '数据验证',
      '业务逻辑处理',
      '状态更新',
      '结果检查',
      '完成处理'
    ];

    const actionIndex = Math.min(index, actions.length - 1);
    return `${actions[actionIndex]}: ${node.name}`;
  }

  /**
   * 生成预期结果
   */
  private generateExpectedResult(node: CodeNode): string {
    return `${node.name} 处理完成，状态更新`;
  }

  /**
   * 生成 Flow Embedding
   */
  private generateFlowEmbedding(flow: BusinessFlow, graph: CodeGraph): number[] {
    // 简化实现：基于流程特征生成512维向量
    const embedding = new Array(512).fill(0);

    // 1. 流程长度特征
    const lengthFeature = flow.nodes.length / 100; // 归一化
    embedding[0] = lengthFeature;

    // 2. 节点类型分布
    const nodeTypes = new Set<string>();
    flow.codeNodes.forEach(nodeId => {
      const node = graph.nodes.find(n => n.id === nodeId);
      if (node) {
        nodeTypes.add(node.type);
      }
    });
    embedding[1] = nodeTypes.size / 10;

    // 3. 业务域编码
    const domainIndex = Object.values(BusinessDomain).indexOf(flow.businessDomain);
    embedding[2] = domainIndex / Object.values(BusinessDomain).length;

    // 4. 复杂度特征
    embedding[3] = flow.complexity;

    // 5. 随机特征（实际应该使用预训练模型）
    for (let i = 4; i < 512; i++) {
      embedding[i] = Math.random() * 0.1; // 小随机值
    }

    return embedding;
  }

  /**
   * 计算流程指标
   */
  private calculateFlowMetrics(flow: BusinessFlow, graph: CodeGraph): void {
    // 1. 复杂度（基于节点数和边数）
    flow.complexity = (flow.nodes.length + flow.edges.length) / 100;

    // 2. 平均路径长度
    if (flow.nodes.length > 1) {
      let totalPathLength = 0;
      let pathCount = 0;

      // 计算所有节点对的最短路径长度（简化）
      for (let i = 0; i < flow.nodes.length; i++) {
        for (let j = i + 1; j < flow.nodes.length; j++) {
          const pathLength = this.calculateNodeDistance(flow.nodes[i], flow.nodes[j], flow);
          if (pathLength > 0) {
            totalPathLength += pathLength;
            pathCount++;
          }
        }
      }

      flow.avgPathLength = pathCount > 0 ? totalPathLength / pathCount : 0;
    } else {
      flow.avgPathLength = 0;
    }

    // 3. 关键路径长度（最长路径）
    flow.criticalPathLength = this.findCriticalPathLength(flow);
  }

  /**
   * 计算节点距离
   */
  private calculateNodeDistance(node1: FlowNode, node2: FlowNode, flow: BusinessFlow): number {
    // 简化实现：检查是否有直接边连接
    const directEdge = flow.edges.find(e =>
      (e.source === node1.id && e.target === node2.id) ||
      (e.source === node2.id && e.target === node1.id)
    );

    if (directEdge) {
      return 1;
    }

    // 查找最短路径（简化BFS）
    const visited = new Set<string>();
    const queue: { nodeId: string; distance: number }[] = [{ nodeId: node1.id, distance: 0 }];

    while (queue.length > 0) {
      const { nodeId, distance } = queue.shift()!;

      if (nodeId === node2.id) {
        return distance;
      }

      if (visited.has(nodeId)) {
        continue;
      }

      visited.add(nodeId);

      // 查找相邻节点
      const outgoingEdges = flow.edges.filter(e => e.source === nodeId);
      const incomingEdges = flow.edges.filter(e => e.target === nodeId);

      outgoingEdges.forEach(edge => {
        if (!visited.has(edge.target)) {
          queue.push({ nodeId: edge.target, distance: distance + 1 });
        }
      });

      incomingEdges.forEach(edge => {
        if (!visited.has(edge.source)) {
          queue.push({ nodeId: edge.source, distance: distance + 1 });
        }
      });
    }

    return 0; // 不可达
  }

  /**
   * 查找关键路径长度
   */
  private findCriticalPathLength(flow: BusinessFlow): number {
    if (flow.nodes.length === 0) {
      return 0;
    }

    let maxLength = 0;

    // 从每个起始节点开始查找最长路径
    flow.nodes.forEach(startNode => {
      const length = this.findLongestPath(startNode, flow);
      maxLength = Math.max(maxLength, length);
    });

    return maxLength;
  }

  /**
   * 查找最长路径
   */
  private findLongestPath(startNode: FlowNode, flow: BusinessFlow): number {
    let maxLength = 0;

    const dfs = (currentNode: FlowNode, visited: Set<string>, length: number) => {
      visited.add(currentNode.id);
      maxLength = Math.max(maxLength, length);

      // 查找下一个节点
      const outgoingEdges = flow.edges.filter(e => e.source === currentNode.id);
      outgoingEdges.forEach(edge => {
        const nextNode = flow.nodes.find(n => n.id === edge.target);
        if (nextNode && !visited.has(nextNode.id)) {
          dfs(nextNode, new Set(visited), length + 1);
        }
      });
    };

    dfs(startNode, new Set<string>(), 0);
    return maxLength;
  }

  /**
   * 生成流程报告
   */
  generateFlowReport(graph: CodeGraph): string {
    let report = '业务流程分析报告\n';
    report += '================\n\n';

    graph.flows.forEach((flow, index) => {
      report += `${index + 1}. ${flow.name}\n`;
      report += `   业务域: ${flow.businessDomain}\n`;
      report += `   描述: ${flow.description}\n`;
      report += `   节点数: ${flow.nodes.length}\n`;
      report += `   边数: ${flow.edges.length}\n`;
      report += `   复杂度: ${flow.complexity.toFixed(3)}\n`;
      report += `   平均路径长度: ${flow.avgPathLength.toFixed(2)}\n`;
      report += `   关键路径长度: ${flow.criticalPathLength}\n`;
      report += `   涉及代码节点: ${flow.codeNodes.length}\n\n`;
    });

    return report;
  }
}