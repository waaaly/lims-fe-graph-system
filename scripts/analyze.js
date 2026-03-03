#!/usr/bin/env node

/**
 * 完整代码图谱分析脚本
 * 用法: node scripts/analyze.js
 */

const { main } = require('../dist/index.js');

async function run() {
  console.log('========================================');
  console.log('    LIMS 代码图谱系统 - 完整分析');
  console.log('========================================\n');

  try {
    await main();
    console.log('\n✅ 分析完成！');
  } catch (error) {
    console.error('\n❌ 分析失败:');
    console.error(error);
    process.exit(1);
  }
}

// 运行分析
run();