import * as path from 'path';
import * as fs from 'fs-extra';
import { execSync } from 'child_process';

/**
 * Git diff 结果
 */
export interface GitDiffResult {
  changedFiles: string[];      // 变更的文件路径（绝对路径）
  addedFiles: string[];        // 新增的文件
  modifiedFiles: string[];     // 修改的文件
  deletedFiles: string[];      // 删除的文件
  renamedFiles: Array<{        // 重命名的文件
    oldPath: string;
    newPath: string;
  }>;
  diffBase: string;            // 对比基准（如 HEAD~1）
  timestamp: string;           // 分析时间
}

/**
 * Git diff 配置
 */
export interface GitDiffConfig {
  projectPath: string;         // 项目路径
  diffBase: string;            // 对比基准，如 'HEAD~1', 'main', 'origin/main'
  includePatterns?: string[];  // 包含的文件模式
  excludePatterns?: string[];  // 排除的文件模式
}

/**
 * Git diff 工具
 */
export class GitDiff {
  private config: GitDiffConfig;

  constructor(config: GitDiffConfig) {
    this.config = config;
  }

  /**
   * 获取变更文件
   */
  async getChangedFiles(): Promise<GitDiffResult> {
    console.log(`分析 Git 变更 (对比基准: ${this.config.diffBase})...`);

    try {
      // 确保在项目目录中
      const originalCwd = process.cwd();
      process.chdir(this.config.projectPath);

      // 执行 git diff 命令
      const diffOutput = this.executeGitDiff();

      // 解析 diff 输出
      const result = this.parseGitDiffOutput(diffOutput);

      // 过滤文件
      this.filterFiles(result);

      // 恢复原始工作目录
      process.chdir(originalCwd);

      console.log(`Git 变更分析完成:`);
      console.log(`  - 新增: ${result.addedFiles.length} 个文件`);
      console.log(`  - 修改: ${result.modifiedFiles.length} 个文件`);
      console.log(`  - 删除: ${result.deletedFiles.length} 个文件`);
      console.log(`  - 重命名: ${result.renamedFiles.length} 个文件`);
      console.log(`  - 总计: ${result.changedFiles.length} 个文件`);

      return result;

    } catch (error) {
      console.error('Git 变更分析失败:', error);
      throw error;
    }
  }

  /**
   * 执行 git diff 命令
   */
  private executeGitDiff(): string {
    const commands = [
      `git diff --name-status ${this.config.diffBase} HEAD`,
      `git diff --name-status --no-renames ${this.config.diffBase} HEAD`,
      `git status --porcelain` // 获取未暂存的变更
    ];

    let output = '';

    commands.forEach(cmd => {
      try {
        const cmdOutput = execSync(cmd, { encoding: 'utf-8' });
        output += cmdOutput + '\n';
      } catch (error) {
        console.warn(`执行命令失败: ${cmd}`, error);
      }
    });

    return output;
  }

  /**
   * 解析 git diff 输出
   */
  private parseGitDiffOutput(output: string): GitDiffResult {
    const result: GitDiffResult = {
      changedFiles: [],
      addedFiles: [],
      modifiedFiles: [],
      deletedFiles: [],
      renamedFiles: [],
      diffBase: this.config.diffBase,
      timestamp: new Date().toISOString()
    };

    const lines = output.split('\n').filter(line => line.trim());

    lines.forEach(line => {
      // git diff --name-status 格式: <状态> <文件路径>
      // 状态: A=新增, M=修改, D=删除, R=重命名
      const match = line.match(/^([ADMR])\s+(.+)$/);
      if (match) {
        const [, status, filePath] = match;
        const absolutePath = path.resolve(this.config.projectPath, filePath);

        switch (status) {
          case 'A': // 新增
            result.addedFiles.push(absolutePath);
            result.changedFiles.push(absolutePath);
            break;

          case 'M': // 修改
            result.modifiedFiles.push(absolutePath);
            result.changedFiles.push(absolutePath);
            break;

          case 'D': // 删除
            result.deletedFiles.push(absolutePath);
            // 删除的文件不加入 changedFiles，因为文件已不存在
            break;

          case 'R': // 重命名
            // R 状态后面会跟着两个路径: 旧路径和新路径
            const renameMatch = line.match(/^R\s+(.+?)\s+(.+)$/);
            if (renameMatch) {
              const [, oldPath, newPath] = renameMatch;
              const oldAbsolutePath = path.resolve(this.config.projectPath, oldPath);
              const newAbsolutePath = path.resolve(this.config.projectPath, newPath);

              result.renamedFiles.push({
                oldPath: oldAbsolutePath,
                newPath: newAbsolutePath
              });

              // 重命名视为修改
              result.modifiedFiles.push(newAbsolutePath);
              result.changedFiles.push(newAbsolutePath);
            }
            break;
        }
      }

      // git status --porcelain 格式: <状态> <文件路径>
      // 状态: ??=未跟踪, M=已修改, A=已添加, D=已删除, R=已重命名
      const statusMatch = line.match(/^([?MADR])\s+(.+)$/);
      if (statusMatch) {
        const [, status, filePath] = statusMatch;
        const absolutePath = path.resolve(this.config.projectPath, filePath);

        // 处理未跟踪和未暂存的变更
        if (status === '?' || status === 'M' || status === 'A' || status === 'D') {
          if (!result.changedFiles.includes(absolutePath)) {
            result.changedFiles.push(absolutePath);

            if (status === 'A' || status === '?') {
              result.addedFiles.push(absolutePath);
            } else if (status === 'M') {
              result.modifiedFiles.push(absolutePath);
            } else if (status === 'D') {
              result.deletedFiles.push(absolutePath);
            }
          }
        }
      }
    });

    // 去重
    result.changedFiles = [...new Set(result.changedFiles)];
    result.addedFiles = [...new Set(result.addedFiles)];
    result.modifiedFiles = [...new Set(result.modifiedFiles)];
    result.deletedFiles = [...new Set(result.deletedFiles)];

    return result;
  }

  /**
   * 过滤文件
   */
  private filterFiles(result: GitDiffResult): void {
    if (this.config.includePatterns && this.config.includePatterns.length > 0) {
      result.changedFiles = result.changedFiles.filter(file =>
        this.matchesPatterns(file, this.config.includePatterns!)
      );
      result.addedFiles = result.addedFiles.filter(file =>
        this.matchesPatterns(file, this.config.includePatterns!)
      );
      result.modifiedFiles = result.modifiedFiles.filter(file =>
        this.matchesPatterns(file, this.config.includePatterns!)
      );
      result.deletedFiles = result.deletedFiles.filter(file =>
        this.matchesPatterns(file, this.config.includePatterns!)
      );
    }

    if (this.config.excludePatterns && this.config.excludePatterns.length > 0) {
      result.changedFiles = result.changedFiles.filter(file =>
        !this.matchesPatterns(file, this.config.excludePatterns!)
      );
      result.addedFiles = result.addedFiles.filter(file =>
        !this.matchesPatterns(file, this.config.excludePatterns!)
      );
      result.modifiedFiles = result.modifiedFiles.filter(file =>
        !this.matchesPatterns(file, this.config.excludePatterns!)
      );
      result.deletedFiles = result.deletedFiles.filter(file =>
        !this.matchesPatterns(file, this.config.excludePatterns!)
      );
    }
  }

  /**
   * 检查文件是否匹配模式
   */
  private matchesPatterns(filePath: string, patterns: string[]): boolean {
    const relativePath = path.relative(this.config.projectPath, filePath);

    return patterns.some(pattern => {
      try {
        // 简单的通配符匹配
        const regexPattern = pattern
          .replace(/\*\*/g, '.*')
          .replace(/\*/g, '[^/]*')
          .replace(/\?/g, '[^/]');

        const regex = new RegExp(`^${regexPattern}$`, 'i');
        return regex.test(relativePath);
      } catch (error) {
        console.warn(`模式匹配错误: ${pattern}`, error);
        return false;
      }
    });
  }

  /**
   * 获取文件依赖影响分析
   */
  async analyzeImpact(
    changedFiles: string[],
    dependencyGraph: any
  ): Promise<{
    directlyImpacted: string[];    // 直接影响的节点
    transitivelyImpacted: string[]; // 传递影响的节点
    impactedComponents: string[];   // 影响的组件
    impactedApis: string[];         // 影响的 API
    impactedStores: string[];       // 影响的 Store
  }> {
    const directlyImpacted = new Set<string>();
    const transitivelyImpacted = new Set<string>();

    // 查找变更文件对应的节点
    changedFiles.forEach(filePath => {
      const relativePath = path.relative(this.config.projectPath, filePath);
      const nodeId = this.findNodeIdByFilePath(relativePath, dependencyGraph);

      if (nodeId) {
        directlyImpacted.add(nodeId);

        // 查找传递影响
        const transitiveImpact = this.findTransitiveImpact(nodeId, dependencyGraph);
        transitiveImpact.forEach(nodeId => transitivelyImpacted.add(nodeId));
      }
    });

    // 分类影响
    const impactedComponents: string[] = [];
    const impactedApis: string[] = [];
    const impactedStores: string[] = [];

    const allImpacted = new Set([...directlyImpacted, ...transitivelyImpacted]);
    allImpacted.forEach(nodeId => {
      const node = dependencyGraph.nodes?.find((n: any) => n.id === nodeId);
      if (node) {
        if (node.type === 'component') {
          impactedComponents.push(nodeId);
        } else if (node.type === 'api') {
          impactedApis.push(nodeId);
        } else if (node.type === 'store') {
          impactedStores.push(nodeId);
        }
      }
    });

    return {
      directlyImpacted: Array.from(directlyImpacted),
      transitivelyImpacted: Array.from(transitivelyImpacted),
      impactedComponents,
      impactedApis,
      impactedStores
    };
  }

  /**
   * 根据文件路径查找节点ID
   */
  private findNodeIdByFilePath(filePath: string, dependencyGraph: any): string | null {
    // 尝试多种节点ID格式
    const possibleIds = [
      `component:${filePath}`,
      `api:${filePath}`,
      `store:${filePath}`,
      `util:${filePath}`,
      `route:${filePath}`,
      `mixin:${filePath}`,
      `directive:${filePath}`
    ];

    for (const nodeId of possibleIds) {
      const node = dependencyGraph.nodes?.find((n: any) => n.id === nodeId);
      if (node) {
        return nodeId;
      }
    }

    // 如果没有精确匹配，尝试部分匹配
    const node = dependencyGraph.nodes?.find((n: any) =>
      n.filePath && (n.filePath === filePath || n.filePath.includes(filePath))
    );

    return node ? node.id : null;
  }

  /**
   * 查找传递影响
   */
  private findTransitiveImpact(nodeId: string, dependencyGraph: any): Set<string> {
    const impacted = new Set<string>();
    const visited = new Set<string>();
    const queue = [nodeId];

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (visited.has(current)) {
        continue;
      }

      visited.add(current);

      // 查找依赖此节点的节点（反向索引）
      const dependents = dependencyGraph.enrichment?.reverseIndex?.[current] || [];

      dependents.forEach((depId: string) => {
        impacted.add(depId);
        if (!visited.has(depId)) {
          queue.push(depId);
        }
      });
    }

    // 移除起始节点
    impacted.delete(nodeId);

    return impacted;
  }

  /**
   * 生成变更报告
   */
  generateChangeReport(
    diffResult: GitDiffResult,
    impactAnalysis: any
  ): string {
    let report = '代码变更分析报告\n';
    report += '================\n\n';

    report += `对比基准: ${diffResult.diffBase}\n`;
    report += `分析时间: ${new Date(diffResult.timestamp).toLocaleString()}\n\n`;

    report += '文件变更:\n';
    report += '----------------------------------------\n';
    report += `新增文件: ${diffResult.addedFiles.length} 个\n`;
    diffResult.addedFiles.slice(0, 10).forEach(file => {
      const relativePath = path.relative(this.config.projectPath, file);
      report += `  + ${relativePath}\n`;
    });
    if (diffResult.addedFiles.length > 10) {
      report += `  ... 还有 ${diffResult.addedFiles.length - 10} 个新增文件\n`;
    }

    report += `\n修改文件: ${diffResult.modifiedFiles.length} 个\n`;
    diffResult.modifiedFiles.slice(0, 10).forEach(file => {
      const relativePath = path.relative(this.config.projectPath, file);
      report += `  * ${relativePath}\n`;
    });
    if (diffResult.modifiedFiles.length > 10) {
      report += `  ... 还有 ${diffResult.modifiedFiles.length - 10} 个修改文件\n`;
    }

    report += `\n删除文件: ${diffResult.deletedFiles.length} 个\n`;
    diffResult.deletedFiles.slice(0, 10).forEach(file => {
      const relativePath = path.relative(this.config.projectPath, file);
      report += `  - ${relativePath}\n`;
    });
    if (diffResult.deletedFiles.length > 10) {
      report += `  ... 还有 ${diffResult.deletedFiles.length - 10} 个删除文件\n`;
    }

    if (diffResult.renamedFiles.length > 0) {
      report += `\n重命名文件: ${diffResult.renamedFiles.length} 个\n`;
      diffResult.renamedFiles.slice(0, 5).forEach(({ oldPath, newPath }) => {
        const oldRelative = path.relative(this.config.projectPath, oldPath);
        const newRelative = path.relative(this.config.projectPath, newPath);
        report += `  ${oldRelative} -> ${newRelative}\n`;
      });
    }

    report += '\n影响分析:\n';
    report += '----------------------------------------\n';
    report += `直接影响节点: ${impactAnalysis.directlyImpacted.length} 个\n`;
    report += `传递影响节点: ${impactAnalysis.transitivelyImpacted.length} 个\n`;
    report += `影响组件: ${impactAnalysis.impactedComponents.length} 个\n`;
    report += `影响 API: ${impactAnalysis.impactedApis.length} 个\n`;
    report += `影响 Store: ${impactAnalysis.impactedStores.length} 个\n`;

    return report;
  }
}