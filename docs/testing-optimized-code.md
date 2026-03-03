# 优化后代码测试指南

## 概述

本文档提供了测试优化后代码的步骤和方法，确保所有优化功能正常工作。

## 测试环境准备

### 1. 环境要求

- Node.js 14.x 或更高版本
- npm 或 yarn 包管理器
- 足够的内存（建议 8GB 或更多）
- 足够的磁盘空间（建议 10GB 或更多）

### 2. 项目设置

```bash
# 克隆或更新项目
cd /path/to/lims-fe-graph-system

# 安装依赖
npm install
# 或
yarn install
```

## 功能测试

### 1. 基本功能测试

#### 测试目标
验证优化后的代码能够正常运行并生成代码图谱和 RAG Chunks。

#### 测试步骤

1. **运行完整流程**
   ```bash
   npm start
   # 或
   node src/index.js
   ```

2. **检查输出**
   - 确认控制台输出显示"启动代码图谱系统"
   - 确认每个步骤都有详细的进度反馈
   - 确认最终显示"代码图谱生成完成"

3. **验证输出目录**
   ```bash
   # 检查输出目录结构
   ls -la outputs/
   
   # 应该包含以下目录
   # - dependency-graph/
   # - rag-chunks/
   # - indexes/
   # - summaries/
   # - business-domain/
   ```

### 2. 性能优化测试

#### 测试目标
验证性能优化功能正常工作，包括并行处理、批量 I/O 和缓存机制。

#### 测试步骤

1. **检查并行处理**
   - 在控制台输出中查找"并行生成"相关日志
   - 确认显示了批次处理信息，如"处理批次 1/5"
   - 确认有并发处理的日志

2. **检查批量 I/O**
   - 检查 `outputs/rag-chunks/` 目录
   - 确认存在 `batch-0.json`, `batch-1.json` 等文件
   - 确认 `metadata.json` 中的 `batched: true`

3. **检查性能统计**
   - 在控制台输出中查找"性能统计"部分
   - 确认显示了各个步骤的耗时
   - 确认显示了内存使用情况

4. **检查缓存机制**
   - 第二次运行同一项目
   - 确认第二次运行速度更快
   - 查找缓存相关的日志输出

### 3. 配置参数测试

#### 测试目标
验证配置参数能够正确影响优化行为。

#### 测试步骤

1. **修改批处理大小**
   ```json
   // 在 config/project-config.json 中修改
   "rag": {
     "performance": {
       "batchSize": 20  // 从默认值 50 改为 20
     }
   }
   ```
   - 运行系统并确认批次大小变化
   - 检查控制台输出中的批次数量变化

2. **修改并发数**
   ```json
   "rag": {
     "performance": {
       "maxConcurrency": 2  // 从默认值 4 改为 2
     }
   }
   ```
   - 运行系统并确认并发行为变化
   - 观察系统资源使用情况

3. **禁用优化功能**
   ```json
   "rag": {
     "performance": {
       "parallelProcessing": false,
       "useBatchedIO": false
     }
   }
   ```
   - 运行系统并确认使用传统方式
   - 对比性能差异

### 4. 大型项目测试

#### 测试目标
验证优化后的代码能够处理大型项目。

#### 测试步骤

1. **使用大型项目测试**
   - 修改配置指向一个较大的项目
   - 确认系统不会因内存不足而崩溃
   - 监控内存使用情况

2. **内存监控**
   ```bash
   # 在另一个终端监控内存使用
   watch -n 1 'ps aux | grep "node" | grep -v grep | awk "{print \$4}"'
   ```

3. **资源限制测试**
   - 逐步减少可用内存，找到最小内存需求
   - 测试在不同资源限制下的表现

## 性能基准测试

### 1. 基准测试方法

#### 测试目标
建立性能基准，对比优化前后的性能差异。

#### 测试步骤

1. **准备测试环境**
   ```bash
   # 清理输出目录
   rm -rf outputs/
   
   # 清理缓存
   rm -f .analysis-cache.json
   ```

2. **运行优化版本**
   ```bash
   time npm start > optimized-output.log 2>&1
   ```

3. **记录结果**
   - 记录总耗时
   - 记录内存峰值
   - 记录 CPU 使用情况

### 2. 性能指标

#### 关键指标

1. **总耗时**
   - 从"启动代码图谱系统"到"代码图谱生成完成"的总时间
   - 各个步骤的耗时

2. **内存使用**
   - 峰值内存使用量
   - 平均内存使用量
   - 是否有内存泄漏

3. **I/O 性能**
   - 文件写入次数
   - 批量 I/O 效果
   - 磁盘空间使用

## 问题排查

### 1. 常见问题

#### 问题：内存不足
**症状**：系统崩溃或显示"JavaScript heap out of memory"

**解决方案**：
1. 减少批处理大小
   ```json
   "rag": {
     "performance": {
       "batchSize": 20
     }
   }
   ```

2. 减少并发数
   ```json
   "rag": {
     "performance": {
       "maxConcurrency": 2
     }
   }
   ```

3. 增加 Node.js 内存限制
   ```bash
   node --max-old-space-size=4096 src/index.js
   ```

#### 问题：性能没有提升
**症状**：优化后运行速度与之前相同或更慢

**解决方案**：
1. 检查配置是否正确加载了性能参数
2. 确认项目规模是否足够大，能体现优化效果
3. 检查是否有其他性能瓶颈（如磁盘 I/O）

#### 问题：输出不正确
**症状**：生成的 RAG Chunks 内容不完整或格式错误

**解决方案**：
1. 检查控制台错误日志
2. 验证输入数据格式是否正确
3. 尝试禁用优化功能，对比输出

### 2. 调试技巧

#### 启用详细日志
```json
{
  "rag": {
    "performance": {
      "enableCaching": false,  // 禁用缓存以便测试
      "parallelProcessing": true,
      "batchSize": 10,  // 使用较小的批次便于调试
      "maxConcurrency": 1  // 使用单线程便于调试
    }
  }
}
```

#### 分步测试
1. 只运行代码扫描步骤
2. 逐步添加其他步骤，定位问题所在
3. 使用小型数据集测试

## 自动化测试

### 1. 测试脚本

创建自动化测试脚本 `test-optimization.js`：

```javascript
const { execSync } = require('child_process');
const fs = require('fs');

function runTest(testName, configModifier = {}) {
  console.log(`\n=== 运行测试: ${testName} ===`);
  
  // 修改配置
  const config = JSON.parse(fs.readFileSync('config/project-config.json', 'utf8'));
  const modifiedConfig = { ...config, ...configModifier };
  fs.writeFileSync('config/project-config.json', JSON.stringify(modifiedConfig, null, 2));
  
  // 清理输出
  execSync('rm -rf outputs/', { stdio: 'inherit' });
  
  // 运行测试
  const start = Date.now();
  execSync('npm start', { stdio: 'inherit' });
  const duration = Date.now() - start;
  
  console.log(`测试 ${testName} 完成，耗时: ${duration}ms`);
  return duration;
}

// 运行测试套件
const results = {
  '默认配置': runTest('默认配置'),
  '禁用并行处理': runTest('禁用并行处理', {
    rag: { performance: { parallelProcessing: false } }
  }),
  '小批次处理': runTest('小批次处理', {
    rag: { performance: { batchSize: 10 } }
  }),
  '单线程处理': runTest('单线程处理', {
    rag: { performance: { maxConcurrency: 1 } }
  })
};

// 输出结果
console.log('\n=== 测试结果 ===');
Object.entries(results).forEach(([name, duration]) => {
  console.log(`${name}: ${duration}ms`);
});
```

### 2. 持续集成

在 CI/CD 管道中添加性能测试：

```yaml
# .github/workflows/performance-test.yml
name: Performance Test

on: [push, pull_request]

jobs:
  performance-test:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v2
    
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '16'
        
    - name: Install dependencies
      run: npm install
      
    - name: Run performance test
      run: node test-optimization.js
      
    - name: Report results
      run: |
        # 上传性能测试结果
        echo "Performance test completed"
```

## 总结

通过以上测试步骤，可以全面验证优化后代码的功能和性能。建议在部署到生产环境前，至少运行一次完整的测试套件，确保所有优化功能正常工作。

如果遇到问题，请参考问题排查部分，或查看详细的错误日志进行调试。