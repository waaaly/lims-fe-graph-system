import * as fs from 'fs-extra';
import * as path from 'path';
import chalk from 'chalk';
import ora from 'ora';

import { CodeScanner } from './analyzers/code-scanner';
import { BusinessIdentifier } from './analyzers/business-identifier';
import { DependencyExtractor } from './analyzers/dependency-extractor';
import { GraphBuilder } from './graph-builders/dependency-graph';
import { GraphEnricher } from './graph-builders/graph-enricher';
import { FlowModeler } from './flow-modelers/flow-aggregator';
import { ChunkGenerator, OptimizedChunkGeneratorConfig } from './chunk-generators/component-chunker';
import { OptimizedRAGSaver } from './utils/optimized-rag-saver';
import { ProjectPathResolver } from './utils/git-repo-manager';

import {
  AnalysisConfig,
  BusinessDomainConfig,
  GraphConfig,
  RAGConfig,
  ProjectConfig,
  ProjectSourceType
} from './types';

/**
 * 代码图谱系统主类
 */
export class CodeGraphSystem {
  private projectPath: string | null = null;
  private outputPath: string;
  private projectType: ProjectSourceType | null = null;
  private projectMetadata: Record<string, any> | null = null;
  private config: {
    project: any;
    analysis: AnalysisConfig;
    business: BusinessDomainConfig;
    graph: GraphConfig;
    rag: RAGConfig & {
      performance?: {
        enableCaching?: boolean;
        batchSize?: number;
        parallelProcessing?: boolean;
        maxConcurrency?: number;
        useBatchedIO?: boolean;
        similarityThreshold?: number;
        maxSimilarChunks?: number;
      };
    };
    output: any;
  };

  constructor(fullConfig: any) {
    // 存储完整配置，在 run() 方法中解析项目路径
    this.config = {
      project: fullConfig.project,
      analysis: fullConfig.analysis || {},
      business: fullConfig.business || {},
      graph: fullConfig.graph || {},
      rag: fullConfig.rag || {},
      output: fullConfig.output || { path: './outputs' }
    };

    this.outputPath = this.config.output.path;
  }

  /**
   * 运行完整的代码图谱生成流程
   */
  async run(): Promise<void> {
    const startTime = Date.now();

    // 解析项目路径（支持本地或 Git 仓库）
    const { path: resolvedPath, type, metadata } = await ProjectPathResolver.resolve(this.config.project);
    this.projectPath = resolvedPath;
    this.projectType = type;
    this.projectMetadata = metadata;

    console.log(chalk.blue.bold('🚀 启动代码图谱系统'));
    console.log(chalk.gray(`项目类型: ${type}`));
    console.log(chalk.gray(`项目路径: ${this.projectPath}`));
    console.log(chalk.gray(`输出路径: ${this.outputPath}`));

    // 输出 Git 仓库信息（如果是 Git 仓库）
    if (type === ProjectSourceType.GIT && metadata) {
      console.log(chalk.gray(`仓库 URL: ${metadata.url}`));
      console.log(chalk.gray(`分支: ${metadata.branch}`));
      console.log(chalk.gray(`提交: ${metadata.commit}`));
      if (metadata.tag) {
        console.log(chalk.gray(`标签: ${metadata.tag}`));
      }
    }

    try {
      // 步骤1: 扫描代码
      const scanResult = await this.scanCode();

      // 步骤2: 识别业务域
      const businessDomains = await this.identifyBusinessDomains(scanResult);

      // 步骤3: 提取依赖关系
      const extractionResult = await this.extractDependencies(scanResult, businessDomains);

      // 步骤4: 构建依赖关系图
      const graph = await this.buildDependencyGraph(extractionResult);

      // 步骤5: 图增强分析
      const enrichedGraph = await this.enrichGraph(graph);

      // 步骤6: 业务流程建模
      const flowModeledGraph = await this.modelBusinessFlows(enrichedGraph);

      // 步骤7: 生成 RAG Chunk（优化版）
      await this.generateRAGChunks(flowModeledGraph);

      // 步骤8: 输出结果
      await this.outputResults(flowModeledGraph);

      const endTime = Date.now();
      const duration = ((endTime - startTime) / 1000).toFixed(2);

      console.log(chalk.green.bold(`\n✅ 代码图谱生成完成！`));
      console.log(chalk.gray(`总耗时: ${duration} 秒`));
      console.log(chalk.gray(`输出目录: ${this.outputPath}`));

    } catch (error) {
      console.error(chalk.red.bold('❌ 代码图谱生成失败:'));
      console.error(chalk.red(error instanceof Error ? error.message : String(error)));
      throw error;
    }
  }

  /**
   * 步骤1: 扫描代码
   */
  private async scanCode() {
    const spinner = ora('扫描代码文件...').start();

    try {
      // 准备分析配置，包含项目路径
      const analysisConfig = {
        ...this.config.analysis,
        projectPath: this.projectPath
      };

      console.log(chalk.gray(`扫描项目: ${this.projectPath}`));
      console.log(chalk.gray(`扫描模式: ${analysisConfig.patterns?.length || 0} 个模式`));

      const scanner = new CodeScanner(analysisConfig as any);
      const results = await scanner.scanProject();

      spinner.succeed(`扫描完成，共发现 ${results.length} 个文件`);
      return results;
    } catch (error) {
      spinner.fail('代码扫描失败');
      throw error;
    }
  }

  /**
   * 步骤2: 识别业务域
   */
  private async identifyBusinessDomains(scanResults: any) {
    const spinner = ora('识别业务域...').start();

    try {
      const identifier = new BusinessIdentifier(this.projectPath!, this.config.business);
      const businessDomains = await identifier.identifyBusinessDomains(scanResults);

      // 生成业务域报告
      const report = identifier.generateDomainReport(businessDomains);
      await this.saveBusinessDomainReport(report);

      spinner.succeed('业务域识别完成');
      return businessDomains;
    } catch (error) {
      spinner.fail('业务域识别失败');
      throw error;
    }
  }

  /**
   * 步骤3: 提取依赖关系
   */
  private async extractDependencies(scanResults: any, businessDomains: Map<string, any>) {
    const spinner = ora('提取依赖关系...').start();

    try {
      const extractor = new DependencyExtractor(this.projectPath!, scanResults, businessDomains);
      const result = await extractor.extract();

      spinner.succeed(`依赖提取完成: ${result.nodes.length} 个节点, ${result.edges.length} 条边`);
      return result;
    } catch (error) {
      spinner.fail('依赖提取失败');
      throw error;
    }
  }

  /**
   * 步骤4: 构建依赖关系图
   */
  private async buildDependencyGraph(extractionResult: any) {
    const spinner = ora('构建依赖关系图...').start();

    try {
      const builder = new GraphBuilder(this.config.graph);
      const graph = await builder.build(extractionResult);

      spinner.succeed('依赖关系图构建完成');
      return graph;
    } catch (error) {
      spinner.fail('依赖关系图构建失败');
      throw error;
    }
  }

  /**
   * 步骤5: 图增强分析
   */
  private async enrichGraph(graph: any) {
    const spinner = ora('图增强分析...').start();

    try {
      const enricher = new GraphEnricher(this.config.graph.enrichment);
      const enrichedGraph = await enricher.enrich(graph);

      spinner.succeed('图增强分析完成');
      return enrichedGraph;
    } catch (error) {
      spinner.fail('图增强分析失败');
      throw error;
    }
  }

  /**
   * 步骤6: 业务流程建模
   */
  private async modelBusinessFlows(graph: any) {
    const spinner = ora('业务流程建模...').start();

    try {
      const modeler = new FlowModeler();
      const flowModeledGraph = await modeler.model(graph);

      spinner.succeed('业务流程建模完成');
      return flowModeledGraph;
    } catch (error) {
      spinner.fail('业务流程建模失败');
      throw error;
    }
  }

  /**
   * 步骤7: 生成 RAG Chunk（优化版）
   */
  private async generateRAGChunks(graph: any) {
    const spinner = ora('生成 RAG Chunk...').start();
    
    try {
      const startTime = Date.now();
      console.log(`开始生成 RAG Chunk，图谱包含 ${graph.nodes.length} 个节点, ${graph.flows.length} 个流程`);
      
      // 使用优化后的 ChunkGenerator
      const generator = new ChunkGenerator(this.config.rag as OptimizedChunkGeneratorConfig);
      const chunks = await generator.generate(graph);
      
      const endTime = Date.now();
      console.log(`RAG Chunk 生成完成: ${chunks.length} 个 chunk (耗时: ${endTime - startTime}ms)`);
      
      // 使用优化后的保存器
      console.log('保存 RAG Chunks...');
      const saveStartTime = Date.now();
      
      const saver = new OptimizedRAGSaver(this.outputPath, {
        batchSize: this.config.rag.performance?.batchSize || 50,
        enableBatchedIO: this.config.rag.performance?.useBatchedIO !== false
      });
      
      await saver.saveRAGChunks(chunks);
      
      // 生成并保存索引
      const index = saver.generateChunkIndex(chunks);
      await saver.saveChunkIndex(index);
      
      const saveEndTime = Date.now();
      console.log(`RAG Chunks 保存完成 (耗时: ${saveEndTime - saveStartTime}ms)`);
      
      spinner.succeed(`RAG Chunk 生成完成: ${chunks.length} 个 chunk`);
      return chunks;
    } catch (error) {
      spinner.fail('RAG Chunk 生成失败');
      throw error;
    }
  }

  /**
   * 步骤8: 输出结果
   */
  private async outputResults(graph: any) {
    const spinner = ora('输出结果...').start();

    try {
      // 确保输出目录存在
      await fs.ensureDir(this.outputPath);

      // 保存完整的图谱
      const graphPath = path.join(this.outputPath, 'dependency-graph', 'graph.json');
      await fs.ensureDir(path.dirname(graphPath));
      await fs.writeJSON(graphPath, graph, { spaces: 2 });

      // 保存索引
      await this.saveIndexes(graph);

      // 保存摘要
      await this.saveSummaries(graph);

      spinner.succeed(`结果已保存到: ${this.outputPath}`);
    } catch (error) {
      spinner.fail('结果输出失败');
      throw error;
    }
  }

  /**
   * 保存业务域报告
   */
  private async saveBusinessDomainReport(report: string) {
    const reportPath = path.join(this.outputPath, 'business-domain', 'domain-report.txt');
    await fs.ensureDir(path.dirname(reportPath));
    await fs.writeFile(reportPath, report, 'utf-8');
  }

  /**
   * 保存索引
   */
  private async saveIndexes(graph: any) {
    const indexesPath = path.join(this.outputPath, 'indexes');
    await fs.ensureDir(indexesPath);

    // 按类型保存索引
    const typeIndex: Record<string, any[]> = {};
    for (const node of graph.nodes) {
      const type = node.type;
      if (!typeIndex[type]) {
        typeIndex[type] = [];
      }
      typeIndex[type].push(node);
    }

    for (const [type, nodes] of Object.entries(typeIndex)) {
      const filePath = path.join(indexesPath, `${type}.json`);
      await fs.writeJSON(filePath, nodes, { spaces: 2 });
    }
  }

  /**
   * 保存摘要
   */
  private async saveSummaries(graph: any) {
    const summariesPath = path.join(this.outputPath, 'summaries');
    await fs.ensureDir(summariesPath);

    // 组件摘要
    const componentSummaries = graph.nodes
      .filter((node: any) => node.type === 'component')
      .map((node: any) => ({
        file: node.filePath,
        business_domain: node.businessDomains,
        summary: this.generateComponentSummary(node),
        main_dependencies: node.dependencies.slice(0, 10),
        related_routes: this.findRelatedRoutes(node, graph),
        api_calls: this.findAPICalls(node, graph)
      }));

    const summaryPath = path.join(summariesPath, 'components.json');
    await fs.writeJSON(summaryPath, componentSummaries, { spaces: 2 });
  }

  /**
   * 生成组件摘要
   */
  private generateComponentSummary(node: any): string {
    const businessDomains = node.businessDomains.join('、');
    const dependencies = node.dependencies.length;

    return `${node.name} 组件，属于 ${businessDomains} 业务域。该组件依赖 ${dependencies} 个其他节点，包含 ${node.metadata?.hasTemplate ? '模板' : ''}${node.metadata?.hasScript ? '脚本' : ''}${node.metadata?.hasStyles ? '样式' : ''}等部分。`;
  }

  /**
   * 查找相关路由
   */
  private findRelatedRoutes(node: any, graph: any): string[] {
    // 简单实现：查找与组件相关的路由节点
    const routes: string[] = [];

    for (const edge of graph.edges) {
      if (edge.source === node.id && edge.target.startsWith('route:')) {
        routes.push(edge.target);
      }
    }

    return routes.slice(0, 5); // 最多返回5个
  }

  /**
   * 查找 API 调用
   */
  private findAPICalls(node: any, graph: any): string[] {
    const apiCalls: string[] = [];

    for (const edge of graph.edges) {
      if (edge.source === node.id && edge.target.startsWith('api:')) {
        apiCalls.push(edge.target);
      }
    }

    return apiCalls.slice(0, 10); // 最多返回10个
  }
}

/**
 * 主函数
 */
export async function main() {
  try {
    // 读取配置文件
    const configPath = path.join(process.cwd(), 'config', 'project-config.json');
    const config = await fs.readJSON(configPath);

    // 创建系统实例（使用新配置结构）
    const system = new CodeGraphSystem(config);

    // 运行系统
    await system.run();

  } catch (error) {
    console.error(chalk.red.bold('❌ 系统启动失败:'));
    console.error(chalk.red(error instanceof Error ? error.message : String(error)));
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main();
}