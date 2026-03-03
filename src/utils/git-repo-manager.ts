//@ts-nocheck
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { execSync, spawn } from 'child_process';
import chalk from 'chalk';
import { v4 as uuidv4 } from 'uuid';

import { GitRepoConfig, ProjectSourceType } from '../types';

/**
 * Git 仓库管理器
 * 负责克隆、更新和管理 Git 仓库
 */
export class GitRepoManager {
  private config: GitRepoConfig;

  constructor(config: GitRepoConfig) {
    this.config = config;
  }

  /**
   * 获取项目路径（如果是 Git 仓库，则返回克隆路径）
   */
  async getProjectPath(): Promise<string> {
    if (!this.config.url) {
      throw new Error('Git 仓库 URL 未配置');
    }

    const repoName = this.extractRepoName(this.config.url);
    const cloneDir = path.resolve(this.config.clonePath, repoName);

    // 确保克隆目录存在
    await fs.ensureDir(this.config.clonePath);

    // 检查是否已经克隆
    const gitDir = path.join(cloneDir, '.git');
    const exists = await fs.pathExists(gitDir);

    if (exists) {
      console.log(chalk.gray(`使用现有仓库: ${cloneDir}`));

      // 如果需要清理，则先清理再克隆
      if (this.config.cleanClone) {
        console.log(chalk.yellow(`清理现有仓库并重新克隆...`));
        await fs.remove(cloneDir);
        return await this.cloneRepository(cloneDir);
      } else {
        // 更新仓库
        await this.updateRepository(cloneDir);
        return cloneDir;
      }
    } else {
      // 克隆新仓库
      return await this.cloneRepository(cloneDir);
    }
  }

  /**
   * 提取仓库名称
   */
  private extractRepoName(gitUrl: string): string {
    // 从 Git URL 中提取仓库名称
    // 支持格式：https://github.com/user/repo.git, git@github.com:user/repo.git
    const urlParts = gitUrl.split('/');
    const lastPart = urlParts[urlParts.length - 1];
    return lastPart.replace('.git', '').replace(/\s+/g, '-');
  }

  /**
   * 克隆仓库
   */
  private async cloneRepository(targetPath: string): Promise<string> {
    // 显示安全的 URL（不包含密码）
    const hasAuth = this.config.auth?.username && this.config.auth?.password;
    const displayUrl = hasAuth ? `${this.config.url} [使用认证]` : this.config.url;
    console.log(chalk.blue(`克隆仓库: ${displayUrl}`));
    console.log(chalk.gray(`目标路径: ${targetPath}`));
    console.log(chalk.gray(`分支: ${this.config.branch}`));

    try {
      // 处理认证信息
      let cloneUrl = this.config.url;
      if (this.config.auth) {
        const { username, password } = this.config.auth;
        if (username && password) {
          // 将认证信息添加到 URL 中
          try {
            const url = new URL(this.config.url);
            url.username = username;
            url.password = password;
            cloneUrl = url.toString();
            console.log(chalk.gray(`使用认证信息克隆仓库`));
          } catch (error) {
            console.warn(chalk.yellow(`URL 解析失败，使用原始 URL: ${error}`));
          }
        }
      }

      // 构建 Git 命令
      const commands: string[] = [
        'git',
        'clone',
        '--branch', this.config.branch,
        '--depth', String(this.config.depth)
      ];

      // 添加标签或提交哈希（如果指定）
      if (this.config.tag) {
        commands.push('--branch', this.config.tag);
      }

      // 添加 LFS 跳过选项
      if (this.config.skipLfs) {
        commands.push('--filter=blob:none');
      }

      commands.push(cloneUrl, targetPath);

      console.log(chalk.gray(`执行命令: ${commands.join(' ')}`));

      // 执行克隆
      execSync(commands.join(' '), {
        stdio: 'inherit',
        cwd: process.cwd()
      });

      console.log(chalk.green(`✅ 仓库克隆完成: ${targetPath}`));

      // 如果需要特定标签或提交，则切换
      if (this.config.tag && !this.config.tag.includes('tags/')) {
        await this.checkoutSpecificRef(targetPath);
      }

      return targetPath;

    } catch (error) {
      console.error(chalk.red(`❌ 仓库克隆失败: ${this.config.url}`));
      console.error(chalk.red(error instanceof Error ? error.message : String(error)));

      // 清理失败的克隆
      await fs.remove(targetPath).catch(() => {});

      throw new Error(`Git 克隆失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 更新现有仓库
   */
  private async updateRepository(repoPath: string): Promise<void> {
    console.log(chalk.blue(`更新仓库: ${repoPath}`));

    try {
      // 获取当前分支
      const currentBranch = execSync('git rev-parse --abbrev-ref HEAD', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      // 暂存未提交的更改
      const hasUncommitted = await this.hasUncommittedChanges(repoPath);
      if (hasUncommitted) {
        console.log(chalk.yellow(`仓库有未提交的更改，无法更新`));
        return;
      }

      // 拉取更新
      execSync('git pull', {
        cwd: repoPath,
        stdio: 'inherit'
      });

      console.log(chalk.green(`✅ 仓库更新完成`));

    } catch (error) {
      console.error(chalk.red(`❌ 仓库更新失败: ${repoPath}`));
      console.error(chalk.red(error instanceof Error ? error.message : String(error)));
      throw new Error(`Git 更新失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 检查特定引用（标签或提交）
   */
  private async checkoutSpecificRef(repoPath: string): Promise<void> {
    console.log(chalk.blue(`切换到引用: ${this.config.tag}`));

    try {
      execSync(`git checkout ${this.config.tag}`, {
        cwd: repoPath,
        stdio: 'inherit'
      });

      console.log(chalk.green(`✅ 切换到 ${this.config.tag}`));

    } catch (error) {
      console.error(chalk.red(`❌ 切换到引用失败: ${this.config.tag}`));
      throw new Error(`Git 切换引用失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 检查是否有未提交的更改
   */
  private async hasUncommittedChanges(repoPath: string): Promise<boolean> {
    try {
      const status = execSync('git status --porcelain', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      return status.length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * 获取仓库信息
   */
  async getRepoInfo(repoPath: string): Promise<{
    url: string;
    branch: string;
    commit: string;
    tag?: string;
    lastUpdated: string;
  }> {
    try {
      const url = execSync('git config --get remote.origin.url', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      const branch = execSync('git rev-parse --abbrev-ref HEAD', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      const commit = execSync('git rev-parse HEAD', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      const tag = await this.getCurrentTag(repoPath);

      const lastCommitDate = execSync('git log -1 --format=%cd', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      return {
        url,
        branch,
        commit: commit.substring(0, 8),
        tag,
        lastUpdated: lastCommitDate
      };

    } catch (error) {
      console.warn(chalk.yellow(`获取仓库信息失败: ${error}`));
      return {
        url: this.config.url,
        branch: this.config.branch,
        commit: 'unknown',
        tag: this.config.tag,
        lastUpdated: new Date().toISOString()
      };
    }
  }

  /**
   * 获取当前标签
   */
  private async getCurrentTag(repoPath: string): Promise<string | undefined> {
    try {
      const tag = execSync('git describe --tags --exact-match 2>/dev/null || echo ""', {
        cwd: repoPath,
        encoding: 'utf-8'
      }).trim();

      return tag || undefined;
    } catch (error) {
      return undefined;
    }
  }

  /**
   * 清理临时仓库
   */
  async cleanup(): Promise<void> {
    if (this.config.cleanClone && this.config.url) {
      const repoName = this.extractRepoName(this.config.url);
      const cloneDir = path.resolve(this.config.clonePath, repoName);

      try {
        if (await fs.pathExists(cloneDir)) {
          console.log(chalk.gray(`清理仓库目录: ${cloneDir}`));
          await fs.remove(cloneDir);
        }
      } catch (error) {
        console.warn(chalk.yellow(`清理仓库目录失败: ${error}`));
      }
    }
  }
}

/**
 * 项目路径解析器
 * 根据配置类型返回项目路径
 */
export class ProjectPathResolver {
  /**
   * 解析项目路径
   */
  static async resolve(projectConfig: any): Promise<{
    path: string;
    type: ProjectSourceType;
    metadata: Record<string, any>;
  }> {
    const { type, local, git } = projectConfig;

    if (type === ProjectSourceType.LOCAL) {
      if (!local?.path) {
        throw new Error('本地项目路径未配置');
      }

      // 验证本地路径是否存在
      const exists = await fs.pathExists(local.path);
      if (!exists) {
        throw new Error(`本地项目路径不存在: ${local.path}`);
      }

      console.log(chalk.gray(`使用本地项目: ${local.path}`));

      return {
        path: local.path,
        type: ProjectSourceType.LOCAL,
        metadata: {
          sourceType: 'local',
          path: local.path
        }
      };

    } else if (type === ProjectSourceType.GIT) {
      if (!git?.url) {
        throw new Error('Git 仓库 URL 未配置');
      }

      console.log(chalk.blue(`处理 Git 仓库: ${git.url}`));

      const manager = new GitRepoManager(git);
      const repoPath = await manager.getProjectPath();
      const repoInfo = await manager.getRepoInfo(repoPath);

      console.log(chalk.green(`✅ Git 仓库准备完成: ${repoPath}`));
      console.log(chalk.gray(`分支: ${repoInfo.branch}, 提交: ${repoInfo.commit}`));

      return {
        path: repoPath,
        type: ProjectSourceType.GIT,
        metadata: {
          sourceType: 'git',
          url: repoInfo.url,
          branch: repoInfo.branch,
          commit: repoInfo.commit,
          tag: repoInfo.tag,
          lastUpdated: repoInfo.lastUpdated,
          repoPath: repoPath
        }
      };

    } else {
      throw new Error(`不支持的项目类型: ${type}`);
    }
  }

  /**
   * 获取增量更新配置
   */
  static getIncrementalConfig(projectType: ProjectSourceType, metadata: any): {
    diffBase: string;
    projectPath: string;
  } {
    if (projectType === ProjectSourceType.GIT) {
      // 对于 Git 仓库，使用分支作为对比基准
      return {
        diffBase: metadata.branch || 'main',
        projectPath: metadata.repoPath
      };
    } else {
      // 对于本地项目，默认使用 HEAD~1
      return {
        diffBase: 'HEAD~1',
        projectPath: metadata.path
      };
    }
  }
}