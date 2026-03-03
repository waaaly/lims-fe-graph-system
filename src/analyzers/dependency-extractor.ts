import * as path from 'path';
import { FileScanResult, VueParseResult, TsParseResult } from './code-scanner';
import { NodeType, CodeNode, GraphEdge, EdgeType, BusinessDomain } from '../types';

/**
 * 依赖提取结果
 */
export interface DependencyExtractionResult {
  nodes: CodeNode[];
  edges: GraphEdge[];
  fileDependencies: Map<string, string[]>; // 文件路径 -> 依赖的文件路径
}

/**
 * 依赖提取器
 */
export class DependencyExtractor {
  private projectPath: string;
  private fileScanResults: FileScanResult[];
  private businessDomains: Map<string, BusinessDomain[]>; // 文件路径 -> 业务域列表

  constructor(projectPath: string, fileScanResults: FileScanResult[], businessDomains: Map<string, BusinessDomain[]>) {
    this.projectPath = projectPath;
    this.fileScanResults = fileScanResults;
    this.businessDomains = businessDomains;
  }

  /**
   * 提取所有依赖关系
   */
  async extract(): Promise<DependencyExtractionResult> {
    const nodes: CodeNode[] = [];
    const edges: GraphEdge[] = [];
    const fileDependencies = new Map<string, string[]>();

    console.log('开始提取依赖关系...');

    // 第一阶段：识别所有节点
    const nodeMap = new Map<string, CodeNode>();

    for (const fileResult of this.fileScanResults) {
      const fileNodes = this.extractNodesFromFile(fileResult);

      // 添加到节点映射
      fileNodes.forEach(node => {
        nodeMap.set(node.id, node);
      });

      // 添加到节点列表
      nodes.push(...fileNodes);
    }

    console.log(`识别出 ${nodes.length} 个节点`);

    // 第二阶段：提取节点间依赖关系
    for (const fileResult of this.fileScanResults) {
      const fileEdges = this.extractEdgesFromFile(fileResult, nodeMap);
      edges.push(...fileEdges);

      // 记录文件级依赖
      const dependencies = this.extractFileDependencies(fileResult);
      fileDependencies.set(fileResult.filePath, dependencies);
    }

    console.log(`提取出 ${edges.length} 条依赖边`);
    console.log(`文件级依赖关系: ${fileDependencies.size} 个文件`);

    return { nodes, edges, fileDependencies };
  }

  /**
   * 从文件中提取节点
   */
  private extractNodesFromFile(fileResult: FileScanResult): CodeNode[] {
    const nodes: CodeNode[] = [];
    const relativePath = path.relative(this.projectPath, fileResult.filePath);
    const businessDomains = this.businessDomains.get(fileResult.filePath) || [];

    // 根据文件类型提取节点
    switch (fileResult.fileType) {
      case 'vue':
        nodes.push(...this.extractVueNodes(fileResult, relativePath, businessDomains));
        break;
      case 'ts':
      case 'js':
      case 'tsx':
      case 'jsx':
        nodes.push(...this.extractTsNodes(fileResult, relativePath, businessDomains));
        break;
    }

    return nodes;
  }

  /**
   * 从 Vue 文件中提取节点
   */
  private extractVueNodes(fileResult: FileScanResult, relativePath: string, businessDomains: BusinessDomain[]): CodeNode[] {
    const nodes: CodeNode[] = [];
    const fileName = path.basename(fileResult.filePath, '.vue');
    const fileDir = path.dirname(relativePath);

    // 提取组件名称
    const componentName = this.extractComponentName(fileName, fileDir);

    // 创建组件节点
    const componentNode: CodeNode = {
      id: `component:${relativePath}`,
      type: NodeType.COMPONENT,
      name: componentName,
      filePath: relativePath,
      displayName: componentName,
      businessDomains,
      keywords: this.extractKeywordsFromPath(relativePath),
      dependencies: [],
      metadata: {
        fileName,
        fileType: 'vue',
        hasTemplate: !!fileResult.parsed && 'template' in fileResult.parsed && !!fileResult.parsed.template,
        hasScript: !!fileResult.parsed && 'script' in fileResult.parsed && !!fileResult.parsed.script,
        hasStyles: !!fileResult.parsed && 'styles' in fileResult.parsed && Array.isArray(fileResult.parsed.styles) && fileResult.parsed.styles.length > 0
      },
      createdAt: fileResult.lastModified.toISOString(),
      updatedAt: fileResult.lastModified.toISOString()
    };

    nodes.push(componentNode);

    // 如果有脚本，提取其中的导入作为依赖
    if (fileResult.parsed && 'script' in fileResult.parsed && fileResult.parsed.script) {
      const script = fileResult.parsed.script;

      // 从导入语句中提取 API、Store、工具函数等节点
      const importNodes = this.extractNodesFromImports(script.imports, fileResult.filePath, relativePath);
      nodes.push(...importNodes);
    }

    return nodes;
  }

  /**
   * 从 TypeScript/JavaScript 文件中提取节点
   */
  private extractTsNodes(fileResult: FileScanResult, relativePath: string, businessDomains: BusinessDomain[]): CodeNode[] {
    const nodes: CodeNode[] = [];
    const fileName = path.basename(fileResult.filePath);
    const ext = path.extname(fileName);
    const baseName = fileName.slice(0, -ext.length);

    // 判断文件类型
    let nodeType: NodeType;
    let name: string;

    // 根据文件路径和内容判断节点类型
    if (relativePath.includes('/api/') || relativePath.includes('\\api\\')) {
      nodeType = NodeType.API;
      name = this.extractApiName(baseName, relativePath);
    } else if (relativePath.includes('/store/') || relativePath.includes('\\store\\')) {
      nodeType = NodeType.STORE;
      name = this.extractStoreName(baseName, relativePath);
    } else if (relativePath.includes('/router/') || relativePath.includes('\\router\\')) {
      nodeType = NodeType.ROUTE;
      name = this.extractRouteName(baseName, relativePath);
    } else if (relativePath.includes('/directives/') || relativePath.includes('\\directives\\')) {
      nodeType = NodeType.DIRECTIVE;
      name = this.extractDirectiveName(baseName, relativePath);
    } else if (relativePath.includes('/mixins/') || relativePath.includes('\\mixins\\')) {
      nodeType = NodeType.MIXIN;
      name = this.extractMixinName(baseName, relativePath);
    } else if (relativePath.includes('/util/') || relativePath.includes('\\util\\') ||
               relativePath.includes('/utils/') || relativePath.includes('\\utils\\')) {
      nodeType = NodeType.UTIL;
      name = this.extractUtilName(baseName, relativePath);
    } else {
      // 默认作为工具函数
      nodeType = NodeType.UTIL;
      name = baseName;
    }

    // 创建节点
    const tsNode: CodeNode = {
      id: `${nodeType}:${relativePath}`,
      type: nodeType,
      name,
      filePath: relativePath,
      displayName: name,
      businessDomains,
      keywords: this.extractKeywordsFromPath(relativePath),
      dependencies: [],
      metadata: {
        fileName,
        fileType: fileResult.fileType,
        hasParsed: !!fileResult.parsed
      },
      createdAt: fileResult.lastModified.toISOString(),
      updatedAt: fileResult.lastModified.toISOString()
    };

    nodes.push(tsNode);

    // 从导入语句中提取节点
    if (fileResult.parsed && 'imports' in fileResult.parsed) {
      const tsParsed = fileResult.parsed as TsParseResult;
      const importNodes = this.extractNodesFromImports(tsParsed.imports, fileResult.filePath, relativePath);
      nodes.push(...importNodes);
    }

    // 如果是 API 文件，提取 API 端点
    if (nodeType === NodeType.API && fileResult.content) {
      const apiNodes = this.extractApiEndpoints(fileResult.content, relativePath);
      nodes.push(...apiNodes);
    }

    return nodes;
  }

  /**
   * 从导入语句中提取节点
   */
  private extractNodesFromImports(imports: any[], filePath: string, relativePath: string): CodeNode[] {
    const nodes: CodeNode[] = [];
    const fileDir = path.dirname(filePath);

    for (const importStmt of imports) {
      const source = importStmt.source;

      // 跳过 node_modules 导入
      if (source.startsWith('.') || source.startsWith('@/') || source.startsWith('~/')) {
        // 相对路径导入，解析为文件节点
        const resolvedPath = this.resolveImportPath(source, fileDir);
        if (resolvedPath) {
          const importType = this.determineImportType(source, resolvedPath);
          const importName = this.extractImportName(source, importStmt.specifiers);

          const importNode: CodeNode = {
            id: `${importType}:import:${resolvedPath}:${importName}`,
            type: importType,
            name: importName,
            filePath: resolvedPath,
            displayName: importName,
            businessDomains: [],
            keywords: [],
            dependencies: [],
            metadata: {
              importSource: source,
              importSpecifiers: importStmt.specifiers,
              isTypeOnly: importStmt.isTypeOnly
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };

          nodes.push(importNode);
        }
      }
    }

    return nodes;
  }

  /**
   * 从文件中提取边（依赖关系）
   */
  private extractEdgesFromFile(fileResult: FileScanResult, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];
    const sourceNodeId = this.getFileNodeId(fileResult);
    const sourceNode = nodeMap.get(sourceNodeId);

    if (!sourceNode) {
      return edges;
    }

    // 根据文件类型提取边
    switch (fileResult.fileType) {
      case 'vue':
        edges.push(...this.extractVueEdges(fileResult, sourceNode, nodeMap));
        break;
      case 'ts':
      case 'js':
      case 'tsx':
      case 'jsx':
        edges.push(...this.extractTsEdges(fileResult, sourceNode, nodeMap));
        break;
    }

    return edges;
  }

  /**
   * 从 Vue 文件中提取边
   */
  private extractVueEdges(fileResult: FileScanResult, sourceNode: CodeNode, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];

    // 提取脚本中的导入依赖
    if (fileResult.parsed && 'script' in fileResult.parsed && fileResult.parsed.script) {
      const script = fileResult.parsed.script;

      for (const importStmt of script.imports) {
        const importEdges = this.createImportEdges(importStmt, sourceNode, fileResult.filePath, nodeMap);
        edges.push(...importEdges);
      }
    }

    // 提取模板中的组件使用
    if (fileResult.parsed && 'template' in fileResult.parsed && fileResult.parsed.template) {
      const template = fileResult.parsed.template.content;
      const componentEdges = this.extractComponentUsageFromTemplate(template, sourceNode, nodeMap);
      edges.push(...componentEdges);
    }

    return edges;
  }

  /**
   * 从 TypeScript/JavaScript 文件中提取边
   */
  private extractTsEdges(fileResult: FileScanResult, sourceNode: CodeNode, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];

    if (fileResult.parsed && 'imports' in fileResult.parsed) {
      const tsParsed = fileResult.parsed as TsParseResult;

      for (const importStmt of tsParsed.imports) {
        const importEdges = this.createImportEdges(importStmt, sourceNode, fileResult.filePath, nodeMap);
        edges.push(...importEdges);
      }
    }

    // 根据节点类型提取特定边
    switch (sourceNode.type) {
      case NodeType.API:
        // API 文件可能调用其他 API 或工具函数
        if (fileResult.content) {
          const apiCallEdges = this.extractApiCallsFromContent(fileResult.content, sourceNode, nodeMap);
          edges.push(...apiCallEdges);
        }
        break;
      case NodeType.STORE:
        // Store 文件可能调用 API
        if (fileResult.content) {
          const storeCallEdges = this.extractStoreCallsFromContent(fileResult.content, sourceNode, nodeMap);
          edges.push(...storeCallEdges);
        }
        break;
    }

    return edges;
  }

  /**
   * 提取文件级依赖
   */
  private extractFileDependencies(fileResult: FileScanResult): string[] {
    const dependencies: string[] = [];

    if (fileResult.parsed) {
      let imports: any[] = [];

      if ('script' in fileResult.parsed && fileResult.parsed.script) {
        imports = fileResult.parsed.script.imports;
      } else if ('imports' in fileResult.parsed) {
        imports = (fileResult.parsed as TsParseResult).imports;
      }

      for (const importStmt of imports) {
        const source = importStmt.source;

        // 只关心相对路径导入
        if (source.startsWith('.') || source.startsWith('@/') || source.startsWith('~/')) {
          const resolvedPath = this.resolveImportPath(source, path.dirname(fileResult.filePath));
          if (resolvedPath) {
            dependencies.push(resolvedPath);
          }
        }
      }
    }

    return dependencies;
  }

  /**
   * 创建导入边
   */
  private createImportEdges(importStmt: any, sourceNode: CodeNode, filePath: string, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];
    const source = importStmt.source;
    const fileDir = path.dirname(filePath);

    // 只处理相对路径导入
    if (source.startsWith('.') || source.startsWith('@/') || source.startsWith('~/')) {
      const resolvedPath = this.resolveImportPath(source, fileDir);
      if (resolvedPath) {
        const importType = this.determineImportType(source, resolvedPath);
        const importName = this.extractImportName(source, importStmt.specifiers);

        // 查找目标节点
        const targetNodeId = `${importType}:${resolvedPath}`;
        const targetNode = nodeMap.get(targetNodeId);

        if (targetNode) {
          // 创建边
          const edge: GraphEdge = {
            id: `edge:${sourceNode.id}->${targetNodeId}:imports`,
            source: sourceNode.id,
            target: targetNodeId,
            type: EdgeType.IMPORTS,
            weight: 1,
            description: `导入 ${importName}`
          };

          edges.push(edge);

          // 添加到源节点的依赖
          if (!sourceNode.dependencies.includes(targetNodeId)) {
            sourceNode.dependencies.push(targetNodeId);
          }
        }
      }
    }

    return edges;
  }

  /**
   * 从模板中提取组件使用
   */
  private extractComponentUsageFromTemplate(template: string, sourceNode: CodeNode, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];

    // 简单匹配组件标签（实际项目需要更复杂的解析）
    const componentRegex = /<([A-Z][a-zA-Z0-9]*)(?:\s|>)/g;
    let match;

    while ((match = componentRegex.exec(template)) !== null) {
      const componentName = match[1];

      // 跳过已知的HTML标签和内置组件
      if (this.isHtmlTag(componentName) || this.isBuiltinComponent(componentName)) {
        continue;
      }

      // 查找组件节点
      const targetNode = this.findComponentNode(componentName, nodeMap);

      if (targetNode && targetNode.id !== sourceNode.id) {
        const edge: GraphEdge = {
          id: `edge:${sourceNode.id}->${targetNode.id}:uses`,
          source: sourceNode.id,
          target: targetNode.id,
          type: EdgeType.USES,
          weight: 1,
          description: `使用组件 ${componentName}`
        };

        edges.push(edge);

        // 添加到源节点的依赖
        if (!sourceNode.dependencies.includes(targetNode.id)) {
          sourceNode.dependencies.push(targetNode.id);
        }
      }
    }

    return edges;
  }

  /**
   * 从内容中提取 API 调用
   */
  private extractApiCallsFromContent(content: string, sourceNode: CodeNode, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];

    // 匹配 axios 调用
    const axiosRegex = /(?:axios|api|http)\.(?:get|post|put|delete|patch|request)\s*\(\s*['"`]([^'"`]+)['"`]/g;
    let match;

    while ((match = axiosRegex.exec(content)) !== null) {
      const apiPath = match[1];

      // 查找 API 节点
      const targetNode = this.findApiNode(apiPath, nodeMap);

      if (targetNode) {
        const edge: GraphEdge = {
          id: `edge:${sourceNode.id}->${targetNode.id}:calls`,
          source: sourceNode.id,
          target: targetNode.id,
          type: EdgeType.CALLS,
          weight: 1,
          description: `调用 API ${apiPath}`
        };

        edges.push(edge);

        // 添加到源节点的依赖
        if (!sourceNode.dependencies.includes(targetNode.id)) {
          sourceNode.dependencies.push(targetNode.id);
        }
      }
    }

    return edges;
  }

  /**
   * 从内容中提取 Store 调用
   */
  private extractStoreCallsFromContent(content: string, sourceNode: CodeNode, nodeMap: Map<string, CodeNode>): GraphEdge[] {
    const edges: GraphEdge[] = [];

    // 匹配 Vuex 调用：this.$store, mapActions, mapMutations, mapGetters, mapState
    const storeRegex = /(?:this\.\$store\.|mapActions\(|mapMutations\(|mapGetters\(|mapState\()/g;

    if (storeRegex.test(content)) {
      // 这里简化处理，实际需要更精确的匹配
      // 查找相关的 Store 节点
      const storeNodes = Array.from(nodeMap.values()).filter(
        node => node.type === NodeType.STORE && node.id !== sourceNode.id
      );

      for (const targetNode of storeNodes) {
        const edge: GraphEdge = {
          id: `edge:${sourceNode.id}->${targetNode.id}:references`,
          source: sourceNode.id,
          target: targetNode.id,
          type: EdgeType.REFERENCES,
          weight: 0.5, // Store 引用权重较低
          description: `引用 Store ${targetNode.name}`
        };

        edges.push(edge);

        // 添加到源节点的依赖
        if (!sourceNode.dependencies.includes(targetNode.id)) {
          sourceNode.dependencies.push(targetNode.id);
        }
      }
    }

    return edges;
  }

  /**
   * 从 API 文件中提取 API 端点
   */
  private extractApiEndpoints(content: string, relativePath: string): CodeNode[] {
    const nodes: CodeNode[] = [];

    // 匹配 API 端点定义
    const endpointRegex = /export\s+(?:const|let|var)\s+(\w+)\s*=\s*(?:['"`]([^'"`]+)['"`]|\([^)]*\)\s*=>\s*['"`]([^'"`]+)['"`])/g;
    let match;

    while ((match = endpointRegex.exec(content)) !== null) {
      const endpointName = match[1];
      const endpointPath = match[2] || match[3];

      if (endpointPath) {
        const endpointNode: CodeNode = {
          id: `api-endpoint:${relativePath}:${endpointName}`,
          type: NodeType.API,
          name: endpointName,
          filePath: relativePath,
          displayName: endpointName,
          businessDomains: [],
          keywords: [endpointName, endpointPath],
          dependencies: [],
          metadata: {
            endpointPath,
            isEndpoint: true
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        nodes.push(endpointNode);
      }
    }

    return nodes;
  }

  /**
   * 解析导入路径
   */
  private resolveImportPath(source: string, baseDir: string): string | null {
    try {
      let resolvedPath: string;

      // 处理别名导入
      if (source.startsWith('@/')) {
        const projectRoot = this.projectPath;
        const relativePath = source.substring(2); // 去掉 '@/'
        resolvedPath = path.join(projectRoot, 'src', relativePath);
      } else if (source.startsWith('~/')) {
        const projectRoot = this.projectPath;
        const relativePath = source.substring(2); // 去掉 '~/'
        resolvedPath = path.join(projectRoot, 'src', relativePath);
      } else {
        // 相对路径导入
        resolvedPath = path.resolve(baseDir, source);
      }

      // 添加可能的扩展名
      const extensions = ['.ts', '.js', '.vue', '.tsx', '.jsx', ''];
      for (const ext of extensions) {
        const testPath = resolvedPath + ext;
        if (this.fileExists(testPath)) {
          return path.relative(this.projectPath, testPath);
        }
      }

      // 检查目录下的 index 文件
      for (const ext of extensions) {
        const testPath = path.join(resolvedPath, 'index' + ext);
        if (this.fileExists(testPath)) {
          return path.relative(this.projectPath, testPath);
        }
      }

      return null;
    } catch (error) {
      console.warn(`解析导入路径失败: ${source}`, error);
      return null;
    }
  }

  /**
   * 判断导入类型
   */
  private determineImportType(source: string, resolvedPath: string): NodeType {
    const lowerPath = resolvedPath.toLowerCase();

    if (lowerPath.includes('/api/') || lowerPath.includes('\\api\\')) {
      return NodeType.API;
    } else if (lowerPath.includes('/store/') || lowerPath.includes('\\store\\')) {
      return NodeType.STORE;
    } else if (lowerPath.includes('/router/') || lowerPath.includes('\\router\\')) {
      return NodeType.ROUTE;
    } else if (lowerPath.includes('/directives/') || lowerPath.includes('\\directives\\')) {
      return NodeType.DIRECTIVE;
    } else if (lowerPath.includes('/mixins/') || lowerPath.includes('\\mixins\\')) {
      return NodeType.MIXIN;
    } else if (lowerPath.includes('/components/') || lowerPath.includes('\\components\\')) {
      return NodeType.COMPONENT;
    } else if (lowerPath.endsWith('.vue')) {
      return NodeType.COMPONENT;
    } else {
      return NodeType.UTIL;
    }
  }

  /**
   * 提取导入名称
   */
  private extractImportName(source: string, specifiers: any[]): string {
    if (specifiers.length > 0) {
      // 如果有默认导入，使用默认导入名
      const defaultImport = specifiers.find(s => s.isDefault);
      if (defaultImport) {
        return defaultImport.name;
      }

      // 否则使用第一个命名导入
      const firstSpecifier = specifiers[0];
      return firstSpecifier.alias || firstSpecifier.name;
    }

    // 从源路径提取名称
    const baseName = path.basename(source, path.extname(source));
    return baseName;
  }

  /**
   * 获取文件对应的节点ID
   */
  private getFileNodeId(fileResult: FileScanResult): string {
    const relativePath = path.relative(this.projectPath, fileResult.filePath);

    switch (fileResult.fileType) {
      case 'vue':
        return `component:${relativePath}`;
      case 'ts':
      case 'js':
      case 'tsx':
      case 'jsx':
        if (relativePath.includes('/api/') || relativePath.includes('\\api\\')) {
          return `api:${relativePath}`;
        } else if (relativePath.includes('/store/') || relativePath.includes('\\store\\')) {
          return `store:${relativePath}`;
        } else if (relativePath.includes('/router/') || relativePath.includes('\\router\\')) {
          return `route:${relativePath}`;
        } else {
          return `util:${relativePath}`;
        }
      default:
        return `other:${relativePath}`;
    }
  }

  /**
   * 查找组件节点
   */
  private findComponentNode(componentName: string, nodeMap: Map<string, CodeNode>): CodeNode | null {
    // 简单实现：按名称匹配
    for (const node of nodeMap.values()) {
      if (node.type === NodeType.COMPONENT &&
          (node.name === componentName || node.displayName === componentName)) {
        return node;
      }
    }

    return null;
  }

  /**
   * 查找 API 节点
   */
  private findApiNode(apiPath: string, nodeMap: Map<string, CodeNode>): CodeNode | null {
    // 查找包含 API 路径的节点
    for (const node of nodeMap.values()) {
      if (node.type === NodeType.API) {
        if (node.metadata?.endpointPath === apiPath) {
          return node;
        }

        // 检查节点名称是否匹配 API 路径
        if (node.name.toLowerCase().includes(apiPath.toLowerCase())) {
          return node;
        }
      }
    }

    return null;
  }

  /**
   * 检查文件是否存在
   */
  private fileExists(filePath: string): boolean {
    return this.fileScanResults.some(result => result.filePath === filePath);
  }

  /**
   * 提取组件名称
   */
  private extractComponentName(fileName: string, fileDir: string): string {
    // 将文件路径转换为组件名（PascalCase）
    const dirParts = fileDir.split(/[\/\\]/).filter(part => part && part !== '.');
    const nameParts = [...dirParts, fileName];

    // 转换为 PascalCase
    return nameParts
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).replace(/[-_](.)/g, (_, c) => c.toUpperCase()))
      .join('');
  }

  /**
   * 提取 API 名称
   */
  private extractApiName(baseName: string, relativePath: string): string {
    // 从路径提取有意义的名称
    const pathParts = relativePath.split(/[\/\\]/);
    const apiIndex = pathParts.findIndex(part => part === 'api');

    if (apiIndex !== -1 && apiIndex < pathParts.length - 1) {
      const relevantParts = pathParts.slice(apiIndex + 1);
      return relevantParts.join('-');
    }

    return baseName;
  }

  /**
   * 提取 Store 名称
   */
  private extractStoreName(baseName: string, relativePath: string): string {
    const pathParts = relativePath.split(/[\/\\]/);
    const storeIndex = pathParts.findIndex(part => part === 'store');

    if (storeIndex !== -1 && storeIndex < pathParts.length - 1) {
      const relevantParts = pathParts.slice(storeIndex + 1);
      return relevantParts.join('-');
    }

    return baseName;
  }

  /**
   * 提取 Route 名称
   */
  private extractRouteName(baseName: string, relativePath: string): string {
    const pathParts = relativePath.split(/[\/\\]/);
    const routerIndex = pathParts.findIndex(part => part === 'router');

    if (routerIndex !== -1 && routerIndex < pathParts.length - 1) {
      const relevantParts = pathParts.slice(routerIndex + 1);
      return relevantParts.join('-');
    }

    return baseName;
  }

  /**
   * 提取 Directive 名称
   */
  private extractDirectiveName(baseName: string, relativePath: string): string {
    // 指令通常以 'v-' 开头
    return baseName.startsWith('v-') ? baseName : `v-${baseName}`;
  }

  /**
   * 提取 Mixin 名称
   */
  private extractMixinName(baseName: string, relativePath: string): string {
    return baseName.endsWith('Mixin') ? baseName : `${baseName}Mixin`;
  }

  /**
   * 提取 Util 名称
   */
  private extractUtilName(baseName: string, relativePath: string): string {
    return baseName;
  }

  /**
   * 从路径提取关键词
   */
  private extractKeywordsFromPath(filePath: string): string[] {
    const keywords: string[] = [];
    const parts = filePath.split(/[\/\\]/);

    for (const part of parts) {
      const name = part.replace(/\.[^/.]+$/, ''); // 去掉扩展名
      if (name && name !== 'src' && name !== 'components' && name !== 'views') {
        // 拆分驼峰和蛇形命名
        const subParts = name.split(/[-_]/);
        for (const subPart of subParts) {
          const camelParts = subPart.replace(/([A-Z])/g, ' $1').trim().split(' ');
          keywords.push(...camelParts.filter(p => p.length > 1));
        }
      }
    }

    return [...new Set(keywords)].slice(0, 10); // 去重并限制数量
  }

  /**
   * 检查是否为 HTML 标签
   */
  private isHtmlTag(tagName: string): boolean {
    const htmlTags = [
      'div', 'span', 'p', 'a', 'img', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th',
      'form', 'input', 'button', 'select', 'option', 'textarea', 'label',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'footer', 'nav', 'section',
      'article', 'aside', 'main', 'template', 'slot'
    ];

    return htmlTags.includes(tagName.toLowerCase());
  }

  /**
   * 检查是否为内置组件
   */
  private isBuiltinComponent(componentName: string): boolean {
    const builtinComponents = [
      'component', 'transition', 'transition-group', 'keep-alive',
      'slot', 'router-link', 'router-view'
    ];

    return builtinComponents.includes(componentName.toLowerCase());
  }
}