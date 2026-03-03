# Graph JSON 示例

## 完整代码图谱结构

下面展示一个完整的代码图谱 JSON 示例，包含节点、边、图增强层和流程建模层数据。

```json
{
  "metadata": {
    "projectName": "LIMS 前端系统",
    "projectPath": "D:/rocky-work/v3-labscare",
    "version": "1.0.0",
    "generatedAt": "2026-03-02T14:30:45.123Z",
    "totalNodes": 2456,
    "totalEdges": 8923,
    "analysisDuration": 45.2
  },

  "nodes": [
    {
      "id": "component:sample-review",
      "type": "component",
      "name": "SampleReview",
      "filePath": "src/components/sample/SampleReview.vue",
      "displayName": "样本审核组件",
      "description": "负责样本审核流程的主要组件，包含样本列表、审核表单和操作按钮",

      "businessDomains": ["样本管理", "流程管理"],
      "keywords": ["样本审核", "质量控制", "审核流程", "样本状态"],

      "lineStart": 1,
      "lineEnd": 250,
      "sourceCode": "<template>...</template>",

      "dependencies": [
        "api:sample:getSampleList",
        "api:sample:updateSampleStatus",
        "store:sample-module",
        "component:base-modal",
        "component:data-table",
        "util:date-formatter"
      ],
      "dependents": [
        "component:sample-dashboard",
        "component:workflow-manager",
        "route:sample-review-route"
      ],

      "metadata": {
        "vueOptions": {
          "components": ["BaseModal", "DataTable"],
          "mixins": ["PermissionMixin"],
          "directives": ["v-permission"]
        },
        "complexity": 8.5,
        "testCoverage": 0.75
      },
      "createdAt": "2026-03-02T14:30:45.123Z",
      "updatedAt": "2026-03-02T14:30:45.123Z"
    },
    {
      "id": "api:sample:getSampleList",
      "type": "api",
      "name": "getSampleList",
      "filePath": "src/api/sample.ts",
      "displayName": "获取样本列表 API",
      "description": "获取样本列表的 REST API 接口，支持分页、过滤和排序",

      "businessDomains": ["样本管理"],
      "keywords": ["样本列表", "分页查询", "REST API", "数据获取"],

      "lineStart": 45,
      "lineEnd": 85,
      "sourceCode": "export function getSampleList(params) { ... }",

      "dependencies": ["util:request", "store:user"],
      "dependents": [
        "component:sample-review",
        "component:sample-list",
        "component:sample-dashboard",
        "component:report-generator"
      ],

      "metadata": {
        "httpMethod": "GET",
        "endpoint": "/api/v1/samples",
        "parameters": ["page", "size", "status", "startDate", "endDate"],
        "responseType": "SampleListResponse",
        "errorCodes": [400, 401, 403, 500]
      },
      "createdAt": "2026-03-02T14:30:45.123Z",
      "updatedAt": "2026-03-02T14:30:45.123Z"
    },
    {
      "id": "store:sample-module",
      "type": "store",
      "name": "sample-module",
      "filePath": "src/store/modules/sample.js",
      "displayName": "样本管理 Store",
      "description": "Vuex 模块，管理样本相关状态、getters、mutations 和 actions",

      "businessDomains": ["样本管理", "状态管理"],
      "keywords": ["Vuex", "状态管理", "样本状态", "数据缓存"],

      "lineStart": 1,
      "lineEnd": 120,
      "sourceCode": "export default { state: { ... } }",

      "dependencies": ["store:user", "store:permission"],
      "dependents": [
        "component:sample-review",
        "component:sample-list",
        "component:sample-editor",
        "component:workflow-manager"
      ],

      "metadata": {
        "vuexModule": true,
        "namespaced": true,
        "stateProperties": ["sampleList", "currentSample", "filter", "pagination"],
        "actions": ["fetchSampleList", "updateSample", "deleteSample"],
        "mutations": ["SET_SAMPLE_LIST", "SET_CURRENT_SAMPLE"],
        "getters": ["filteredSamples", "sampleCount"]
      },
      "createdAt": "2026-03-02T14:30:45.123Z",
      "updatedAt": "2026-03-02T14:30:45.123Z"
    }
  ],

  "edges": [
    {
      "id": "component:sample-review->api:sample:getSampleList:calls",
      "source": "component:sample-review",
      "target": "api:sample:getSampleList",
      "type": "calls",
      "weight": 8,
      "description": "SampleReview 组件调用 getSampleList API 获取样本数据",

      "sourceLocation": {
        "filePath": "src/components/sample/SampleReview.vue",
        "line": 85,
        "column": 15
      },
      "targetLocation": {
        "filePath": "src/api/sample.ts",
        "line": 45,
        "column": 25
      },

      "context": "mounted() 钩子中和搜索条件变更时调用",
      "frequency": 0.85
    },
    {
      "id": "component:sample-review->store:sample-module:references",
      "source": "component:sample-review",
      "target": "store:sample-module",
      "type": "references",
      "weight": 6,
      "description": "SampleReview 组件引用 sample-module store 中的状态和 actions",

      "sourceLocation": {
        "filePath": "src/components/sample/SampleReview.vue",
        "line": 120,
        "column": 10
      },
      "targetLocation": {
        "filePath": "src/store/modules/sample.js",
        "line": 60,
        "column": 8
      },

      "context": "mapState 和 mapActions 映射",
      "frequency": 0.95
    },
    {
      "id": "store:sample-module->api:sample:getSampleList:depends_on",
      "source": "store:sample-module",
      "target": "api:sample:getSampleList",
      "type": "depends_on",
      "weight": 7,
      "description": "sample-module store 的 fetchSampleList action 依赖 getSampleList API",

      "sourceLocation": {
        "filePath": "src/store/modules/sample.js",
        "line": 75,
        "column": 20
      },
      "targetLocation": {
        "filePath": "src/api/sample.ts",
        "line": 45,
        "column": 25
      },

      "context": "fetchSampleList action 实现",
      "frequency": 0.75
    }
  ],

  "enrichment": {
    "reverseIndex": {
      "api:sample:getSampleList": [
        "component:sample-review",
        "component:sample-list",
        "component:sample-dashboard",
        "component:report-generator",
        "store:sample-module"
      ],
      "store:sample-module": [
        "component:sample-review",
        "component:sample-list",
        "component:sample-editor",
        "component:workflow-manager"
      ]
    },

    "impactAnalysis": {
      "component:sample-review": {
        "directImpact": [
          "component:sample-dashboard",
          "component:workflow-manager",
          "route:sample-review-route"
        ],
        "transitiveImpact": [
          "component:quality-check",
          "component:report-viewer",
          "route:workflow-route"
        ],
        "riskScore": 0.82,
        "criticalPaths": [
          ["component:sample-review", "component:workflow-manager", "component:quality-check"],
          ["component:sample-review", "component:sample-dashboard", "route:main-dashboard"]
        ]
      },
      "api:sample:getSampleList": {
        "directImpact": [
          "component:sample-review",
          "component:sample-list",
          "component:sample-dashboard",
          "component:report-generator",
          "store:sample-module"
        ],
        "transitiveImpact": [
          "component:quality-check",
          "component:statistics-view",
          "route:sample-route"
        ],
        "riskScore": 0.91,
        "criticalPaths": [
          ["api:sample:getSampleList", "component:sample-review", "component:workflow-manager"],
          ["api:sample:getSampleList", "store:sample-module", "component:sample-dashboard"]
        ]
      }
    },

    "dependencyClosures": {
      "component:sample-review": [
        "api:sample:getSampleList",
        "api:sample:updateSampleStatus",
        "store:sample-module",
        "component:base-modal",
        "component:data-table",
        "util:date-formatter",
        "store:user",
        "store:permission",
        "util:request"
      ]
    },

    "centrality": {
      "api:sample:getSampleList": {
        "degree": 8.5,
        "betweenness": 0.76,
        "closeness": 0.89,
        "pagerank": 0.92
      },
      "component:sample-review": {
        "degree": 6.2,
        "betweenness": 0.45,
        "closeness": 0.72,
        "pagerank": 0.78
      }
    }
  },

  "flows": [
    {
      "id": "flow:sample-review-process",
      "name": "样本审核流程",
      "description": "从样本提交到审核完成的完整业务流程，包括状态检查、质量控制、审核决策等步骤",
      "businessDomain": "样本管理",

      "nodes": [
        {
          "id": "flow-node:sample-review:start",
          "name": "开始样本审核",
          "type": "start",
          "codeNodeIds": ["component:sample-review"],
          "description": "用户点击审核按钮开始样本审核流程"
        },
        {
          "id": "flow-node:sample-review:check-status",
          "name": "检查样本状态",
          "type": "action",
          "codeNodeIds": ["api:sample:getSampleList", "component:sample-review"],
          "description": "调用API获取样本当前状态，验证是否可审核",
          "conditions": ["样本状态 = '待审核'", "用户有审核权限"]
        },
        {
          "id": "flow-node:sample-review:quality-check",
          "name": "质量控制检查",
          "type": "action",
          "codeNodeIds": ["component:quality-check", "api:quality:validate"],
          "description": "执行质量控制规则检查，验证样本数据完整性",
          "conditions": ["质量控制规则通过"]
        },
        {
          "id": "flow-node:sample-review:make-decision",
          "name": "审核决策",
          "type": "decision",
          "codeNodeIds": ["component:sample-review", "store:sample-module"],
          "description": "审核员做出通过、拒绝或需要补充材料的决策",
          "conditions": ["审核意见 ≠ 空", "决策 ∈ ['通过', '拒绝', '补充材料']"]
        },
        {
          "id": "flow-node:sample-review:update-status",
          "name": "更新样本状态",
          "type": "action",
          "codeNodeIds": ["api:sample:updateSampleStatus", "store:sample-module"],
          "description": "根据审核决策更新样本状态并保存到数据库",
          "conditions": ["API调用成功", "状态更新完成"]
        },
        {
          "id": "flow-node:sample-review:end",
          "name": "审核完成",
          "type": "end",
          "codeNodeIds": ["component:sample-review", "component:sample-dashboard"],
          "description": "审核流程完成，返回样本列表页面"
        }
      ],

      "edges": [
        {
          "id": "flow-edge:start->check-status",
          "source": "flow-node:sample-review:start",
          "target": "flow-node:sample-review:check-status",
          "type": "sequence",
          "condition": "用户点击审核按钮"
        },
        {
          "id": "flow-edge:check-status->quality-check",
          "source": "flow-node:sample-review:check-status",
          "target": "flow-node:sample-review:quality-check",
          "type": "sequence",
          "condition": "样本状态验证通过"
        },
        {
          "id": "flow-edge:quality-check->make-decision",
          "source": "flow-node:sample-review:quality-check",
          "target": "flow-node:sample-review:make-decision",
          "type": "sequence",
          "condition": "质量控制检查通过"
        },
        {
          "id": "flow-edge:make-decision->update-status",
          "source": "flow-node:sample-review:make-decision",
          "target": "flow-node:sample-review:update-status",
          "type": "sequence",
          "condition": "审核决策已做出"
        },
        {
          "id": "flow-edge:update-status->end",
          "source": "flow-node:sample-review:update-status",
          "target": "flow-node:sample-review:end",
          "type": "sequence",
          "condition": "状态更新成功"
        }
      ],

      "sequence": [
        {
          "step": 1,
          "nodeId": "flow-node:sample-review:start",
          "action": "开始样本审核流程",
          "codeNodeId": "component:sample-review",
          "conditions": ["用户有审核权限"],
          "expectedResult": "审核界面打开，加载样本数据"
        },
        {
          "step": 2,
          "nodeId": "flow-node:sample-review:check-status",
          "action": "检查样本状态和权限",
          "codeNodeId": "api:sample:getSampleList",
          "conditions": ["样本状态 = '待审核'"],
          "expectedResult": "显示样本详细信息，启用审核表单"
        },
        {
          "step": 3,
          "nodeId": "flow-node:sample-review:quality-check",
          "action": "执行质量控制规则检查",
          "codeNodeId": "api:quality:validate",
          "conditions": ["质量控制规则通过"],
          "expectedResult": "质量控制通过，允许继续审核"
        },
        {
          "step": 4,
          "nodeId": "flow-node:sample-review:make-decision",
          "action": "填写审核意见并做出决策",
          "codeNodeId": "component:sample-review",
          "conditions": ["审核意见 ≠ 空", "决策有效"],
          "expectedResult": "审核决策已确定，准备更新状态"
        },
        {
          "step": 5,
          "nodeId": "flow-node:sample-review:update-status",
          "action": "更新样本状态到数据库",
          "codeNodeId": "api:sample:updateSampleStatus",
          "conditions": ["API调用成功"],
          "expectedResult": "样本状态更新成功，显示成功提示"
        },
        {
          "step": 6,
          "nodeId": "flow-node:sample-review:end",
          "action": "返回样本列表页面",
          "codeNodeId": "component:sample-dashboard",
          "conditions": [],
          "expectedResult": "审核流程完成，显示更新后的样本列表"
        }
      ],

      "codeNodes": [
        "component:sample-review",
        "api:sample:getSampleList",
        "api:sample:updateSampleStatus",
        "store:sample-module",
        "component:quality-check",
        "api:quality:validate",
        "component:sample-dashboard"
      ],

      "embedding": [0.12, 0.34, -0.56, 0.78, ...], // 512维向量
      "embeddingModel": "graph-injected-v1",

      "complexity": 7.8,
      "avgPathLength": 5.2,
      "criticalPathLength": 6
    }
  ],

  "ragChunks": [
    // 将在 RAG Chunk 示例中详细展示
  ]
}
```

## 关键字段说明

### 1. 元数据（metadata）
- `projectName`: 项目名称
- `totalNodes`: 图谱中总节点数
- `totalEdges`: 图谱中总边数
- `analysisDuration`: 分析耗时（秒）

### 2. 节点（nodes）
- `id`: 唯一标识符，格式为 `type:name` 或 `type:module:name`
- `businessDomains`: 业务域标签数组
- `dependencies`: 该节点依赖的其他节点ID
- `dependents`: 依赖此节点的其他节点ID（由反向索引填充）
- `metadata`: 扩展元数据，根据节点类型不同而不同

### 3. 边（edges）
- `type`: 关系类型（calls、references、uses、navigates等）
- `weight`: 关系权重（1-10），表示关系强度
- `sourceLocation`/`targetLocation`: 代码位置信息
- `frequency`: 调用频率（如果可统计）

### 4. 图增强层（enrichment）
- `reverseIndex`: 反向索引，快速查找依赖某节点的所有节点
- `impactAnalysis`: 影响分析，计算节点变更的影响范围
- `dependencyClosures`: 依赖闭包，节点的完整依赖链
- `centrality`: 中心性指标，识别图中关键节点

### 5. 流程建模层（flows）
- `nodes`: 流程节点，包括开始、结束、动作、决策等类型
- `edges`: 流程边，描述节点间的转移关系
- `sequence`: 流程步骤序列，详细描述每个步骤
- `embedding`: Flow Embedding 向量，用于语义检索

## 查询示例

### 1. 查找 API 的使用者
```javascript
// 使用反向索引快速查找
const apiId = "api:sample:getSampleList";
const consumers = graph.enrichment.reverseIndex[apiId];
// 返回: ["component:sample-review", "component:sample-list", ...]
```

### 2. 计算组件变更的影响
```javascript
const componentId = "component:sample-review";
const impact = graph.enrichment.impactAnalysis[componentId];
console.log(`直接影响: ${impact.directImpact.length} 个节点`);
console.log(`传递影响: ${impact.transitiveImpact.length} 个节点`);
console.log(`变更风险评分: ${impact.riskScore}`);
```

### 3. 获取业务流程的代码实现
```javascript
const flowId = "flow:sample-review-process";
const flow = graph.flows.find(f => f.id === flowId);
console.log(`业务流程涉及 ${flow.codeNodes.length} 个代码节点`);

// 获取流程中使用的所有组件
const components = flow.codeNodes.filter(id => id.startsWith("component:"));
```

## 使用建议

1. **增量更新**：使用 `enrichment.reverseIndex` 和 `impactAnalysis` 进行高效的增量分析
2. **代码审查**：利用 `impactAnalysis.riskScore` 识别高风险变更
3. **架构优化**：使用 `centrality` 指标识别瓶颈和关键路径
4. **知识检索**：结合 `flows` 和 `ragChunks` 支持自然语言查询

此 JSON 结构为代码知识图谱提供了完整的数据表示，支持从代码级到业务级的全方位分析。