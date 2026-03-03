/**
 * 代码图谱系统核心类型定义
 */

// 节点类型枚举
export enum NodeType {
  COMPONENT = 'component',
  API = 'api',
  STORE = 'store',
  ROUTE = 'route',
  DIRECTIVE = 'directive',
  MIXIN = 'mixin',
  UTIL = 'util',
  VIEW = 'view',
  LAYOUT = 'layout',
  PLUGIN = 'plugin'
}

// 边类型枚举
export enum EdgeType {
  USES = 'uses',          // 组件使用子组件
  CALLS = 'calls',        // 组件调用API
  REFERENCES = 'references', // 组件引用Store
  NAVIGATES = 'navigates', // 组件跳转路由
  EXTENDS = 'extends',    // 组件继承Mixin
  IMPORTS = 'imports',    // 文件导入
  EXPORTS = 'exports',    // 文件导出
  DEPENDS_ON = 'depends_on' // 依赖关系
}

// 业务域类型
export enum BusinessDomain {
  SAMPLE_MANAGEMENT = '样本管理',
  DETECTION_MANAGEMENT = '检验管理',
  REPORT_MANAGEMENT = '报告管理',
  INSTRUMENT_MANAGEMENT = '仪器管理',
  PERMISSION_MANAGEMENT = '权限管理',
  WORKFLOW_MANAGEMENT = '流程管理',
  DASHBOARD = '仪表盘',
  SYSTEM_CONFIG = '系统配置',
  USER_MANAGEMENT = '用户管理',
  QUALITY_CONTROL = '质量控制'
}

// 基础节点接口
export interface CodeNode {
  id: string;                     // 唯一标识符，格式：type:name
  type: NodeType;                 // 节点类型
  name: string;                   // 节点名称
  filePath: string;               // 文件路径
  displayName?: string;           // 显示名称
  description?: string;           // 描述

  // 业务信息
  businessDomains: BusinessDomain[]; // 业务域标签
  keywords: string[];             // 关键词

  // 代码位置信息
  lineStart?: number;             // 起始行号
  lineEnd?: number;               // 结束行号
  sourceCode?: string;            // 源代码片段

  // 依赖信息（由图增强层填充）
  dependencies: string[];         // 依赖的其他节点ID
  dependents?: string[];          // 反向依赖

  // 元数据
  metadata: Record<string, any>;  // 扩展元数据
  createdAt: string;              // 创建时间
  updatedAt: string;              // 更新时间
}

// 边接口
export interface GraphEdge {
  id: string;                     // 唯一标识符，格式：source->target:type
  source: string;                 // 源节点ID
  target: string;                 // 目标节点ID
  type: EdgeType;                 // 边类型
  weight: number;                 // 权重（1-10）
  description?: string;           // 边描述

  // 位置信息
  sourceLocation?: {
    filePath: string;
    line: number;
    column: number;
  };
  targetLocation?: {
    filePath: string;
    line: number;
    column: number;
  };

  // 上下文信息
  context?: string;               // 调用上下文
  frequency?: number;             // 调用频率（如果可统计）
}

// 图增强数据
export interface GraphEnrichment {
  // 反向索引
  reverseIndex: Record<string, string[]>; // 节点ID -> 依赖此节点的节点ID列表

  // 影响分析
  impactAnalysis: Record<string, {
    directImpact: string[];       // 直接影响节点
    transitiveImpact: string[];   // 传递影响节点
    riskScore: number;            // 变更风险评分（0-1）
    criticalPaths: string[][];    // 关键路径
  }>;

  // 依赖闭包
  dependencyClosures: Record<string, string[]>; // 节点ID -> 完整依赖闭包

  // 中心性指标
  centrality: Record<string, {
    degree: number;               // 度中心性
    betweenness: number;          // 中介中心性
    closeness: number;            // 接近中心性
    pagerank: number;             // PageRank值
  }>;
}

// 业务流程节点
export interface FlowNode {
  id: string;
  name: string;
  type: 'start' | 'end' | 'action' | 'decision' | 'parallel' | 'event';
  codeNodeIds: string[];          // 对应的代码节点ID
  description: string;
  conditions?: string[];          // 条件表达式
}

// 业务流程边
export interface FlowEdge {
  id: string;
  source: string;                 // 源Flow节点ID
  target: string;                 // 目标Flow节点ID
  type: 'sequence' | 'condition' | 'exception' | 'parallel';
  condition?: string;             // 转移条件
}

// 业务流程
export interface BusinessFlow {
  id: string;
  name: string;
  description: string;
  businessDomain: BusinessDomain;

  // 流程结构
  nodes: FlowNode[];
  edges: FlowEdge[];
  sequence: FlowStep[];

  // 对应的代码节点
  codeNodes: string[];            // 涉及的代码节点ID

  // Embedding
  embedding?: number[];           // Flow Embedding向量
  embeddingModel?: string;        // Embedding模型标识

  // 统计信息
  complexity: number;             // 流程复杂度
  avgPathLength: number;          // 平均路径长度
  criticalPathLength: number;     // 关键路径长度
}

// 流程步骤
export interface FlowStep {
  step: number;                   // 步骤序号
  nodeId: string;                 // Flow节点ID
  action: string;                 // 动作描述
  codeNodeId?: string;            // 对应的代码节点ID
  conditions?: string[];          // 执行条件
  expectedResult?: string;        // 预期结果
}

// RAG Chunk
export interface RAGChunk {
  id: string;                     // 格式：chunk:type:id
  type: 'component' | 'api' | 'store' | 'flow';
  content: string;                // 语义化内容

  // 元数据
  metadata: {
    sourceNode: string;           // 源节点ID
    businessDomains: BusinessDomain[]; // 业务域
    dependencies: string[];       // 依赖节点ID
    keywords: string[];           // 关键词
    size: number;                 // chunk大小（字符数）

    // Embedding信息
    embedding?: number[];         // Graph-Injected Embedding
    embeddingModel?: string;      // Embedding模型
    embeddingTimestamp?: string;  // Embedding生成时间
  };

  // chunk关系
  chunkRelations: {
    parentChunks: string[];       // 上级chunk ID
    childChunks: string[];        // 下级chunk ID
    relatedFlows: string[];       // 相关业务流程ID
    similarChunks: string[];      // 相似chunk ID
  };
}

// 完整图谱
export interface CodeGraph {
  // 基础图谱
  metadata: {
    projectName: string;
    projectPath: string;
    version: string;
    generatedAt: string;
    totalNodes: number;
    totalEdges: number;
    analysisDuration: number;
  };

  nodes: CodeNode[];
  edges: GraphEdge[];

  // 图增强层数据
  enrichment: GraphEnrichment;

  // 流程建模层数据
  flows: BusinessFlow[];

  // RAG chunks（可选）
  ragChunks?: RAGChunk[];
}

// 项目源类型
export enum ProjectSourceType {
  LOCAL = "local",
  GIT = "git"
}

// Git 仓库配置
export interface GitRepoConfig {
  url: string;
  branch: string;
  tag?: string;
  clonePath: string;
  cleanClone: boolean;
  depth: number;
  skipLfs: boolean;
  auth?: {
    username?: string;
    password?: string;
    token?: string;
    sshKeyPath?: string;
  };
}

// 本地项目配置
export interface LocalProjectConfig {
  path: string;
}

// 项目配置
export interface ProjectConfig {
  name: string;
  type: ProjectSourceType;
  description: string;
  local?: LocalProjectConfig;
  git?: GitRepoConfig;
}

// 分析配置
export interface AnalysisConfig {
  projectPath?: string; // 可选，用于向后兼容
  patterns: string[];
  exclude: string[];
  maxFileSize: number;
  parseVueSFC: boolean;
  extractComments: boolean;
  followImports: boolean;
}

// 业务域配置
export interface BusinessDomainConfig {
  autoDetectDomains: boolean;
  domainMapping: Record<string, string[]>;
  directoryMapping: Record<string, string[]>;
}

// 图配置
export interface GraphConfig {
  includeNodeTypes: NodeType[];
  edgeTypes: Record<EdgeType, string>;
  enrichment: {
    generateReverseIndex: boolean;
    calculateImpactAnalysis: boolean;
    generateDependencyClosures: boolean;
    riskScoreThreshold: number;
  };
}

// RAG配置
export interface RAGConfig {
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