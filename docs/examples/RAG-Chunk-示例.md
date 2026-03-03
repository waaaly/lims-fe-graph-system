# RAG Chunk 示例

## RAG 就绪数据块结构

RAG (Retrieval-Augmented Generation) Chunk 是为 AI 检索优化的结构化数据块，包含语义化内容、元数据和 Graph-Injected Embedding。

### 1. 组件级 Chunk 示例

```json
{
  "id": "chunk:component:sample-review:main",
  "type": "component",
  "content": "组件名称：SampleReview（样本审核组件）\n\n功能描述：该组件是 LIMS 系统中样本审核流程的核心界面组件，主要负责以下功能：\n1. 显示待审核样本列表，支持分页、筛选和排序\n2. 提供样本详细信息查看，包括样本基本信息、检测项目、历史记录\n3. 审核表单包含审核意见输入、质量控制检查、审核决策选择（通过/拒绝/补充材料）\n4. 集成权限检查，确保只有有权限的用户才能执行审核操作\n5. 实时状态更新，审核后自动刷新样本状态\n\n业务域：样本管理、流程管理\n\n技术实现：\n- 基于 Vue2 的单文件组件，使用 Composition API 风格\n- 依赖 sample-module Vuex store 管理状态\n- 调用 getSampleList 和 updateSampleStatus API 进行数据操作\n- 使用 BaseModal 和 DataTable 子组件构建界面\n- 集成 PermissionMixin 进行权限控制\n\n关键依赖：\n- API: getSampleList（获取样本列表）、updateSampleStatus（更新样本状态）\n- Store: sample-module（样本状态管理）\n- 组件: BaseModal（模态框）、DataTable（数据表格）\n- 工具: date-formatter（日期格式化）\n\n使用场景：\n- 样本审核员审核待处理样本\n- 质量控制人员检查样本数据完整性\n- 主管查看审核历史记录\n\n注意事项：\n- 需要 sample:review 权限才能访问\n- 审核决策提交后不可撤销\n- 集成质量控制规则检查，不通过的样本无法审核",

  "metadata": {
    "sourceNode": "component:sample-review",
    "businessDomains": ["样本管理", "流程管理"],
    "dependencies": [
      "api:sample:getSampleList",
      "api:sample:updateSampleStatus",
      "store:sample-module",
      "component:base-modal",
      "component:data-table",
      "util:date-formatter"
    ],
    "keywords": [
      "样本审核",
      "质量控制",
      "审核流程",
      "Vue组件",
      "权限控制",
      "状态管理",
      "数据表格",
      "模态框"
    ],
    "size": 1250,

    "embedding": [
      0.034, -0.128, 0.256, -0.089, 0.412, -0.203, 0.178, -0.045,
      0.321, -0.156, 0.278, -0.092, 0.389, -0.211, 0.167, -0.038,
      // ... 总共 768 维向量
    ],
    "embeddingModel": "graph-injected-bert-768d",
    "embeddingTimestamp": "2026-03-02T14:30:45.123Z",

    "codeInfo": {
      "filePath": "src/components/sample/SampleReview.vue",
      "lineStart": 1,
      "lineEnd": 250,
      "complexity": 8.5,
      "dependenciesCount": 6,
      "dependentsCount": 3
    },

    "qualityMetrics": {
      "coherenceScore": 0.92,
      "relevanceScore": 0.88,
      "completenessScore": 0.95,
      "specificityScore": 0.85
    }
  },

  "chunkRelations": {
    "parentChunks": [
      "chunk:flow:sample-review-process:overview",
      "chunk:module:sample-management:overview"
    ],
    "childChunks": [
      "chunk:component:sample-review:api-integration",
      "chunk:component:sample-review:state-management",
      "chunk:component:sample-review:ui-elements"
    ],
    "relatedFlows": [
      "flow:sample-review-process",
      "flow:sample-quality-control",
      "flow:report-generation"
    ],
    "similarChunks": [
      "chunk:component:sample-list",
      "chunk:component:sample-editor",
      "chunk:component:quality-check"
    ]
  }
}
```

### 2. API 级 Chunk 示例

```json
{
  "id": "chunk:api:sample:getSampleList:full",
  "type": "api",
  "content": "API 名称：getSampleList（获取样本列表）\n\n功能描述：该 API 是样本管理模块的核心数据接口，用于检索和过滤样本数据。主要功能包括：\n1. 分页查询样本列表，支持页码和页面大小参数\n2. 多条件过滤，包括样本状态、创建时间范围、创建人、检测项目等\n3. 排序支持，可按创建时间、样本编号、优先级等字段排序\n4. 权限检查，确保用户只能访问有权限的样本数据\n5. 数据缓存，提高频繁查询的性能\n\n接口规范：\n- HTTP 方法：GET\n- 端点：/api/v1/samples\n- 认证：Bearer Token 认证\n- 响应格式：JSON\n\n请求参数：\n- page：页码，从 1 开始（可选，默认值：1）\n- size：每页记录数（可选，默认值：20，最大值：100）\n- status：样本状态过滤，支持多个状态用逗号分隔（可选）\n- startDate：创建开始时间，ISO 8601 格式（可选）\n- endDate：创建结束时间，ISO 8601 格式（可选）\n- createdBy：创建人 ID（可选）\n- projectId：检测项目 ID（可选）\n- sortBy：排序字段（可选，默认：createdAt）\n- sortOrder：排序方向（可选，默认：desc）\n\n响应结构：\n{\n  \"success\": true,\n  \"data\": {\n    \"items\": [样本对象数组],\n    \"total\": 总记录数,\n    \"page\": 当前页码,\n    \"size\": 每页大小\n  },\n  \"message\": \"查询成功\"\n}\n\n错误处理：\n- 400：参数验证失败\n- 401：未授权访问\n- 403：权限不足\n- 500：服务器内部错误\n\n使用示例：\n// 获取第一页的待审核样本\nGET /api/v1/samples?page=1&size=20&status=PENDING&sortBy=createdAt&sortOrder=desc\n\n依赖关系：\n- 数据层：SampleRepository 数据访问层\n- 权限：PermissionService 权限检查服务\n- 缓存：RedisCacheService 缓存服务\n\n性能考虑：\n- 数据库查询使用索引优化\n- 频繁查询结果缓存 5 分钟\n- 分页查询使用游标优化大数据集",

  "metadata": {
    "sourceNode": "api:sample:getSampleList",
    "businessDomains": ["样本管理"],
    "dependencies": [
      "util:request",
      "store:user",
      "repository:sample-repository",
      "service:permission-service",
      "service:cache-service"
    ],
    "keywords": [
      "REST API",
      "样本列表",
      "分页查询",
      "数据过滤",
      "权限控制",
      "缓存优化",
      "错误处理",
      "性能优化"
    ],
    "size": 1450,

    "embedding": [
      -0.045, 0.167, -0.234, 0.089, -0.312, 0.145, -0.189, 0.067,
      0.278, -0.123, 0.345, -0.078, 0.412, -0.189, 0.156, -0.045,
      // ... 768 维向量
    ],
    "embeddingModel": "graph-injected-bert-768d",
    "embeddingTimestamp": "2026-03-02T14:30:45.123Z",

    "apiInfo": {
      "httpMethod": "GET",
      "endpoint": "/api/v1/samples",
      "authentication": "Bearer Token",
      "rateLimit": "100 req/minute",
      "timeout": "30s"
    },

    "qualityMetrics": {
      "coherenceScore": 0.95,
      "relevanceScore": 0.90,
      "completenessScore": 0.97,
      "specificityScore": 0.88
    }
  },

  "chunkRelations": {
    "parentChunks": [
      "chunk:module:sample-management:api-overview",
      "chunk:architecture:rest-api-design"
    ],
    "childChunks": [
      "chunk:api:sample:getSampleList:parameters",
      "chunk:api:sample:getSampleList:response",
      "chunk:api:sample:getSampleList:errors"
    ],
    "relatedFlows": [
      "flow:sample-review-process",
      "flow:sample-list-display",
      "flow:sample-search"
    ],
    "similarChunks": [
      "chunk:api:sample:getSampleDetails",
      "chunk:api:report:getReportList",
      "chunk:api:instrument:getInstrumentList"
    ]
  }
}
```

### 3. 业务流程级 Chunk 示例

```json
{
  "id": "chunk:flow:sample-review-process:detailed",
  "type": "flow",
  "content": "业务流程：样本审核流程\n\n流程描述：该流程定义了从样本提交到审核完成的完整业务操作序列，确保样本质量控制和审核规范性。\n\n业务目标：\n1. 确保样本数据完整性和准确性\n2. 执行质量控制规则检查\n3. 规范审核决策流程\n4. 记录审核历史用于追溯\n5. 集成权限控制保证数据安全\n\n参与角色：\n- 样本提交人：创建和提交样本\n- 审核员：审核样本并做出决策\n- 质量控制员：执行质量控制检查\n- 主管：查看审核历史和统计数据\n\n流程步骤：\n1. 开始审核：用户选择待审核样本，系统验证用户权限和样本状态\n2. 数据加载：调用 getSampleList API 获取样本详细信息，包括检测项目、历史记录等\n3. 质量控制：自动执行预定义的质量控制规则检查，验证数据完整性\n4. 审核评估：审核员查看样本数据、检测结果、历史记录，评估样本质量\n5. 决策制定：审核员选择审核决策（通过、拒绝、需要补充材料）并填写审核意见\n6. 状态更新：调用 updateSampleStatus API 更新样本状态，记录审核历史\n7. 通知发送：根据审核结果发送通知给相关人员（可选）\n8. 流程完成：返回样本列表页面，显示更新后的状态\n\n异常处理：\n- 权限不足：显示错误提示，终止流程\n- 质量控制失败：显示具体失败原因，阻止继续审核\n- API 调用失败：重试机制，显示错误提示\n- 数据不一致：记录异常，通知系统管理员\n\n业务规则：\n- 只有状态为'待审核'的样本才能进入审核流程\n- 审核员不能审核自己提交的样本（回避原则）\n- 拒绝的样本必须填写详细原因\n- 需要补充材料的样本可重新提交审核\n- 审核决策提交后 24 小时内可申请复核\n\n技术实现：\n- 前端：SampleReview 组件为主界面，集成多个子组件\n- 状态管理：sample-module Vuex store 管理样本状态\n- API 集成：getSampleList、updateSampleStatus、validateQualityRules\n- 权限控制：PermissionMixin 和角色权限检查\n- 事件处理：审核状态变更事件监听和响应\n\n性能要求：\n- 页面加载时间 < 3 秒\n- 审核操作响应时间 < 2 秒\n- 支持并发审核操作\n- 数据实时同步更新",

  "metadata": {
    "sourceNode": "flow:sample-review-process",
    "businessDomains": ["样本管理", "流程管理", "质量控制"],
    "dependencies": [
      "component:sample-review",
      "api:sample:getSampleList",
      "api:sample:updateSampleStatus",
      "store:sample-module",
      "component:quality-check",
      "api:quality:validate",
      "component:sample-dashboard"
    ],
    "keywords": [
      "样本审核",
      "业务流程",
      "质量控制",
      "审核决策",
      "权限控制",
      "异常处理",
      "性能要求",
      "技术实现"
    ],
    "size": 1850,

    "embedding": [
      0.123, -0.234, 0.345, -0.156, 0.278, -0.189, 0.412, -0.067,
      -0.045, 0.167, -0.289, 0.134, 0.356, -0.178, 0.267, -0.089,
      // ... 768 维向量
    ],
    "embeddingModel": "graph-injected-bert-768d",
    "embeddingTimestamp": "2026-03-02T14:30:45.123Z",

    "flowInfo": {
      "complexity": 7.8,
      "avgPathLength": 5.2,
      "criticalPathLength": 6,
      "nodeCount": 6,
      "edgeCount": 5,
      "decisionPoints": 1
    },

    "qualityMetrics": {
      "coherenceScore": 0.94,
      "relevanceScore": 0.91,
      "completenessScore": 0.96,
      "specificityScore": 0.89
    }
  },

  "chunkRelations": {
    "parentChunks": [
      "chunk:domain:sample-management:overview",
      "chunk:system:workflow-management"
    ],
    "childChunks": [
      "chunk:flow:sample-review-process:step1-start",
      "chunk:flow:sample-review-process:step2-data-loading",
      "chunk:flow:sample-review-process:step3-quality-control",
      "chunk:flow:sample-review-process:step4-review-assessment",
      "chunk:flow:sample-review-process:step5-decision-making",
      "chunk:flow:sample-review-process:step6-status-update",
      "chunk:flow:sample-review-process:step7-notification",
      "chunk:flow:sample-review-process:step8-completion"
    ],
    "relatedFlows": [
      "flow:sample-submission-process",
      "flow:sample-quality-control",
      "flow:report-generation-process",
      "flow:instrument-calibration"
    ],
    "similarChunks": [
      "chunk:flow:report-review-process",
      "chunk:flow:instrument-maintenance",
      "chunk:flow:user-onboarding"
    ]
  }
}
```

### 4. Store 级 Chunk 示例

```json
{
  "id": "chunk:store:sample-module:overview",
  "type": "store",
  "content": "Store 模块：sample-module（样本管理 Vuex Store）\n\n功能描述：该 Vuex 模块负责管理 LIMS 系统中样本相关的所有前端状态，提供统一的状态管理和数据流控制。\n\n核心状态：\n1. sampleList：样本列表数据，包含分页信息和过滤条件\n2. currentSample：当前选中的样本详细信息\n3. filter：样本列表过滤条件（状态、时间范围、创建人等）\n4. pagination：分页信息（当前页、每页大小、总记录数）\n5. loading：各种操作加载状态\n6. errors：错误信息存储\n\nActions：\n- fetchSampleList：获取样本列表，调用 getSampleList API\n- fetchSampleDetails：获取样本详细信息\n- updateSample：更新样本信息，调用 updateSampleStatus API\n- deleteSample：删除样本（软删除）\n- resetFilter：重置过滤条件\n- exportSamples：导出样本数据\n\nMutations：\n- SET_SAMPLE_LIST：设置样本列表数据\n- SET_CURRENT_SAMPLE：设置当前样本\n- UPDATE_FILTER：更新过滤条件\n- UPDATE_PAGINATION：更新分页信息\n- SET_LOADING：设置加载状态\n- SET_ERROR：设置错误信息\n\nGetters：\n- filteredSamples：根据当前过滤条件返回筛选后的样本列表\n- sampleCount：返回符合条件的样本总数\n- currentSampleWithHistory：返回当前样本及其历史记录\n- isLoading：返回是否正在加载\n- hasError：返回是否有错误\n\n模块配置：\n- namespaced: true（启用命名空间）\n- 持久化：关键状态持久化到 localStorage\n- 严格模式：开发环境下启用严格模式\n- 插件：集成 vuex-persistedstate 插件\n\n使用模式：\n1. 组件通过 mapState、mapGetters 访问状态\n2. 组件通过 mapActions 调用 actions\n3. Actions 处理异步操作和 API 调用\n4. Mutations 同步更新状态\n5. Getters 提供派生状态和计算属性\n\n性能优化：\n- 状态分片：按功能模块划分状态\n- 惰性加载：按需加载模块\n- 缓存策略：频繁访问的数据缓存\n- 批量更新：减少不必要的重渲染",

  "metadata": {
    "sourceNode": "store:sample-module",
    "businessDomains": ["样本管理", "状态管理"],
    "dependencies": [
      "store:user",
      "store:permission",
      "api:sample:getSampleList",
      "api:sample:updateSampleStatus"
    ],
    "keywords": [
      "Vuex",
      "状态管理",
      "样本状态",
      "数据流",
      "Actions",
      "Mutations",
      "Getters",
      "性能优化"
    ],
    "size": 1350,

    "embedding": [
      0.067, -0.189, 0.256, -0.134, 0.345, -0.167, 0.278, -0.078,
      -0.045, 0.123, -0.234, 0.089, 0.312, -0.145, 0.189, -0.067,
      // ... 768 维向量
    ],
    "embeddingModel": "graph-injected-bert-768d",
    "embeddingTimestamp": "2026-03-02T14:30:45.123Z",

    "storeInfo": {
      "vuexModule": true,
      "namespaced": true,
      "stateProperties": 6,
      "actionsCount": 6,
      "mutationsCount": 6,
      "gettersCount": 5
    },

    "qualityMetrics": {
      "coherenceScore": 0.91,
      "relevanceScore": 0.87,
      "completenessScore": 0.93,
      "specificityScore": 0.84
    }
  },

  "chunkRelations": {
    "parentChunks": [
      "chunk:architecture:state-management",
      "chunk:module:sample-management:overview"
    ],
    "childChunks": [
      "chunk:store:sample-module:state",
      "chunk:store:sample-module:actions",
      "chunk:store:sample-module:mutations",
      "chunk:store:sample-module:getters"
    ],
    "relatedFlows": [
      "flow:sample-review-process",
      "flow:sample-list-display",
      "flow:sample-search"
    ],
    "similarChunks": [
      "chunk:store:report-module",
      "chunk:store:instrument-module",
      "chunk:store:user-module"
    ]
  }
}
```

## Chunk 关系网络

### 1. 层级关系
```
样本管理模块 (parent)
├── 样本审核流程 (child)
│   ├── SampleReview 组件 (child)
│   │   ├── API 集成 (child)
│   │   ├── 状态管理 (child)
│   │   └── UI 元素 (child)
│   ├── getSampleList API (child)
│   │   ├── 参数说明 (child)
│   │   ├── 响应结构 (child)
│   │   └── 错误处理 (child)
│   └── sample-module Store (child)
│       ├── 状态定义 (child)
│       ├── Actions (child)
│       ├── Mutations (child)
│       └── Getters (child)
└── 相关业务流程 (related)
    ├── 样本提交流程
    ├── 质量控制流程
    └── 报告生成流程
```

### 2. 相似性关系
- **组件相似性**：基于功能、业务域、技术实现的相似度
- **API 相似性**：基于接口模式、使用场景、数据模型的相似度
- **流程相似性**：基于业务目标、步骤结构、参与角色的相似度

## Graph-Injected Embedding 特性

### 1. 图谱信息注入
Embedding 向量不仅基于文本内容，还注入了图谱结构信息：
- **节点关系**：依赖、被依赖关系编码
- **业务上下文**：业务域标签、使用场景
- **结构特征**：中心性、重要性指标
- **流程位置**：在业务流程中的角色

### 2. 检索优势
1. **语义检索**：支持自然语言查询，如"如何实现样本审核功能？"
2. **结构感知**：理解代码实体间的关系
3. **业务理解**：识别业务域和业务流程
4. **变更影响**：评估变更的影响范围

### 3. 使用场景
```javascript
// 语义搜索示例
const query = "样本审核流程的实现";
const queryEmbedding = await generateEmbedding(query);

// 在 RAG chunks 中搜索最相关的 chunk
const relevantChunks = ragChunks
  .map(chunk => ({
    chunk,
    similarity: cosineSimilarity(queryEmbedding, chunk.metadata.embedding)
  }))
  .sort((a, b) => b.similarity - a.similarity)
  .slice(0, 5);
```

## 质量控制指标

每个 chunk 都包含质量评估指标：
- `coherenceScore` (0-1)：内容连贯性
- `relevanceScore` (0-1)：与源节点的相关性
- `completenessScore` (0-1)：信息完整性
- `specificityScore` (0-1)：具体程度和细节

这些指标帮助评估 chunk 质量，指导后续优化和检索结果排序。

---

通过这些结构化的 RAG Chunk，AI 系统能够：
1. 准确理解代码功能和业务逻辑
2. 检索相关的代码知识和实现细节
3. 回答关于代码库的复杂问题
4. 提供代码变更建议和影响分析
5. 辅助新开发者快速理解系统架构