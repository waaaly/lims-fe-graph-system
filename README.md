# LIMS 代码图谱系统

为大型 Vue2 + Java LIMS 项目前端构建的代码知识图谱系统，支持：
- 组件/API/Store/路由的完整依赖图谱
- 反向索引与影响面分析
- 业务流程建模与 Flow Embedding
- Graph-to-Embedding 注入
- RAG 就绪的结构化知识 chunk

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                   代码图谱系统架构                            │
├──────────────┬──────────────┬──────────────┬──────────────┤
│  分析引擎层    │  图谱构建层    │  流程建模层    │  输出层        │
│  ┌─────────┐ │  ┌─────────┐ │  ┌─────────┐ │  ┌─────────┐ │
│  │代码扫描器 │ │  │依赖关系图 │ │  │流程聚合器 │ │  │结构化索引│ │
│  ├─────────┤ │  ├─────────┤ │  ├─────────┤ │  ├─────────┤ │
│  │依赖提取器 │ │  │图增强层  │ │  │Flow     │ │  │Graph    │ │
│  ├─────────┤ │  ├─────────┤ │  │Embedding │ │  │JSON     │ │
│  │业务识别器 │ │  │反向索引  │ │  └─────────┘ │  ├─────────┤ │
│  └─────────┘ │  ├─────────┤ │               │  │RAG Chunk│ │
│              │  │影响分析  │ │               │  └─────────┘ │
│              │  └─────────┘ │               │              │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

详细架构请参阅 [docs/architecture.md](docs/architecture.md)。

## 快速开始

### 1. 安装依赖
```bash
npm install
```

### 2. 配置项目路径
编辑 `config/project-config.json`，设置目标项目路径：
```json
{
  "projectPath": "D:/rocky-work/v3-labscare",
  "outputPath": "./outputs",
  "analyzePatterns": ["**/*.vue", "**/*.ts", "**/*.js"],
  "excludePatterns": ["node_modules", "dist", "test"]
}
```

### 3. 运行完整分析
```bash
npm run analyze
```

### 4. 查看输出
分析结果将生成在 `outputs/` 目录：
- `outputs/indexes/` - 结构化索引
- `outputs/dependency-graph/` - 依赖图谱
- `outputs/summaries/` - 语义摘要
- `outputs/rag-chunks/` - RAG 就绪数据

## 核心功能

### 1. 代码扫描与依赖提取
- 解析 Vue SFC（单文件组件）
- 提取组件注册、API 调用、Store 引用
- 识别路由配置和权限指令

### 2. 图增强分析
- **反向索引**：API 被哪些组件使用，Store 变更影响哪些页面
- **影响面计算**：变更影响分析，风险评分
- **依赖闭包**：完整的依赖传递链

### 3. 业务流程建模
- 跨文件聚合生成业务流程图
- Flow Embedding 生成（512 维向量）
- 业务流相似度分析

### 4. Graph-to-Embedding 注入
- 节点级 Embedding（带图谱上下文）
- 边级 Embedding（关系类型编码）
- 子图级 Embedding（业务模块级）

### 5. RAG 就绪数据
- 组件级、API 级、业务流程级 chunk
- 带 Graph-Injected Embedding 的元数据
- 结构化的 chunk 关系网络

## 输出数据结构

### 1. Graph JSON 示例
```json
{
  "nodes": [
    {
      "id": "component:sample-review",
      "type": "component",
      "filePath": "src/views/sample/review.vue",
      "name": "SampleReview",
      "businessDomain": ["样本管理", "审核流程"],
      "dependencies": ["api:sample/approve", "store:sample-review"]
    }
  ],
  "edges": [
    {
      "source": "component:sample-review",
      "target": "api:sample/approve",
      "type": "calls",
      "weight": 1
    }
  ],
  "enrichment": {
    "reverseIndex": {
      "api:sample/approve": ["component:sample-review", "component:sample-audit"]
    },
    "impactAnalysis": {
      "store:sample-review": {
        "directImpact": ["component:sample-review"],
        "transitiveImpact": ["component:dashboard", "component:report"],
        "riskScore": 0.8
      }
    }
  }
}
```

### 2. RAG Chunk 示例
```json
{
  "id": "chunk:component:sample-review",
  "type": "component",
  "content": "样本审核组件，负责处理样本审核流程，包含审核表单、审核历史查看、审核状态管理等功能。业务域：样本管理。",
  "metadata": {
    "sourceNode": "component:sample-review",
    "businessDomain": ["样本管理", "审核流程"],
    "dependencies": ["api:sample/approve", "store:sample-review"],
    "keywords": ["样本", "审核", "表单", "状态管理"],
    "embedding": [0.12, -0.34, 0.56, ...]
  }
}
```

## 查询示例

系统支持通过对话式 AI 查询：

1. **组件依赖查询**
   - "样本审核流程在哪里实现？"
   - "报告生成逻辑依赖哪些 API？"

2. **影响分析查询**
   - "修改 sample-review Store 会影响哪些页面？"
   - "这个 bug 可能影响哪些业务功能？"

3. **业务流程查询**
   - "样本从接收到报告的完整流程是什么？"
   - "检验异常处理流程涉及哪些组件？"

## 增量更新

系统支持基于 Git diff 的增量更新：
```bash
npm run incremental -- --since=HEAD~1
```

增量更新将：
1. 识别变更文件
2. 重新分析变更部分
3. 更新相关图谱节点
4. 重新计算影响面

## 配置选项

详细配置请参阅 [config/project-config.json](config/project-config.json)：
- `projectPath`：目标项目路径
- `analyzePatterns`：分析文件模式
- `businessDomainMapping`：业务域映射规则
- `chunkSize`：RAG chunk 大小限制
- `embeddingDimension`：Embedding 维度

## 开发指南

### 项目结构
```
src/
├── analyzers/          # 代码分析器
├── graph-builders/     # 图谱构建器
├── flow-modelers/      # 流程建模器
├── chunk-generators/   # Chunk 生成器
└── utils/             # 工具函数
```

### 添加新的分析器
1. 在 `src/analyzers/` 创建新文件
2. 实现 `IAnalyzer` 接口
3. 在 `src/index.ts` 中注册

### 扩展业务域识别
编辑 `config/business-domains.json` 添加新的业务域规则。

## 详细示例

### 1. 核心脚本使用示例
查看 [docs/examples/核心脚本示例.md](docs/examples/核心脚本示例.md) 获取：
- 完整分析脚本用法
- 增量更新脚本用法
- 自定义分析管道示例
- CI/CD 集成示例

### 2. Graph JSON 结构示例
查看 [docs/examples/Graph-JSON-示例.md](docs/examples/Graph-JSON-示例.md) 获取：
- 完整的代码图谱 JSON 结构
- 节点、边、图增强层详细示例
- 业务流程建模示例
- 查询使用示例

### 3. RAG Chunk 示例
查看 [docs/examples/RAG-Chunk-示例.md](docs/examples/RAG-Chunk-示例.md) 获取：
- 组件级、API 级、Store 级、业务流程级 chunk
- Graph-Injected Embedding 示例
- Chunk 关系网络说明
- 质量控制指标

## 系统优势

1. **全面性**：从代码级到业务级的完整知识表示
2. **智能分析**：反向索引、影响分析、依赖闭包等增强能力
3. **业务流程建模**：跨文件识别和建模业务流程
4. **RAG 优化**：为 AI 检索优化的结构化 chunk
5. **增量更新**：基于 Git diff 的高效更新机制
6. **查询友好**：支持自然语言查询，如"样本审核流程在哪里实现？"

## 性能考虑

- **大型项目优化**：支持分批处理和并发分析
- **内存管理**：可配置的内存使用限制
- **缓存策略**：AST 解析结果缓存
- **增量分析**：仅重新分析变更部分

## 故障排除

### 常见问题
1. **内存不足**：调整 `batchSize` 和 `concurrentParsers` 配置
2. **解析错误**：检查文件编码和特殊语法支持
3. **Git diff 失败**：确保有足够的 Git 历史记录

### 日志调试
```bash
# 启用详细日志
DEBUG=code-graph:* npm run analyze

# 生成性能报告
npm run analyze -- --profile
```

## 路线图

### 计划功能
1. **实时监控**：代码变更实时图谱更新
2. **团队协作**：多人协作的代码知识共享
3. **AI 代码助手**：基于图谱的智能代码建议
4. **架构规范检查**：自动检测架构违规

## 许可证

MIT License