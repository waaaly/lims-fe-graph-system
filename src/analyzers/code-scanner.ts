import * as fs from 'fs-extra';
import * as path from 'path';
import * as glob from 'glob';
import { parseComponent } from 'vue-template-compiler';
import * as ts from 'typescript';
import { AnalysisConfig } from '../types';

/**
 * 文件扫描结果
 */
export interface FileScanResult {
  filePath: string;
  fileName: string;
  fileType: 'vue' | 'ts' | 'js' | 'tsx' | 'jsx' | 'other';
  size: number;
  lastModified: Date;
  content?: string;
  parsed?: VueParseResult | TsParseResult;
  error?: string;
}

/**
 * Vue SFC 解析结果
 */
export interface VueParseResult {
  template?: {
    content: string;
    lang?: string;
  };
  script?: {
    content: string;
    lang: 'ts' | 'js' | undefined;
    imports: ImportStatement[];
    exports: ExportStatement[];
  };
  styles?: Array<{
    content: string;
    lang?: string;
    scoped?: boolean;
  }>;
  customBlocks?: Array<{
    type: string;
    content: string;
    attrs: Record<string, string>;
  }>;
}

/**
 * TypeScript/JavaScript 解析结果
 */
export interface TsParseResult {
  imports: ImportStatement[];
  exports: ExportStatement[];
  classes: ClassDeclaration[];
  interfaces: InterfaceDeclaration[];
  functions: FunctionDeclaration[];
  variables: VariableDeclaration[];
  typeAliases: TypeAliasDeclaration[];
}

/**
 * 导入语句
 */
export interface ImportStatement {
  source: string;           // 导入源
  specifiers: ImportSpecifier[]; // 导入项
  isTypeOnly: boolean;      // 是否仅类型导入
  line: number;            // 行号
}

/**
 * 导入项
 */
export interface ImportSpecifier {
  name: string;            // 原始名称
  alias?: string;          // 别名
  isDefault: boolean;      // 是否默认导入
}

/**
 * 导出语句
 */
export interface ExportStatement {
  source?: string;         // 重新导出源
  specifiers: ExportSpecifier[]; // 导出项
  isTypeOnly: boolean;     // 是否仅类型导出
  line: number;           // 行号
}

/**
 * 导出项
 */
export interface ExportSpecifier {
  name: string;           // 原始名称
  alias?: string;         // 别名
}

/**
 * 类声明
 */
export interface ClassDeclaration {
  name: string;
  extends?: string;
  implements: string[];
  decorators: Decorator[];
  methods: MethodDeclaration[];
  properties: PropertyDeclaration[];
  lineStart: number;
  lineEnd: number;
}

/**
 * 接口声明
 */
export interface InterfaceDeclaration {
  name: string;
  extends: string[];
  properties: PropertyDeclaration[];
  methods: MethodDeclaration[];
  lineStart: number;
  lineEnd: number;
}

/**
 * 函数声明
 */
export interface FunctionDeclaration {
  name: string;
  parameters: Parameter[];
  returnType?: string;
  decorators: Decorator[];
  lineStart: number;
  lineEnd: number;
}

/**
 * 变量声明
 */
export interface VariableDeclaration {
  name: string;
  type?: string;
  value?: string;
  isConst: boolean;
  line: number;
}

/**
 * 类型别名声明
 */
export interface TypeAliasDeclaration {
  name: string;
  type: string;
  lineStart: number;
  lineEnd: number;
}

/**
 * 方法声明
 */
export interface MethodDeclaration {
  name: string;
  parameters: Parameter[];
  returnType?: string;
  decorators: Decorator[];
  lineStart: number;
  lineEnd: number;
}

/**
 * 属性声明
 */
export interface PropertyDeclaration {
  name: string;
  type?: string;
  decorators: Decorator[];
  line: number;
}

/**
 * 参数
 */
export interface Parameter {
  name: string;
  type?: string;
  optional: boolean;
}

/**
 * 装饰器
 */
export interface Decorator {
  name: string;
  arguments: string[];
  line: number;
}

/**
 * 代码扫描器
 */
export class CodeScanner {
  private config: AnalysisConfig;

  constructor(config: AnalysisConfig) {
    this.config = config;
  }

  /**
   * 扫描整个项目
   */
  async scanProject(): Promise<FileScanResult[]> {
    const results: FileScanResult[] = [];
    const patterns = this.config.patterns;
    console.log(`开始扫描项目: ${this.config.projectPath}`);
    console.log(`扫描模式: ${patterns.join(', ')}`);

    // 收集所有匹配的文件
    const allFiles: string[] = [];
    for (const pattern of patterns) {
      const files = await this.globFiles(pattern);
      allFiles.push(...files);
    }

    // 去重
    const uniqueFiles = Array.from(new Set(allFiles));

    console.log(`找到 ${uniqueFiles.length} 个文件`);

    // 并行扫描文件（限制并发数）
    const batchSize = 10;
    for (let i = 0; i < uniqueFiles.length; i += batchSize) {
      const batch = uniqueFiles.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(file => this.scanFile(file))
      );
      results.push(...batchResults);

      // 进度显示
      const processed = Math.min(i + batchSize, uniqueFiles.length);
      const progress = ((processed / uniqueFiles.length) * 100).toFixed(1);
      console.log(`扫描进度: ${processed}/${uniqueFiles.length} (${progress}%)`);
    }

    // 过滤掉有错误的文件
    const validResults = results.filter(r => !r.error);
    const errorResults = results.filter(r => r.error);

    if (errorResults.length > 0) {
      console.warn(`${errorResults.length} 个文件扫描失败:`);
      errorResults.slice(0, 5).forEach(r => {
        console.warn(`  ${r.filePath}: ${r.error}`);
      });
      if (errorResults.length > 5) {
        console.warn(`  ... 还有 ${errorResults.length - 5} 个错误`);
      }
    }

    console.log(`扫描完成，有效文件: ${validResults.length} 个`);
    return validResults;
  }

  /**
   * 扫描单个文件
   */
  private async scanFile(filePath: string): Promise<FileScanResult> {
    try {
      const stats = await fs.stat(filePath);

      // 检查文件大小限制
      if (stats.size > this.config.maxFileSize) {
        return {
          filePath,
          fileName: path.basename(filePath),
          fileType: this.getFileType(filePath),
          size: stats.size,
          lastModified: stats.mtime,
          error: `文件过大 (${stats.size} bytes > ${this.config.maxFileSize} bytes)`
        };
      }

      // 读取文件内容
      const content = await fs.readFile(filePath, 'utf-8');

      // 根据文件类型解析
      let parsed: VueParseResult | TsParseResult | undefined;
      const fileType = this.getFileType(filePath);

      if (fileType === 'vue') {
        if (this.config.parseVueSFC) {
          parsed = this.parseVueFile(content, filePath);
        }
      } else if (fileType === 'ts' || fileType === 'js' || fileType === 'tsx' || fileType === 'jsx') {
        parsed = this.parseTsFile(content, filePath);
      }

      return {
        filePath,
        fileName: path.basename(filePath),
        fileType,
        size: stats.size,
        lastModified: stats.mtime,
        content: this.config.extractComments ? content : undefined,
        parsed
      };
    } catch (error) {
      return {
        filePath,
        fileName: path.basename(filePath),
        fileType: this.getFileType(filePath),
        size: 0,
        lastModified: new Date(),
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 解析 Vue SFC 文件
   */
  private parseVueFile(content: string, filePath: string): VueParseResult {
    try {
      const result = parseComponent(content, {
        pad: 'space',
        deindent: false
      });

      const parseResult: VueParseResult = {};

      // 解析 template
      if (result.template) {
        parseResult.template = {
          content: result.template.content,
          lang: result.template.attrs?.lang as string | undefined
        };
      }

      // 解析 script
      if (result.script) {
        const scriptContent = result.script.content;
        const scriptLang = result.script.attrs?.lang as 'ts' | 'js' | undefined;

        // 解析脚本中的导入导出
        const { imports, exports } = this.parseScriptImportsExports(scriptContent, filePath);

        parseResult.script = {
          content: scriptContent,
          lang: scriptLang,
          imports,
          exports
        };
      }

      // 解析 styles
      if (result.styles && result.styles.length > 0) {
        parseResult.styles = result.styles.map(style => ({
          content: style.content,
          lang: style.attrs?.lang as string | undefined,
          scoped: style.scoped || false
        }));
      }

      // 解析自定义块
      if (result.customBlocks && result.customBlocks.length > 0) {
        parseResult.customBlocks = result.customBlocks.map(block => ({
          type: block.type,
          content: block.content,
          attrs: block.attrs
        }));
      }

      return parseResult;
    } catch (error) {
      console.warn(`解析 Vue 文件失败: ${filePath}`, error);
      return {};
    }
  }

  /**
   * 解析 TypeScript/JavaScript 文件
   */
  private parseTsFile(content: string, filePath: string): TsParseResult {
    try {
      // 创建 TypeScript SourceFile
      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true
      );

      const result: TsParseResult = {
        imports: [],
        exports: [],
        classes: [],
        interfaces: [],
        functions: [],
        variables: [],
        typeAliases: []
      };

      // 遍历 AST 收集信息
      const visit = (node: ts.Node) => {
        // 导入语句
        if (ts.isImportDeclaration(node)) {
          const importStatement = this.parseImportDeclaration(node, sourceFile);
          if (importStatement) {
            result.imports.push(importStatement);
          }
        }

        // 导出语句
        if (ts.isExportDeclaration(node) || ts.isExportAssignment(node)) {
          const exportStatement = this.parseExportDeclaration(node, sourceFile);
          if (exportStatement) {
            result.exports.push(exportStatement);
          }
        }

        // 类声明
        if (ts.isClassDeclaration(node) && node.name) {
          const classDecl = this.parseClassDeclaration(node, sourceFile);
          if (classDecl) {
            result.classes.push(classDecl);
          }
        }

        // 接口声明
        if (ts.isInterfaceDeclaration(node)) {
          const interfaceDecl = this.parseInterfaceDeclaration(node, sourceFile);
          if (interfaceDecl) {
            result.interfaces.push(interfaceDecl);
          }
        }

        // 函数声明
        if (ts.isFunctionDeclaration(node) && node.name) {
          const funcDecl = this.parseFunctionDeclaration(node, sourceFile);
          if (funcDecl) {
            result.functions.push(funcDecl);
          }
        }

        // 变量声明
        if (ts.isVariableStatement(node)) {
          const varDecls = this.parseVariableStatement(node, sourceFile);
          result.variables.push(...varDecls);
        }

        // 类型别名
        if (ts.isTypeAliasDeclaration(node)) {
          const typeAlias = this.parseTypeAliasDeclaration(node, sourceFile);
          if (typeAlias) {
            result.typeAliases.push(typeAlias);
          }
        }

        // 继续遍历子节点
        ts.forEachChild(node, visit);
      };

      visit(sourceFile);
      return result;
    } catch (error) {
      console.warn(`解析 TypeScript/JavaScript 文件失败: ${filePath}`, error);
      return {
        imports: [],
        exports: [],
        classes: [],
        interfaces: [],
        functions: [],
        variables: [],
        typeAliases: []
      };
    }
  }

  /**
   * 解析脚本中的导入导出（简化版，用于Vue SFC）
   */
  private parseScriptImportsExports(content: string, filePath: string): { imports: ImportStatement[], exports: ExportStatement[] } {
    // 简化实现：使用正则表达式提取导入导出
    // 实际项目中应该使用TypeScript编译器
    const imports: ImportStatement[] = [];
    const exports: ExportStatement[] = [];

    const lines = content.split('\n');
    lines.forEach((line, index) => {
      const lineNumber = index + 1;

      // 匹配 import 语句
      const importMatch = line.match(/import\s+(?:(?:(\w+)\s*,\s*)?\{([^}]+)\}\s+from\s+|(\w+)\s+from\s+|)\s*['"]([^'"]+)['"]/);
      if (importMatch) {
        const defaultImport = importMatch[1] || importMatch[3];
        const namedImports = importMatch[2];
        const source = importMatch[4];

        const specifiers: ImportSpecifier[] = [];

        if (defaultImport) {
          specifiers.push({
            name: defaultImport,
            isDefault: true
          });
        }

        if (namedImports) {
          namedImports.split(',').forEach(part => {
            const partMatch = part.trim().match(/(\w+)(?:\s+as\s+(\w+))?/);
            if (partMatch) {
              specifiers.push({
                name: partMatch[1],
                alias: partMatch[2],
                isDefault: false
              });
            }
          });
        }

        imports.push({
          source,
          specifiers,
          isTypeOnly: line.includes('import type'),
          line: lineNumber
        });
      }

      // 匹配 export 语句
      if (line.includes('export')) {
        // 简化处理，实际需要更复杂的解析
        exports.push({
          specifiers: [],
          isTypeOnly: line.includes('export type'),
          line: lineNumber
        });
      }
    });

    return { imports, exports };
  }

  /**
   * 解析导入声明（TypeScript AST）
   */
  private parseImportDeclaration(node: ts.ImportDeclaration, sourceFile: ts.SourceFile): ImportStatement | null {
    try {
      const moduleSpecifier = node.moduleSpecifier.getText(sourceFile).replace(/['"]/g, '');
      const specifiers: ImportSpecifier[] = [];

      if (node.importClause) {
        // 默认导入
        if (node.importClause.name) {
          specifiers.push({
            name: node.importClause.name.getText(sourceFile),
            isDefault: true
          });
        }

        // 命名导入
        if (node.importClause.namedBindings && ts.isNamedImports(node.importClause.namedBindings)) {
          node.importClause.namedBindings.elements.forEach(element => {
            specifiers.push({
              name: element.propertyName ? element.propertyName.getText(sourceFile) : element.name.getText(sourceFile),
              alias: element.propertyName ? element.name.getText(sourceFile) : undefined,
              isDefault: false
            });
          });
        }

        // 命名空间导入
        if (node.importClause.namedBindings && ts.isNamespaceImport(node.importClause.namedBindings)) {
          specifiers.push({
            name: node.importClause.namedBindings.name.getText(sourceFile),
            isDefault: false
          });
        }
      }

      return {
        source: moduleSpecifier,
        specifiers,
        isTypeOnly: node.importClause?.isTypeOnly || false,
        line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
      };
    } catch (error) {
      console.warn('解析导入声明失败', error);
      return null;
    }
  }

  /**
   * 解析导出声明（TypeScript AST）
   */
  private parseExportDeclaration(node: ts.Node, sourceFile: ts.SourceFile): ExportStatement | null {
    try {
      // 处理不同类型的导出
      if (ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier) {
          // 重新导出：export { ... } from 'module'
          const source = node.moduleSpecifier.getText(sourceFile).replace(/['"]/g, '');
          const specifiers: ExportSpecifier[] = [];

          if (node.exportClause && ts.isNamedExports(node.exportClause)) {
            node.exportClause.elements.forEach(element => {
              specifiers.push({
                name: element.propertyName ? element.propertyName.getText(sourceFile) : element.name.getText(sourceFile),
                alias: element.propertyName ? element.name.getText(sourceFile) : undefined
              });
            });
          }

          return {
            source,
            specifiers,
            isTypeOnly: node.isTypeOnly || false,
            line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
          };
        } else {
          // 命名导出：export { a, b }
          const specifiers: ExportSpecifier[] = [];

          if (node.exportClause && ts.isNamedExports(node.exportClause)) {
            node.exportClause.elements.forEach(element => {
              specifiers.push({
                name: element.propertyName ? element.propertyName.getText(sourceFile) : element.name.getText(sourceFile),
                alias: element.propertyName ? element.name.getText(sourceFile) : undefined
              });
            });
          }

          return {
            specifiers,
            isTypeOnly: node.isTypeOnly || false,
            line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
          };
        }
      } else if (ts.isExportAssignment(node)) {
        // 默认导出：export default ...
        return {
          specifiers: [{
            name: 'default',
            alias: undefined
          }],
          isTypeOnly: false,
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
        };
      }

      return null;
    } catch (error) {
      console.warn('解析导出声明失败', error);
      return null;
    }
  }

  /**
   * 解析类声明
   */
  private parseClassDeclaration(node: ts.ClassDeclaration, sourceFile: ts.SourceFile): ClassDeclaration | null {
    if (!node.name) return null;

    const decorators: Decorator[] = [];
    const methods: MethodDeclaration[] = [];
    const properties: PropertyDeclaration[] = [];

    // 解析装饰器
    if (ts.canHaveDecorators(node) && ts.getDecorators(node)) {
      ts.getDecorators(node)!.forEach(decorator => {
        decorators.push(this.parseDecorator(decorator as any, sourceFile));
      });
    }

    // 遍历类成员
    node.members.forEach(member => {
      if (ts.isMethodDeclaration(member)) {
        const method = this.parseMethodDeclaration(member, sourceFile);
        if (method) methods.push(method);
      } else if (ts.isPropertyDeclaration(member)) {
        const property = this.parsePropertyDeclaration(member, sourceFile);
        if (property) properties.push(property);
      }
    });

    return {
      name: node.name.getText(sourceFile),
      extends: node.heritageClauses
        ?.filter(clause => clause.token === ts.SyntaxKind.ExtendsKeyword)
        .flatMap(clause => clause.types.map(type => type.getText(sourceFile))).join(',') || '',
      implements: node.heritageClauses
        ?.filter(clause => clause.token === ts.SyntaxKind.ImplementsKeyword)
        .flatMap(clause => clause.types.map(type => type.getText(sourceFile))) || [],
      decorators,
      methods,
      properties,
      lineStart: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      lineEnd: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1
    };
  }

  /**
   * 解析接口声明
   */
  private parseInterfaceDeclaration(node: ts.InterfaceDeclaration, sourceFile: ts.SourceFile): InterfaceDeclaration | null {
    const methods: MethodDeclaration[] = [];
    const properties: PropertyDeclaration[] = [];

    // 遍历接口成员
    node.members.forEach(member => {
      if (ts.isMethodSignature(member)) {
        const method = this.parseMethodSignature(member, sourceFile);
        if (method) methods.push(method);
      } else if (ts.isPropertySignature(member)) {
        const property = this.parsePropertySignature(member, sourceFile);
        if (property) properties.push(property);
      }
    });

    return {
      name: node.name.getText(sourceFile),
      extends: node.heritageClauses
        ?.flatMap(clause => clause.types.map(type => type.getText(sourceFile))) || [],
      properties,
      methods,
      lineStart: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      lineEnd: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1
    };
  }

  /**
   * 解析函数声明
   */
  private parseFunctionDeclaration(node: ts.FunctionDeclaration, sourceFile: ts.SourceFile): FunctionDeclaration | null {
    if (!node.name) return null;

    const decorators: Decorator[] = [];
    const parameters: Parameter[] = [];

    // 解析装饰器
    if (ts.canHaveDecorators(node) && ts.getDecorators(node)) {
      ts.getDecorators(node)!.forEach(decorator => {
        decorators.push(this.parseDecorator(decorator as any, sourceFile));
      });
    }

    // 解析参数
    if (node.parameters) {
      node.parameters.forEach(param => {
        parameters.push({
          name: param.name.getText(sourceFile),
          type: param.type?.getText(sourceFile),
          optional: !!param.questionToken
        });
      });
    }

    return {
      name: node.name.getText(sourceFile),
      parameters,
      returnType: node.type?.getText(sourceFile),
      decorators,
      lineStart: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      lineEnd: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1
    };
  }

  /**
   * 解析变量声明
   */
  private parseVariableStatement(node: ts.VariableStatement, sourceFile: ts.SourceFile): VariableDeclaration[] {
    const declarations: VariableDeclaration[] = [];

    node.declarationList.declarations.forEach(decl => {
      if (ts.isIdentifier(decl.name)) {
        declarations.push({
          name: decl.name.getText(sourceFile),
          type: decl.type?.getText(sourceFile),
          value: decl.initializer?.getText(sourceFile),
          isConst: node.declarationList.flags === ts.NodeFlags.Const,
          line: sourceFile.getLineAndCharacterOfPosition(decl.getStart()).line + 1
        });
      }
    });

    return declarations;
  }

  /**
   * 解析类型别名
   */
  private parseTypeAliasDeclaration(node: ts.TypeAliasDeclaration, sourceFile: ts.SourceFile): TypeAliasDeclaration {
    return {
      name: node.name.getText(sourceFile),
      type: node.type.getText(sourceFile),
      lineStart: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      lineEnd: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1
    };
  }

  /**
   * 解析方法声明
   */
  private parseMethodDeclaration(node: ts.MethodDeclaration, sourceFile: ts.SourceFile): MethodDeclaration | null {
    if (!node.name) return null;

    const decorators: Decorator[] = [];
    const parameters: Parameter[] = [];

    // 解析装饰器
    if (ts.canHaveDecorators(node) && ts.getDecorators(node)) {
      ts.getDecorators(node)!.forEach(decorator => {
        decorators.push(this.parseDecorator(decorator as any, sourceFile));
      });
    }

    // 解析参数
    if (node.parameters) {
      node.parameters.forEach(param => {
        parameters.push({
          name: param.name.getText(sourceFile),
          type: param.type?.getText(sourceFile),
          optional: !!param.questionToken
        });
      });
    }

    return {
      name: node.name.getText(sourceFile),
      parameters,
      returnType: node.type?.getText(sourceFile),
      decorators,
      lineStart: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      lineEnd: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1
    };
  }

  /**
   * 解析方法签名（接口中的方法）
   */
  private parseMethodSignature(node: ts.MethodSignature, sourceFile: ts.SourceFile): MethodDeclaration | null {
    if (!node.name) return null;

    const parameters: Parameter[] = [];

    // 解析参数
    if (node.parameters) {
      node.parameters.forEach(param => {
        parameters.push({
          name: param.name.getText(sourceFile),
          type: param.type?.getText(sourceFile),
          optional: !!param.questionToken
        });
      });
    }

    return {
      name: node.name.getText(sourceFile),
      parameters,
      returnType: node.type?.getText(sourceFile),
      decorators: [],
      lineStart: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      lineEnd: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1
    };
  }

  /**
   * 解析属性声明
   */
  private parsePropertyDeclaration(node: ts.PropertyDeclaration, sourceFile: ts.SourceFile): PropertyDeclaration | null {
    if (!node.name) return null;

    const decorators: Decorator[] = [];

    // 解析装饰器
    if (ts.canHaveDecorators(node) && ts.getDecorators(node)) {
      ts.getDecorators(node)!.forEach(decorator => {
        decorators.push(this.parseDecorator(decorator as any, sourceFile));
      });
    }

    return {
      name: node.name.getText(sourceFile),
      type: node.type?.getText(sourceFile),
      decorators,
      line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
    };
  }

  /**
   * 解析属性签名（接口中的属性）
   */
  private parsePropertySignature(node: ts.PropertySignature, sourceFile: ts.SourceFile): PropertyDeclaration | null {
    if (!node.name) return null;

    return {
      name: node.name.getText(sourceFile),
      type: node.type?.getText(sourceFile),
      decorators: [],
      line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
    };
  }

  /**
   * 解析装饰器
   */
  private parseDecorator(node: ts.Decorator, sourceFile: ts.SourceFile): Decorator {
    const decoratorText = node.getText(sourceFile);
    const nameMatch = decoratorText.match(/@(\w+)/);

    return {
      name: nameMatch ? nameMatch[1] : 'unknown',
      arguments: [],
      line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1
    };
  }

  /**
   * 获取文件类型
   */
  private getFileType(filePath: string): FileScanResult['fileType'] {
    const ext = path.extname(filePath).toLowerCase();

    switch (ext) {
      case '.vue': return 'vue';
      case '.ts': return 'ts';
      case '.js': return 'js';
      case '.tsx': return 'tsx';
      case '.jsx': return 'jsx';
      default: return 'other';
    }
  }

  /**
   * 使用 glob 匹配文件
   */
  private async globFiles(pattern: string): Promise<string[]> {
    console.log(`正在匹配文件: ${pattern}`);
    // 确保使用正斜杠作为路径分隔符，这在Windows上尤其重要
    const normalizedProjectPath = this.config.projectPath!.replace(/\\/g, '/');
    const normalizedPattern = pattern.replace(/\\/g, '/');
    const fullPattern = path.posix.join(normalizedProjectPath, normalizedPattern);
    console.log(`完整匹配模式: ${fullPattern}`);
    try {
      const files = await glob.glob(fullPattern, {
        nodir: true,
        ignore: this.config.exclude.map(exclude => {
          const normalizedExclude = exclude.replace(/\\/g, '/');
          return path.posix.join(normalizedProjectPath, normalizedExclude);
        }),
        absolute: true
      });
      return files;
    } catch (error) {
      throw error;
    }
  }
}