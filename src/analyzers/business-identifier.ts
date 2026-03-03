import * as path from 'path';
import * as fs from 'fs-extra';
import { FileScanResult } from './code-scanner';
import { BusinessDomain } from '../types';

/**
 * 业务识别器配置
 */
export interface BusinessIdentifierConfig {
  autoDetectDomains: boolean;
  domainMapping: Record<string, string[]>; // 业务域 -> 关键词列表
  directoryMapping: Record<string, string[]>; // 业务域 -> 目录模式列表
}

/**
 * 业务识别器
 */
export class BusinessIdentifier {
  private config: BusinessIdentifierConfig;
  private projectPath: string;

  constructor(projectPath: string, config: BusinessIdentifierConfig) {
    this.projectPath = projectPath;
    this.config = config;
  }

  /**
   * 识别文件的业务域
   */
  async identifyBusinessDomains(fileResults: FileScanResult[]): Promise<Map<string, BusinessDomain[]>> {
    const domainMap = new Map<string, BusinessDomain[]>();

    console.log('开始识别业务域...');

    for (const fileResult of fileResults) {
      const domains = this.identifyFileBusinessDomains(fileResult);
      domainMap.set(fileResult.filePath, domains);
    }

    // 统计业务域分布
    const domainStats = this.calculateDomainStatistics(domainMap);
    console.log('业务域识别完成:');
    domainStats.forEach((count, domain) => {
      console.log(`  ${domain}: ${count} 个文件`);
    });

    return domainMap;
  }

  /**
   * 识别单个文件的业务域
   */
  private identifyFileBusinessDomains(fileResult: FileScanResult): BusinessDomain[] {
    const domains = new Set<BusinessDomain>();

    // 1. 基于目录结构识别
    const dirDomains = this.identifyByDirectory(fileResult.filePath);
    dirDomains.forEach(domain => domains.add(domain));

    // 2. 基于文件名识别
    const fileDomains = this.identifyByFileName(fileResult.fileName, fileResult.filePath);
    fileDomains.forEach(domain => domains.add(domain));

    // 3. 基于文件内容关键词识别（如果配置了提取注释）
    if (fileResult.content && this.config.autoDetectDomains) {
      const contentDomains = this.identifyByContent(fileResult.content, fileResult.filePath);
      contentDomains.forEach(domain => domains.add(domain));
    }

    // 4. 如果没有识别到业务域，使用默认域
    if (domains.size === 0) {
      domains.add(this.getDefaultDomain(fileResult.filePath));
    }

    return Array.from(domains);
  }

  /**
   * 基于目录结构识别业务域
   */
  private identifyByDirectory(filePath: string): BusinessDomain[] {
    const relativePath = path.relative(this.projectPath, filePath);
    const domains: BusinessDomain[] = [];

    // 检查目录映射
    for (const [domain, patterns] of Object.entries(this.config.directoryMapping)) {
      for (const pattern of patterns) {
        if (this.matchPattern(relativePath, pattern)) {
          const businessDomain = this.mapDomainString(domain);
          if (businessDomain && !domains.includes(businessDomain)) {
            domains.push(businessDomain);
          }
        }
      }
    }

    // 基于常见目录结构推断
    if (domains.length === 0) {
      const inferredDomains = this.inferDomainFromDirectory(relativePath);
      domains.push(...inferredDomains);
    }

    return domains;
  }

  /**
   * 基于文件名识别业务域
   */
  private identifyByFileName(fileName: string, filePath: string): BusinessDomain[] {
    const fileNameWithoutExt = path.basename(fileName, path.extname(fileName));
    const domains: BusinessDomain[] = [];

    // 检查关键词映射
    for (const [domain, keywords] of Object.entries(this.config.domainMapping)) {
      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        const fileNameLower = fileNameWithoutExt.toLowerCase();

        if (fileNameLower.includes(keywordLower)) {
          const businessDomain = this.mapDomainString(domain);
          if (businessDomain && !domains.includes(businessDomain)) {
            domains.push(businessDomain);
            break; // 一个文件可能匹配多个关键词，但同一个业务域只添加一次
          }
        }
      }
    }

    // 基于常见文件名模式推断
    if (domains.length === 0) {
      const inferredDomains = this.inferDomainFromFileName(fileNameWithoutExt);
      domains.push(...inferredDomains);
    }

    return domains;
  }

  /**
   * 基于文件内容识别业务域
   */
  private identifyByContent(content: string, filePath: string): BusinessDomain[] {
    const domains: BusinessDomain[] = [];
    const contentLower = content.toLowerCase();

    // 检查关键词在内容中的出现
    for (const [domain, keywords] of Object.entries(this.config.domainMapping)) {
      let keywordCount = 0;

      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();

        // 简单计数关键词出现次数
        const regex = new RegExp(`\\b${keywordLower}\\b`, 'gi');
        const matches = contentLower.match(regex);
        if (matches && matches.length > 0) {
          keywordCount += matches.length;
        }
      }

      // 如果关键词出现次数超过阈值，则认为属于该业务域
      if (keywordCount > 2) { // 阈值可以配置
        const businessDomain = this.mapDomainString(domain);
        if (businessDomain && !domains.includes(businessDomain)) {
          domains.push(businessDomain);
        }
      }
    }

    return domains;
  }

  /**
   * 从目录结构推断业务域
   */
  private inferDomainFromDirectory(relativePath: string): BusinessDomain[] {
    const pathLower = relativePath.toLowerCase();
    const domains: BusinessDomain[] = [];

    // LIMS 特定目录模式
    if (pathLower.includes('/sample') || pathLower.includes('\\sample') ||
        pathLower.includes('/标本') || pathLower.includes('\\标本')) {
      domains.push(BusinessDomain.SAMPLE_MANAGEMENT);
    }

    if (pathLower.includes('/detection') || pathLower.includes('\\detection') ||
        pathLower.includes('/gauging') || pathLower.includes('\\gauging') ||
        pathLower.includes('/检验') || pathLower.includes('\\检验') ||
        pathLower.includes('/检测') || pathLower.includes('\\检测')) {
      domains.push(BusinessDomain.DETECTION_MANAGEMENT);
    }

    if (pathLower.includes('/report') || pathLower.includes('\\report') ||
        pathLower.includes('/document') || pathLower.includes('\\document') ||
        pathLower.includes('/报告') || pathLower.includes('\\报告') ||
        pathLower.includes('/文档') || pathLower.includes('\\文档')) {
      domains.push(BusinessDomain.REPORT_MANAGEMENT);
    }

    if (pathLower.includes('/instrument') || pathLower.includes('\\instrument') ||
        pathLower.includes('/equipment') || pathLower.includes('\\equipment') ||
        pathLower.includes('/仪器') || pathLower.includes('\\仪器') ||
        pathLower.includes('/设备') || pathLower.includes('\\设备')) {
      domains.push(BusinessDomain.INSTRUMENT_MANAGEMENT);
    }

    if (pathLower.includes('/auth') || pathLower.includes('\\auth') ||
        pathLower.includes('/permission') || pathLower.includes('\\permission') ||
        pathLower.includes('/role') || pathLower.includes('\\role') ||
        pathLower.includes('/权限') || pathLower.includes('\\权限') ||
        pathLower.includes('/角色') || pathLower.includes('\\角色')) {
      domains.push(BusinessDomain.PERMISSION_MANAGEMENT);
    }

    if (pathLower.includes('/workflow') || pathLower.includes('\\workflow') ||
        pathLower.includes('/process') || pathLower.includes('\\process') ||
        pathLower.includes('/approval') || pathLower.includes('\\approval') ||
        pathLower.includes('/流程') || pathLower.includes('\\流程') ||
        pathLower.includes('/审批') || pathLower.includes('\\审批')) {
      domains.push(BusinessDomain.WORKFLOW_MANAGEMENT);
    }

    if (pathLower.includes('/dashboard') || pathLower.includes('\\dashboard') ||
        pathLower.includes('/cockpit') || pathLower.includes('\\cockpit') ||
        pathLower.includes('/仪表盘') || pathLower.includes('\\仪表盘')) {
      domains.push(BusinessDomain.DASHBOARD);
    }

    if (pathLower.includes('/config') || pathLower.includes('\\config') ||
        pathLower.includes('/setting') || pathLower.includes('\\setting') ||
        pathLower.includes('/配置') || pathLower.includes('\\配置')) {
      domains.push(BusinessDomain.SYSTEM_CONFIG);
    }

    if (pathLower.includes('/user') || pathLower.includes('\\user') ||
        pathLower.includes('/account') || pathLower.includes('\\account') ||
        pathLower.includes('/用户') || pathLower.includes('\\用户') ||
        pathLower.includes('/账户') || pathLower.includes('\\账户')) {
      domains.push(BusinessDomain.USER_MANAGEMENT);
    }

    if (pathLower.includes('/quality') || pathLower.includes('\\quality') ||
        pathLower.includes('/qc') || pathLower.includes('\\qc') ||
        pathLower.includes('/质量') || pathLower.includes('\\质量') ||
        pathLower.includes('/质控') || pathLower.includes('\\质控')) {
      domains.push(BusinessDomain.QUALITY_CONTROL);
    }

    return domains;
  }

  /**
   * 从文件名推断业务域
   */
  private inferDomainFromFileName(fileName: string): BusinessDomain[] {
    const fileNameLower = fileName.toLowerCase();
    const domains: BusinessDomain[] = [];

    // LIMS 特定文件名关键词
    if (fileNameLower.includes('sample') || fileNameLower.includes('specimen') ||
        fileNameLower.includes('标本') || fileNameLower.includes('样品')) {
      domains.push(BusinessDomain.SAMPLE_MANAGEMENT);
    }

    if (fileNameLower.includes('detection') || fileNameLower.includes('gauging') ||
        fileNameLower.includes('test') || fileNameLower.includes('检验') ||
        fileNameLower.includes('检测') || fileNameLower.includes('测试')) {
      domains.push(BusinessDomain.DETECTION_MANAGEMENT);
    }

    if (fileNameLower.includes('report') || fileNameLower.includes('document') ||
        fileNameLower.includes('模板') || fileNameLower.includes('报告') ||
        fileNameLower.includes('文档')) {
      domains.push(BusinessDomain.REPORT_MANAGEMENT);
    }

    if (fileNameLower.includes('instrument') || fileNameLower.includes('equipment') ||
        fileNameLower.includes('device') || fileNameLower.includes('仪器') ||
        fileNameLower.includes('设备')) {
      domains.push(BusinessDomain.INSTRUMENT_MANAGEMENT);
    }

    if (fileNameLower.includes('auth') || fileNameLower.includes('permission') ||
        fileNameLower.includes('role') || fileNameLower.includes('权限') ||
        fileNameLower.includes('角色')) {
      domains.push(BusinessDomain.PERMISSION_MANAGEMENT);
    }

    if (fileNameLower.includes('workflow') || fileNameLower.includes('process') ||
        fileNameLower.includes('approval') || fileNameLower.includes('审批') ||
        fileNameLower.includes('流程')) {
      domains.push(BusinessDomain.WORKFLOW_MANAGEMENT);
    }

    if (fileNameLower.includes('dashboard') || fileNameLower.includes('cockpit') ||
        fileNameLower.includes('仪表盘')) {
      domains.push(BusinessDomain.DASHBOARD);
    }

    if (fileNameLower.includes('config') || fileNameLower.includes('setting') ||
        fileNameLower.includes('配置')) {
      domains.push(BusinessDomain.SYSTEM_CONFIG);
    }

    if (fileNameLower.includes('user') || fileNameLower.includes('account') ||
        fileNameLower.includes('用户') || fileNameLower.includes('账户')) {
      domains.push(BusinessDomain.USER_MANAGEMENT);
    }

    if (fileNameLower.includes('quality') || fileNameLower.includes('qc') ||
        fileNameLower.includes('质量') || fileNameLower.includes('质控')) {
      domains.push(BusinessDomain.QUALITY_CONTROL);
    }

    return domains;
  }

  /**
   * 获取默认业务域
   */
  private getDefaultDomain(filePath: string): BusinessDomain {
    const relativePath = path.relative(this.projectPath, filePath);

    // 根据文件位置确定默认域
    if (relativePath.includes('/src/views/') || relativePath.includes('\\src\\views\\')) {
      return BusinessDomain.SAMPLE_MANAGEMENT; // 默认假设为样本管理
    } else if (relativePath.includes('/src/components/') || relativePath.includes('\\src\\components\\')) {
      return BusinessDomain.SYSTEM_CONFIG; // 组件通常属于系统配置
    } else if (relativePath.includes('/src/api/') || relativePath.includes('\\src\\api\\')) {
      return BusinessDomain.DETECTION_MANAGEMENT; // API 通常与检验相关
    } else if (relativePath.includes('/src/store/') || relativePath.includes('\\src\\store\\')) {
      return BusinessDomain.WORKFLOW_MANAGEMENT; // Store 通常与流程状态相关
    } else {
      return BusinessDomain.SYSTEM_CONFIG;
    }
  }

  /**
   * 映射字符串到业务域枚举
   */
  private mapDomainString(domainStr: string): BusinessDomain | null {
    const mapping: Record<string, BusinessDomain> = {
      'sample': BusinessDomain.SAMPLE_MANAGEMENT,
      'detection': BusinessDomain.DETECTION_MANAGEMENT,
      'report': BusinessDomain.REPORT_MANAGEMENT,
      'instrument': BusinessDomain.INSTRUMENT_MANAGEMENT,
      'permission': BusinessDomain.PERMISSION_MANAGEMENT,
      'workflow': BusinessDomain.WORKFLOW_MANAGEMENT,
      'dashboard': BusinessDomain.DASHBOARD,
      'system': BusinessDomain.SYSTEM_CONFIG,
      'user': BusinessDomain.USER_MANAGEMENT,
      'quality': BusinessDomain.QUALITY_CONTROL,

      // 中文映射
      '样本': BusinessDomain.SAMPLE_MANAGEMENT,
      '检验': BusinessDomain.DETECTION_MANAGEMENT,
      '报告': BusinessDomain.REPORT_MANAGEMENT,
      '仪器': BusinessDomain.INSTRUMENT_MANAGEMENT,
      '权限': BusinessDomain.PERMISSION_MANAGEMENT,
      '流程': BusinessDomain.WORKFLOW_MANAGEMENT,
      '仪表盘': BusinessDomain.DASHBOARD,
      '配置': BusinessDomain.SYSTEM_CONFIG,
      '用户': BusinessDomain.USER_MANAGEMENT,
      '质量': BusinessDomain.QUALITY_CONTROL
    };

    return mapping[domainStr.toLowerCase()] || null;
  }

  /**
   * 匹配模式
   */
  private matchPattern(path: string, pattern: string): boolean {
    try {
      // 简单的通配符匹配
      const regexPattern = pattern
        .replace(/\*\*/g, '.*') // ** 匹配任意多级目录
        .replace(/\*/g, '[^/]*') // * 匹配除/外的任意字符
        .replace(/\?/g, '[^/]'); // ? 匹配单个字符

      const regex = new RegExp(`^${regexPattern}$`, 'i');
      return regex.test(path);
    } catch (error) {
      console.warn(`模式匹配错误: ${pattern}`, error);
      return false;
    }
  }

  /**
   * 计算业务域统计信息
   */
  private calculateDomainStatistics(domainMap: Map<string, BusinessDomain[]>): Map<BusinessDomain, number> {
    const stats = new Map<BusinessDomain, number>();

    for (const domains of domainMap.values()) {
      for (const domain of domains) {
        stats.set(domain, (stats.get(domain) || 0) + 1);
      }
    }

    return stats;
  }

  /**
   * 生成业务域报告
   */
  generateDomainReport(domainMap: Map<string, BusinessDomain[]>): string {
    const stats = this.calculateDomainStatistics(domainMap);
    const totalFiles = domainMap.size;

    let report = `业务域分析报告\n`;
    report += `================\n`;
    report += `总文件数: ${totalFiles}\n`;
    report += `业务域分布:\n`;

    // 按文件数排序
    const sortedStats = Array.from(stats.entries())
      .sort((a, b) => b[1] - a[1]);

    for (const [domain, count] of sortedStats) {
      const percentage = ((count / totalFiles) * 100).toFixed(1);
      report += `  ${domain}: ${count} 文件 (${percentage}%)\n`;
    }

    // 交叉业务域分析
    report += `\n交叉业务域分析:\n`;
    const domainCombinations = this.analyzeDomainCombinations(domainMap);

    for (const [combination, count] of domainCombinations) {
      if (combination.length > 1) {
        report += `  ${combination.join(' + ')}: ${count} 文件\n`;
      }
    }

    return report;
  }

  /**
   * 分析业务域组合
   */
  private analyzeDomainCombinations(domainMap: Map<string, BusinessDomain[]>): Map<string[], number> {
    const combinations = new Map<string[], number>();

    for (const domains of domainMap.values()) {
      if (domains.length > 1) {
        // 排序以确保组合的一致性
        const sortedDomains = [...domains].sort();
        const key = sortedDomains.join(',');

        const existing = combinations.get(sortedDomains);
        if (existing) {
          combinations.set(sortedDomains, existing + 1);
        } else {
          combinations.set(sortedDomains, 1);
        }
      }
    }

    return combinations;
  }
}