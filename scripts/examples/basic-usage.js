#!/usr/bin/env node

/**
 * 代码图谱系统基础使用示例
 * 演示如何使用 CodeGraphSystem 进行代码分析
 */

const path = require('path');
const { CodeGraphSystem } = require('../../dist/index');
const config = require('../../config/project-config.json');

async function demonstrateBasicUsage() {
  console.log('========================================');
  console.log('    LIMS 代码图谱系统 - 基础使用示例');
  console.log('========================================\n');

  try {
    // 1. 创建代码图谱系统实例（使用新配置结构）
    console.log('1. 初始化代码图谱系统...');

    // 创建完整的配置对象，修改输出路径
    const exampleConfig = {
      ...config,
      output: {
        ...config.output,
        path: path.join(config.output.path, 'example-run')
      }
    };

    const system = new CodeGraphSystem(exampleConfig);

    console.log(`   项目名称: ${config.project.name}`);
    console.log(`   项目类型: ${config.project.type}`);
    console.log(`   输出路径: ${exampleConfig.output.path}`);
    console.log(`   分析模式: ${config.analysis.patterns.length} 个文件模式`);

    // 2. 运行完整分析流程
    console.log('\n2. 运行完整分析流程...');
    await system.run();

    // 3. 演示查询功能
    console.log('\n3. 演示查询功能...');
    await demonstrateQueryFeatures(system, exampleConfig);

    // 4. 演示增量更新
    console.log('\n4. 演示增量更新...');
    await demonstrateIncrementalUpdate();

    console.log('\n✅ 示例演示完成！');
    console.log('查看输出目录获取分析结果:');
    console.log(`   ${exampleConfig.output.path}`);

  } catch (error) {
    console.error('\n❌ 示例演示失败:');
    console.error(error);
    process.exit(1);
  }
}

async function demonstrateQueryFeatures(system, config) {
  // 注意：实际实现中，CodeGraphSystem 需要提供查询接口
  // 这里演示如何加载和分析图谱数据

  const graphPath = path.join(config.output.path, 'dependency-graph', 'graph.json');
  const fs = require('fs-extra');

  if (await fs.pathExists(graphPath)) {
    const graph = await fs.readJSON(graphPath);

    console.log('   图谱统计信息:');
    console.log(`     - 总节点数: ${graph.nodes?.length || 0}`);
    console.log(`     - 总边数: ${graph.edges?.length || 0}`);
    console.log(`     - 业务流程数: ${graph.flows?.length || 0}`);

    // 演示查找最关键的组件
    if (graph.enrichment?.centrality) {
      const topComponents = Object.entries(graph.enrichment.centrality)
        .filter(([nodeId]) => nodeId.startsWith('component:'))
        .sort(([, a], [, b]) => b.pagerank - a.pagerank)
        .slice(0, 3);

      console.log('   关键组件分析 (基于 PageRank):');
      topComponents.forEach(([nodeId, centrality], index) => {
        const componentName = nodeId.split(':')[1];
        console.log(`     ${index + 1}. ${componentName} (PageRank: ${centrality.pagerank.toFixed(3)})`);
      });
    }

    // 演示影响分析
    if (graph.enrichment?.impactAnalysis) {
      const highRiskNodes = Object.entries(graph.enrichment.impactAnalysis)
        .filter(([, analysis]) => analysis.riskScore > 0.7)
        .slice(0, 3);

      if (highRiskNodes.length > 0) {
        console.log('   高风险变更节点:');
        highRiskNodes.forEach(([nodeId, analysis], index) => {
          const nodeName = nodeId.split(':').slice(1).join(':');
          console.log(`     ${index + 1}. ${nodeName}`);
          console.log(`        风险评分: ${analysis.riskScore.toFixed(2)}`);
          console.log(`        直接影响: ${analysis.directImpact.length} 个节点`);
          console.log(`        传递影响: ${analysis.transitiveImpact.length} 个节点`);
        });
      }
    }
  } else {
    console.log('   图谱文件尚未生成，请先运行完整分析');
  }
}

async function demonstrateIncrementalUpdate() {
  // 演示增量更新脚本的使用
  const { execSync } = require('child_process');

  try {
    console.log('   运行增量更新脚本...');

    // 使用 Node 直接调用增量更新脚本
    const incrementalUpdatePath = path.join(__dirname, '..', 'incremental-update.js');
    const command = `node ${incrementalUpdatePath} --since=HEAD~1`;

    console.log(`   执行命令: ${command}`);

    // 在实际项目中，这里会执行增量更新
    // 为了示例，我们只显示说明
    console.log('   [注] 增量更新脚本将:');
    console.log('     1. 分析 Git 变更 (对比基准: HEAD~1)');
    console.log('     2. 重新分析变更文件');
    console.log('     3. 更新现有图谱');
    console.log('     4. 重新计算影响分析');
    console.log('     5. 生成更新报告');

  } catch (error) {
    console.warn('   增量更新演示失败:', error.message);
  }
}

async function demonstrateCustomAnalysis() {
  console.log('\n5. 演示自定义分析...');

  // 创建自定义配置
  const customConfig = {
    analysis: {
      patterns: ['src/**/*.vue', 'src/**/*.ts'],
      exclude: ['node_modules/**', 'dist/**', '*.test.*'],
      maxFileSize: 1024 * 1024, // 1MB
      parseVueSFC: true,
      extractComments: true,
      followImports: true
    },
    business: {
      autoDetectDomains: true,
      domainMapping: {
        '样本管理': ['sample*', 'specimen*', '样本*'],
        '检验管理': ['detection*', 'gauging*', '检验*']
      },
      directoryMapping: {
        'src/views/sample/': ['样本管理'],
        'src/views/detection/': ['检验管理']
      }
    },
    graph: {
      includeNodeTypes: ['component', 'api', 'store', 'route'],
      enrichment: {
        generateReverseIndex: true,
        calculateImpactAnalysis: true,
        generateDependencyClosures: true,
        riskScoreThreshold: 0.5
      }
    },
    rag: {
      chunkTypes: ['component', 'api', 'store', 'flow'],
      chunkSize: {
        component: 1500,
        api: 1200,
        store: 1000,
        flow: 2000
      },
      embedding: {
        dimension: 768,
        injectGraphContext: true,
        includeRelations: true
      }
    }
  };

  console.log('   自定义配置示例:');
  console.log('     - 只分析 Vue 和 TypeScript 文件');
  console.log('     - 启用业务域自动检测');
  console.log('     - 包含完整的图增强分析');
  console.log('     - 生成 RAG chunk 用于 AI 检索');
}

// 运行示例
if (require.main === module) {
  demonstrateBasicUsage().catch(console.error);
}

module.exports = {
  demonstrateBasicUsage,
  demonstrateQueryFeatures,
  demonstrateIncrementalUpdate,
  demonstrateCustomAnalysis
};