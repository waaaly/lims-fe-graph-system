# 代码图谱系统记忆文件

## 项目概述
- 项目：LIMS 代码图谱系统
- 目标：为大型 Vue2 + Java LIMS 项目前端构建代码知识图谱
- 位置：D:\rocky-work\lims-fe-graph-system
- 创建时间：2026-03-02

## 已完成的核心功能

### 1. 分析引擎层
- 代码扫描器 (CodeScanner)：AST 解析 Vue SFC 和 TypeScript
- 依赖提取器 (DependencyExtractor)：提取组件、API、Store 依赖关系
- 业务识别器 (BusinessIdentifier)：识别 LIMS 业务域

### 2. 图谱构建层
- 依赖关系图 (GraphBuilder)：构建代码依赖图
- 图增强层 (GraphEnricher)：反向索引、影响分析、依赖闭包
- 反向索引器：快速查找依赖关系

### 3. 流程建模层
- 流程聚合器 (FlowAggregator)：跨文件业务流程建模
- Flow Embedding 生成：业务流程向量化
- Graph-to-Embedding 注入：将图谱结构注入向量空间

### 4. 输出层
- 结构化索引：组件、API、Store、路由索引
- Graph JSON：带增强分析的完整图谱
- RAG Chunk：为 AI 检索优化的数据块
- 业务流程图：业务流程可视化

### 5. 工具链
- 完整分析脚本 (scripts/analyze.js)
- 增量更新脚本 (scripts/incremental-update.js)
- Git diff 工具 (src/utils/git-diff.ts)

### 6. Git 仓库支持
- Git 仓库管理器 (src/utils/git-repo-manager.ts): 支持克隆、更新、管理 Git 仓库
- 项目路径解析器 (ProjectPathResolver): 统一解析本地路径和 Git 仓库路径
- 支持配置：本地项目、Git 仓库两种源类型
- 增量更新支持：根据项目类型自动确定对比基准

## 文档和示例

### 已创建的文档
1. **架构文档** (docs/architecture.md)
   - 系统架构图 (Mermaid)
   - 目录结构说明
   - 各层详细设计

2. **核心脚本示例** (docs/examples/核心脚本示例.md)
   - 完整分析脚本用法
   - 增量更新脚本用法
   - 自定义分析管道示例
   - CI/CD 集成示例

3. **Graph JSON 示例** (docs/examples/Graph-JSON-示例.md)
   - 完整的代码图谱 JSON 结构
   - 节点、边、图增强层详细示例
   - 业务流程建模示例
   - 查询使用示例

4. **RAG Chunk 示例** (docs/examples/RAG-Chunk-示例.md)
   - 组件级、API 级、Store 级、业务流程级 chunk
   - Graph-Injected Embedding 示例
   - Chunk 关系网络说明
   - 质量控制指标

5. **基础使用示例** (scripts/examples/basic-usage.js)
   - 系统初始化示例
   - 完整分析流程演示
   - 查询功能演示
   - 增量更新演示

### 更新后的文档
1. **README.md** - 添加详细示例链接和系统优势说明
2. **architecture.md** - 添加示例和文档部分

## 关键配置

### 配置文件
1. `config/project-config.json` - 项目分析配置
2. `config/business-domains.json` - 业务域映射配置

### 核心配置项
- `project.type`：项目源类型（`local` 或 `git`）
- `project.local.path`：本地项目路径（type为local时）
- `project.git.url`：Git 仓库 URL（type为git时）
- `project.git.branch`：Git 分支（默认main）
- `project.git.clonePath`：克隆目录（默认./git-repos）
- `analysis.patterns`：分析文件模式
- `businessDomains`：业务域识别规则
- `graph.enrichment`：图增强配置
- `rag.chunkSize`：RAG chunk 大小配置

## 使用模式

### 1. 完整分析
```bash
npm run analyze
```

### 2. 增量更新
```bash
npm run incremental -- --since=HEAD~1
```

### 3. 自定义分析
```javascript
const system = new CodeGraphSystem(projectPath, outputPath, config);
await system.run();
```

### 4. 查询示例
- "样本审核流程在哪里实现？"
- "修改 sample-review Store 会影响哪些页面？"
- "报告生成逻辑依赖哪些 API？"

## 系统优势

1. **全面性**：从代码级到业务级的完整知识表示
2. **智能分析**：反向索引、影响分析、依赖闭包等增强能力
3. **业务流程建模**：跨文件识别和建模业务流程
4. **RAG 优化**：为 AI 检索优化的结构化 chunk
5. **增量更新**：基于 Git diff 的高效更新机制
6. **查询友好**：支持自然语言查询

## 注意事项

### 性能考虑
- 大型项目建议启用分批处理 (`batchSize`)
- 内存限制项目可调整 `concurrentParsers`
- 增量更新可显著减少分析时间

### 配置建议
- 根据项目特点调整业务域识别规则
- 根据检索需求优化 RAG chunk 大小
- 根据分析需求配置图增强选项

---

*最后更新：2026-03-03*