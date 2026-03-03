# LIMS 代码图谱系统架构设计

## 系统目标

为大型 Vue2 + Java LIMS 项目（>200k 行代码）的前端部分构建一个 **Code Graph System**，提供：

1. **结构化代码知识**：组件、API、Store、路由的完整依赖图谱
2. **反向索引与影响分析**：API 被哪些组件使用，Store 变更影响哪些页面
3. **业务流程建模**：跨文件聚合生成业务流程图
4. **RAG 就绪数据**：为对话式 AI 提供结构化知识 chunk
5. **Graph-to-Embedding**：将图谱注入 Embedding 空间，支持语义检索

## 增强架构概览

```mermaid
graph TB
    subgraph "输入层"
        A[Vue2 前端项目<br/>200k+ 代码行]
        B[项目配置文件<br/>package.json/router/store]
    end

    subgraph "分析引擎"
        C[代码扫描器<br/>AST 解析]
        D[依赖提取器<br/>组件/API/Store]
        E[业务识别器<br/>LIMS 模块分类]
    end

    subgraph "图谱构建层"
        F[依赖关系图<br/>Component → API → Store]
        G[图增强层<br/>Graph Enrichment Layer]
        H[反向索引生成<br/>反向依赖关系]
        I[影响面计算<br/>变更影响分析]
        J[依赖闭包生成<br/>完整依赖链]
    end

    subgraph "流程建模层"
        K[语义摘要生成<br/>200-400 字业务描述]
        L[流程建模层<br/>Flow Modeling Layer]
        M[业务流程节点聚合<br/>跨文件业务逻辑]
        N[Flow Embedding 生成<br/>业务流向量化]
    end

    subgraph "输出层"
        O[结构化索引<br/>/indexes /summaries]
        P[Graph JSON<br/>带反向索引的 JSON-LD]
        Q[RAG 就绪数据<br/>Graph-Injected Chunk]
        R[业务流程图<br/>业务流可视化]
    end

    subgraph "工具链"
        S[增量更新脚本<br/>Git diff 触发]
        T[查询接口<br/>Graph-to-Embedding 检索]
    end

    %% 数据流
    A --> C
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    G --> I
    G --> J
    F --> K
    K --> L
    L --> M
    M --> N
    H --> P
    I --> P
    J --> P
    N --> Q
    O --> T
    P --> T
    Q --> T
    R --> T
    S --> C
```

## 各层详细设计

### 1. 分析引擎层
- **代码扫描器**：基于 TypeScript AST 解析器，支持 .vue、.ts、.js 文件
- **依赖提取器**：识别组件注册、API 调用、Store 引用、路由跳转
- **业务识别器**：基于目录结构和文件名关键词的混合识别策略
  - 样本管理：`sample*`, `specimen*`, `样本*`
  - 检验管理：`detection*`, `gauging*`, `检验*`
  - 报告管理：`report*`, `文档*`, `模板*`
  - 仪器管理：`instrument*`, `设备*`, `仪器*`
  - 权限管理：`auth*`, `permission*`, `role*`

### 2. 图增强层（Graph Enrichment Layer）
位于依赖关系图之后，为图谱添加智能分析能力：

```typescript
interface GraphEnrichment {
  // 反向索引：从被依赖方到依赖方
  reverseIndex: {
    apiConsumers: Map<API, Component[]>  // API 被哪些组件使用
    storeConsumers: Map<Store, Component[]>  // Store 被哪些组件使用
    routeConsumers: Map<Route, Component[]>  // 路由被哪些组件使用
  }

  // 影响面分析：变更会影响到哪些节点
  impactAnalysis: {
    componentImpact: Map<Component, Component[]>  // 组件变更影响哪些组件
    apiImpact: Map<API, Component[]>  // API 变更影响哪些组件
    storeImpact: Map<Store, Component[]>  // Store 变更影响哪些组件
  }

  // 依赖闭包：完整的依赖传递链
  dependencyClosures: {
    componentClosure: Map<Component, Set<Component|API|Store>>
    apiClosure: Map<API, Set<Component>>
    storeClosure: Map<Store, Set<Component>>
  }
}
```

### 3. 流程建模层（Flow Modeling Layer）
位于语义摘要生成之后，聚合多个文件生成业务流程：

```typescript
interface FlowModeling {
  // 业务流程节点识别
  businessFlowNodes: {
    sampleReviewFlow: {  // 样本审核流程
      nodes: Component[]  // 涉及的所有组件
      apis: API[]  // 涉及的所有 API
      stores: Store[]  // 涉及的所有 Store
      sequence: FlowStep[]  // 流程步骤序列
    }
    reportGenerationFlow: {  // 报告生成流程
      nodes: Component[]
      apis: API[]
      stores: Store[]
      sequence: FlowStep[]
    }
  }

  // Flow Embedding 生成
  flowEmbeddings: {
    // 每个业务流程的向量表示
    embeddings: Map<string, number[]>
    // 业务流程间的相似度矩阵
    similarityMatrix: Map<string, Map<string, number>>
  }
}
```

### 4. Graph-to-Embedding 注入
将图谱结构注入到 Embedding 空间：

```typescript
interface GraphInjectedEmbedding {
  // 节点级 Embedding（带图谱上下文）
  nodeEmbeddings: {
    components: Map<Component, number[]>
    apis: Map<API, number[]>
    stores: Map<Store, number[]>
    routes: Map<Route, number[]>
  }

  // 边级 Embedding（关系类型编码）
  edgeEmbeddings: {
    componentToApi: Map<string, number[]>
    componentToStore: Map<string, number[]>
    apiToStore: Map<string, number[]>
  }

  // 子图级 Embedding（业务模块级）
  subgraphEmbeddings: {
    sampleManagement: number[]
    detectionManagement: number[]
    reportManagement: number[]
  }
}
```

## 目录结构

```
lims-fe-graph-system/
├── docs/                          # 文档
│   ├── architecture.md           # 架构设计（本文档）
│   ├── api-reference.md          # API 参考
│   └── examples/                 # 使用示例
├── src/                          # 源码
│   ├── analyzers/               # 分析器
│   │   ├── code-scanner.ts      # 代码扫描器
│   │   ├── dependency-extractor.ts # 依赖提取器
│   │   └── business-identifier.ts # 业务识别器
│   ├── graph-builders/          # 图谱构建器
│   │   ├── dependency-graph.ts  # 依赖关系图
│   │   ├── graph-enricher.ts    # 图增强层
│   │   └── reverse-indexer.ts   # 反向索引器
│   ├── flow-modelers/           # 流程建模器
│   │   ├── flow-aggregator.ts   # 流程聚合器
│   │   ├── flow-embedder.ts     # Flow Embedding 生成
│   │   └── graph-injector.ts    # Graph-to-Embedding 注入
│   ├── chunk-generators/        # Chunk 生成器
│   │   ├── component-chunker.ts # 组件级 chunk
│   │   ├── api-chunker.ts       # API 级 chunk
│   │   └── flow-chunker.ts      # 业务流程级 chunk
│   ├── utils/                   # 工具函数
│   │   ├── ast-parser.ts        # AST 解析工具
│   │   ├── file-walker.ts       # 文件遍历工具
│   │   └── git-diff.ts          # Git diff 工具
│   └── index.ts                 # 主入口
├── scripts/                     # 脚本
│   ├── analyze.js              # 完整分析脚本
│   ├── graph-builder.js        # 图谱构建脚本
│   ├── summary-generator.js    # 摘要生成脚本
│   └── incremental-update.js   # 增量更新脚本
├── outputs/                    # 输出目录
│   ├── indexes/               # 结构化索引
│   │   ├── components.json    # 组件索引
│   │   ├── apis.json         # API 索引
│   │   ├── stores.json       # Store 索引
│   │   └── routes.json       # 路由索引
│   ├── summaries/            # 语义摘要
│   │   ├── by-component/     # 组件级摘要
│   │   ├── by-module/        # 模块级摘要
│   │   └── by-flow/          # 业务流程摘要
│   ├── dependency-graph/     # 依赖图谱
│   │   ├── graph.json        # 完整图谱
│   │   ├── reverse-index.json # 反向索引
│   │   └── impact-analysis.json # 影响分析
│   ├── business-domain/      # 业务域分析
│   │   ├── sample-management.json # 样本管理
│   │   ├── detection-management.json # 检验管理
│   │   └── cross-domain.json # 跨域分析
│   └── rag-chunks/           # RAG 就绪数据
│       ├── components/       # 组件级 chunk
│       ├── apis/            # API 级 chunk
│       ├── flows/           # 业务流程级 chunk
│       └── metadata.json    # chunk 元数据索引
├── package.json              # 项目配置
├── tsconfig.json            # TypeScript 配置
├── README.md                # 项目说明
└── .gitignore               # Git 忽略配置
```

## 核心数据结构

### 1. 基础节点类型
```typescript
interface CodeNode {
  id: string                    // 唯一标识符
  type: 'component' | 'api' | 'store' | 'route' | 'directive' | 'mixin' | 'util'
  filePath: string              // 文件路径
  name: string                  // 名称
  businessDomain: string[]      // 业务域标签
  dependencies: string[]        // 依赖的其他节点 ID
  dependents?: string[]         // 反向依赖（由图增强层填充）
}
```

### 2. 增强图结构
```typescript
interface EnhancedGraph {
  // 基础图谱
  nodes: CodeNode[]
  edges: Array<{
    source: string      // 源节点 ID
    target: string      # 目标节点 ID
    type: 'uses' | 'calls' | 'references' | 'extends'  # 关系类型
    weight?: number     # 关系权重（调用频率等）
  }>

  // 图增强层数据
  enrichment: {
    reverseIndex: {
      [nodeId: string]: string[]  # 哪些节点依赖此节点
    }
    impactAnalysis: {
      [nodeId: string]: {
        directImpact: string[]    # 直接影响节点
        transitiveImpact: string[] # 传递影响节点
        riskScore: number         # 变更风险评分
      }
    }
    dependencyClosures: {
      [nodeId: string]: string[]  # 完整依赖闭包
    }
  }

  // 流程建模层数据
  flows: Array<{
    id: string
    name: string
    description: string
    businessDomain: string
    nodes: string[]      # 涉及的节点 ID
    sequence: Array<{
      step: number
      nodeId: string
      action: string
      conditions?: string[]
    }>
    embedding?: number[] # Flow Embedding
  }>
}
```

### 3. RAG Chunk 结构
```typescript
interface RAGChunk {
  id: string
  type: 'component' | 'api' | 'store' | 'flow'
  content: string                    # 语义化内容
  metadata: {
    sourceNode: string              # 源节点 ID
    businessDomain: string[]
    dependencies: string[]          # 依赖节点 ID
    keywords: string[]              # 关键词
    embedding?: number[]            # Graph-Injected Embedding
  }
  chunkRelations: {
    parentChunks: string[]          # 上级 chunk
    childChunks: string[]           # 下级 chunk
    relatedFlows: string[]          # 相关业务流程
  }
}
```

## 关键算法

### 1. 反向索引生成算法
```
输入：有向依赖图 G = (V, E)
输出：反向索引表 reverseIndex

1. 初始化 reverseIndex = 空 Map
2. 对于每条边 e ∈ E:
   - source = e.source, target = e.target
   - 如果 target 不在 reverseIndex 中: reverseIndex[target] = []
   - 将 source 添加到 reverseIndex[target]
3. 返回 reverseIndex
```

### 2. 影响面计算算法
```
输入：节点 n, 依赖图 G, 反向索引 reverseIndex
输出：影响面 impactSet

1. 获取直接依赖者: direct = reverseIndex[n]
2. 初始化 impactSet = direct
3. 对于每个依赖者 d ∈ direct:
   - 递归计算 d 的影响面: subImpact = 影响面计算(d, G, reverseIndex)
   - 将 subImpact 合并到 impactSet
4. 返回 impactSet
```

### 3. Flow Embedding 生成算法
```
输入：业务流程节点序列 flowNodes
输出：流程向量 flowVector

1. 提取流程特征:
   - 节点类型分布
   - 依赖关系模式
   - 业务域标签
   - 序列模式特征
2. 使用图神经网络编码:
   - 将流程构建为子图
   - 使用 GNN 编码子图结构
   - 聚合节点特征为图级特征
3. 生成 512 维向量表示
```

## 系统优势

1. **全面性**：从代码级到业务级的完整知识表示
2. **智能分析**：反向索引、影响分析、依赖闭包等增强能力
3. **业务流程建模**：跨文件识别和建模业务流程
4. **RAG 优化**：为 AI 检索优化的结构化 chunk
5. **增量更新**：基于 Git diff 的高效更新机制
6. **查询友好**：支持自然语言查询，如"样本审核流程在哪里实现？"

## 示例和文档

### 1. 快速开始
- [README.md](../README.md) - 项目概览和快速入门指南
- [核心脚本示例](./examples/核心脚本示例.md) - 脚本使用详细示例
- [基础使用示例](../scripts/examples/basic-usage.js) - 运行基础示例代码

### 2. 数据结构示例
- [Graph JSON 示例](./examples/Graph-JSON-示例.md) - 完整的代码图谱 JSON 结构
- [RAG Chunk 示例](./examples/RAG-Chunk-示例.md) - RAG 就绪数据块示例

### 3. 配置文件
- [project-config.json](../config/project-config.json) - 项目分析配置
- [business-domains.json](../config/business-domains.json) - 业务域映射配置

### 4. API 参考
- [类型定义](../src/types/index.ts) - 核心类型和接口定义
- [主系统类](../src/index.ts) - CodeGraphSystem 主类 API

## 最佳实践

### 1. 大型项目分析
```javascript
// 分批处理避免内存溢出
const config = {
  analysis: {
    batchSize: 50,
    concurrentParsers: 4,
    cacheAST: true
  }
};
```

### 2. 增量更新策略
- 每日定时运行增量更新，对比基准设为前一天
- 重要功能上线前运行影响分析，评估变更风险
- 集成到 CI/CD 流水线，自动分析代码变更

### 3. RAG 优化配置
```javascript
const ragConfig = {
  chunkSize: {
    component: 1200,    // 组件描述适中详细
    api: 1000,          // API 文档重点突出参数和响应
    flow: 1800,         // 业务流程需要完整描述
    store: 800          // Store 聚焦状态管理
  },
  embedding: {
    injectGraphContext: true,  // 注入图谱结构信息
    includeRelations: true     // 包含关系信息
  }
};
```

## 故障排除

### 常见问题
1. **内存使用过高**：减小 `batchSize`，启用 `cacheAST`
2. **分析速度慢**：增加 `concurrentParsers`，排除不必要文件
3. **Git diff 失败**：确保有足够的 Git 历史，检查权限

### 调试日志
```bash
# 启用详细日志
DEBUG=code-graph:* npm run analyze

# 性能分析
node --prof scripts/analyze.js
```

## 贡献指南

### 添加新的分析器
1. 在 `src/analyzers/` 创建新文件
2. 实现标准的分析器接口
3. 在 `src/index.ts` 中集成
4. 添加测试用例

### 扩展业务域识别
1. 编辑 `config/business-domains.json`
2. 添加新的业务域规则
3. 更新业务识别器逻辑

### 报告问题
1. 提供完整的错误日志
2. 描述复现步骤
3. 提供相关配置信息

## 下一步计划

1. 实现基础代码扫描器
2. 构建依赖关系图
3. 实现图增强层（反向索引、影响分析）
4. 开发流程建模层
5. 集成 Graph-to-Embedding
6. 创建查询接口

---
*最后更新：2026-03-02*
*架构版本：v2.0（增强版）*