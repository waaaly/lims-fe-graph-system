#!/usr/bin/env node

/**
 * 增量更新脚本
 * 用法: node scripts/incremental-update.js [--since=<git-ref>]
 */

const fs = require('fs-extra');
const path = require('path');
const { program } = require('commander');
// 导入 chalk
const chalk = require('chalk');
const { ProjectPathResolver } = require('../dist/utils/git-repo-manager');

// 解析命令行参数
program
  .option('--since <ref>', 'Git 对比基准，如 HEAD~1、main、origin/main', 'HEAD~1')
  .option('--config <path>', '配置文件路径', './config/project-config.json')
  .parse(process.argv);

const options = program.opts();

async function runIncrementalUpdate() {
  console.log(chalk.blue.bold('🔄 启动增量更新'));
  console.log(chalk.gray(`对比基准: ${options.since}`));
  console.log(chalk.gray(`配置文件: ${options.config}`));

  try {
    // 1. 读取配置并解析项目路径
    const config = await readConfig(options.config);
    const { path: projectPath, type: projectType, metadata } =
      await ProjectPathResolver.resolve(config.project);
    const outputPath = config.output.path;

    console.log(chalk.gray(`项目路径: ${projectPath}`));
    console.log(chalk.gray(`项目类型: ${projectType}`));
    console.log(chalk.gray(`输出路径: ${outputPath}`));

    // 2. 检查现有图谱
    const existingGraph = await checkExistingGraph(outputPath);
    if (!existingGraph) {
      console.log(chalk.yellow('⚠️  未找到现有图谱，将执行完整分析'));
      return await runFullAnalysis(config);
    }

    // 3. 分析 Git 变更
    const changedFiles = await analyzeGitChanges(projectPath, options.since, config);
    if (changedFiles.length === 0) {
      console.log(chalk.green('✅ 没有检测到代码变更'));
      return;
    }

    // 4. 分析影响范围
    const impactAnalysis = await analyzeImpact(changedFiles, existingGraph, projectPath);

    // 5. 重新分析变更部分
    const updatedGraph = await reanalyzeChangedParts(
      changedFiles,
      impactAnalysis,
      existingGraph,
      projectPath,
      config
    );

    // 6. 合并更新
    const mergedGraph = await mergeGraphUpdates(existingGraph, updatedGraph);

    // 7. 重新计算图增强分析
    const enrichedGraph = await recalculateEnrichment(mergedGraph);

    // 8. 更新输出
    await updateOutputs(enrichedGraph, outputPath);

    // 9. 生成报告
    await generateReport(changedFiles, impactAnalysis, outputPath);

    console.log(chalk.green.bold(`\n✅ 增量更新完成！`));
    console.log(chalk.gray(`变更文件: ${changedFiles.length} 个`));
    console.log(chalk.gray(`影响节点: ${impactAnalysis.totalImpacted} 个`));

  } catch (error) {
    console.error(chalk.red.bold('❌ 增量更新失败:'));
    console.error(chalk.red(error instanceof Error ? error.message : String(error)));
    process.exit(1);
  }
}

/**
 * 读取配置文件
 */
async function readConfig(configPath) {
  try {
    const config = await fs.readJSON(configPath);
    return config;
  } catch (error) {
    console.error(chalk.red(`读取配置文件失败: ${configPath}`));
    throw error;
  }
}

/**
 * 检查现有图谱
 */
async function checkExistingGraph(outputPath) {
  const graphPath = path.join(outputPath, 'dependency-graph', 'graph.json');

  try {
    if (await fs.pathExists(graphPath)) {
      console.log(chalk.gray(`找到现有图谱: ${graphPath}`));
      const graph = await fs.readJSON(graphPath);
      console.log(chalk.gray(`现有图谱: ${graph.nodes?.length || 0} 节点, ${graph.edges?.length || 0} 边`));
      return graph;
    } else {
      console.log(chalk.yellow(`未找到现有图谱: ${graphPath}`));
      return null;
    }
  } catch (error) {
    console.error(chalk.red(`读取现有图谱失败: ${graphPath}`));
    return null;
  }
}

/**
 * 执行完整分析
 */
async function runFullAnalysis(config) {
  console.log(chalk.blue('执行完整分析...'));

  // 使用新的配置结构调用 CodeGraphSystem
  const { CodeGraphSystem } = require('../dist/index');
  const system = new CodeGraphSystem(config);
  await system.run();
}

/**
 * 分析 Git 变更
 */
async function analyzeGitChanges(projectPath, since, config) {
  console.log(chalk.blue('分析 Git 变更...'));

  // 这里应该调用 GitDiff 工具
  // 简化实现：使用 git 命令获取变更文件
  const { execSync } = require('child_process');
  const originalCwd = process.cwd();
  process.chdir(projectPath);

  try {
    const output = execSync(`git diff --name-only ${since} HEAD`, { encoding: 'utf-8' });
    const files = output.split('\n')
      .filter(line => line.trim())
      .map(file => path.resolve(projectPath, file))
      .filter(file => {
        // 根据配置过滤文件
        const relativePath = path.relative(projectPath, file);
        return shouldIncludeFile(relativePath, config.analysis);
      });

    console.log(chalk.gray(`检测到 ${files.length} 个变更文件`));
    return files;

  } catch (error) {
    console.error(chalk.red('Git 变更分析失败:'), error);
    return [];
  } finally {
    process.chdir(originalCwd);
  }
}

/**
 * 检查是否应包含文件
 */
function shouldIncludeFile(relativePath, analysisConfig) {
  // 检查排除模式
  if (analysisConfig.exclude) {
    for (const pattern of analysisConfig.exclude) {
      if (matchesPattern(relativePath, pattern)) {
        return false;
      }
    }
  }

  // 检查包含模式
  if (analysisConfig.patterns) {
    for (const pattern of analysisConfig.patterns) {
      if (matchesPattern(relativePath, pattern)) {
        return true;
      }
    }
    return false;
  }

  return true;
}

/**
 * 模式匹配
 */
function matchesPattern(filePath, pattern) {
  try {
    const regexPattern = pattern
      .replace(/\*\*/g, '.*')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '[^/]');

    const regex = new RegExp(`^${regexPattern}$`, 'i');
    return regex.test(filePath);
  } catch (error) {
    console.warn(chalk.yellow(`模式匹配错误: ${pattern}`), error);
    return false;
  }
}

/**
 * 分析影响范围
 */
async function analyzeImpact(changedFiles, existingGraph, projectPath) {
  console.log(chalk.blue('分析变更影响...'));

  const impactedNodes = new Set();
  const impactedComponents = new Set();
  const impactedApis = new Set();
  const impactedStores = new Set();

  // 简化实现：查找变更文件对应的节点
  changedFiles.forEach(filePath => {
    const relativePath = path.relative(projectPath, filePath);

    // 尝试查找对应的节点
    const node = existingGraph.nodes?.find(n => n.filePath === relativePath);
    if (node) {
      impactedNodes.add(node.id);

      // 分类
      if (node.type === 'component') {
        impactedComponents.add(node.id);
      } else if (node.type === 'api') {
        impactedApis.add(node.id);
      } else if (node.type === 'store') {
        impactedStores.add(node.id);
      }
    }
  });

  // 查找传递影响（简化）
  const transitiveImpact = new Set();
  impactedNodes.forEach(nodeId => {
    const dependents = existingGraph.enrichment?.reverseIndex?.[nodeId] || [];
    dependents.forEach(depId => transitiveImpact.add(depId));
  });

  // 合并所有影响
  const allImpacted = new Set([...impactedNodes, ...transitiveImpact]);

  console.log(chalk.gray(`直接影响节点: ${impactedNodes.size} 个`));
  console.log(chalk.gray(`传递影响节点: ${transitiveImpact.size} 个`));
  console.log(chalk.gray(`总影响节点: ${allImpacted.size} 个`));

  return {
    directlyImpacted: Array.from(impactedNodes),
    transitivelyImpacted: Array.from(transitiveImpact),
    totalImpacted: allImpacted.size,
    impactedComponents: Array.from(impactedComponents),
    impactedApis: Array.from(impactedApis),
    impactedStores: Array.from(impactedStores)
  };
}

/**
 * 重新分析变更部分
 */
async function reanalyzeChangedParts(
  changedFiles,
  impactAnalysis,
  existingGraph,
  projectPath,
  config
) {
  console.log(chalk.blue('重新分析变更部分...'));

  // 简化实现：这里应该调用分析器重新分析变更文件
  // 实际实现需要：
  // 1. 重新扫描变更文件
  // 2. 提取依赖关系
  // 3. 更新节点信息

  // 临时返回空结果
  return {
    nodes: [],
    edges: [],
    metadata: {
      incrementalUpdate: true,
      changedFiles: changedFiles.length,
      timestamp: new Date().toISOString()
    }
  };
}

/**
 * 合并图谱更新
 */
async function mergeGraphUpdates(existingGraph, updatedGraph) {
  console.log(chalk.blue('合并图谱更新...'));

  // 简化实现：直接返回现有图谱
  // 实际实现需要：
  // 1. 移除已删除的节点和边
  // 2. 更新修改的节点
  // 3. 添加新的节点和边
  // 4. 更新元数据

  const mergedGraph = {
    ...existingGraph,
    metadata: {
      ...existingGraph.metadata,
      updatedAt: new Date().toISOString(),
      incrementalUpdate: true,
      previousVersion: existingGraph.metadata.version
    }
  };

  return mergedGraph;
}

/**
 * 重新计算图增强分析
 */
async function recalculateEnrichment(graph) {
  console.log(chalk.blue('重新计算图增强分析...'));

  // 简化实现：这里应该调用 GraphEnricher
  // 实际实现需要重新计算：
  // 1. 反向索引
  // 2. 影响分析
  // 3. 依赖闭包
  // 4. 中心性指标

  return graph;
}

/**
 * 更新输出
 */
async function updateOutputs(graph, outputPath) {
  console.log(chalk.blue('更新输出文件...'));

  // 保存更新后的图谱
  const graphPath = path.join(outputPath, 'dependency-graph', 'graph.json');
  await fs.ensureDir(path.dirname(graphPath));
  await fs.writeJSON(graphPath, graph, { spaces: 2 });

  // 更新索引文件
  await updateIndexes(graph, outputPath);

  console.log(chalk.gray(`图谱已保存: ${graphPath}`));
}

/**
 * 更新索引文件
 */
async function updateIndexes(graph, outputPath) {
  const indexesPath = path.join(outputPath, 'indexes');
  await fs.ensureDir(indexesPath);

  // 按类型保存索引
  const typeIndex = {};
  graph.nodes.forEach(node => {
    const type = node.type;
    if (!typeIndex[type]) {
      typeIndex[type] = [];
    }
    typeIndex[type].push(node);
  });

  for (const [type, nodes] of Object.entries(typeIndex)) {
    const filePath = path.join(indexesPath, `${type}.json`);
    await fs.writeJSON(filePath, nodes, { spaces: 2 });
  }
}

/**
 * 生成报告
 */
async function generateReport(changedFiles, impactAnalysis, outputPath) {
  console.log(chalk.blue('生成增量更新报告...'));

  const report = `
增量更新报告
================

生成时间: ${new Date().toLocaleString()}

文件变更统计:
- 变更文件总数: ${changedFiles.length}
- 直接影响节点: ${impactAnalysis.directlyImpacted.length}
- 传递影响节点: ${impactAnalysis.transitivelyImpacted.length}
- 总影响节点: ${impactAnalysis.totalImpacted}

影响分类:
- 影响组件: ${impactAnalysis.impactedComponents.length}
- 影响 API: ${impactAnalysis.impactedApis.length}
- 影响 Store: ${impactAnalysis.impactedStores.length}

变更文件列表:
${changedFiles.slice(0, 20).map(file => `  - ${file}`).join('\n')}
${changedFiles.length > 20 ? `  ... 还有 ${changedFiles.length - 20} 个文件` : ''}

直接影响节点:
${impactAnalysis.directlyImpacted.slice(0, 10).map(nodeId => `  - ${nodeId}`).join('\n')}
${impactAnalysis.directlyImpacted.length > 10 ? `  ... 还有 ${impactAnalysis.directlyImpacted.length - 10} 个节点` : ''}
`;

  const reportPath = path.join(outputPath, 'incremental-update-report.txt');
  await fs.writeFile(reportPath, report, 'utf-8');

  console.log(chalk.gray(`报告已保存: ${reportPath}`));
}

// 运行增量更新
runIncrementalUpdate();