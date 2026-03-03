# RAG Chunk 生成优化方案

## 概述

本文档提供了一系列优化方案，用于解决 RAG Chunk 生成过程中耗时久的问题。这些优化方案从算法改进、并行处理、缓存机制、I/O 优化等多个方面提升性能。

## 1. 进度反馈优化

### 问题描述
当前 `generateRAGChunks` 方法只有一个简单的 spinner，用户无法了解具体卡在哪个步骤。

### 解决方案
为 `generateRAGChunks` 方法添加详细的进度反馈，类似于对 `model` 方法的优化。

```typescript
private async generateRAGChunks(graph: any) {
  const spinner = ora('生成 RAG Chunk...').start();
  
  try {
    const startTime = Date.now();
    console.log(`开始生成 RAG Chunk，图谱包含 ${graph.nodes.length} 个节点, ${graph.flows.length} 个流程`);
    
    const generator = new ChunkGenerator(this.config.rag);
    const chunks = await generator.generate(graph);
    
    const endTime = Date.now();
    console.log(`RAG Chunk 生成完成: ${chunks.length} 个 chunk (耗时: ${endTime - startTime}ms)`);
    
    // 保存 chunks
    console.log('保存 RAG Chunks...');
    const saveStartTime = Date.now();
    await this.saveRAGChunks(chunks);
    const saveEndTime = Date.now();
    console.log(`RAG Chunks 保存完成 (耗时: ${saveEndTime - saveStartTime}ms)`);
    
    spinner.succeed(`RAG Chunk 生成完成: ${chunks.length} 个 chunk`);
    return chunks;
  } catch (error) {
    spinner.fail('RAG Chunk 生成失败');
    throw error;
  }
}
```

## 2. 相似度计算优化

### 问题描述
`findSimilarChunks` 方法使用嵌套循环比较所有 chunk，时间复杂度为 O(n²)，对大量数据性能较差。

### 解决方案
使用更高效的相似度计算算法，如基于索引的预筛选和向量化计算。

```typescript
/**
 * 优化后的相似度计算 - 使用索引预筛选
 */
private findSimilarChunks(chunk: RAGChunk, allChunks: RAGChunk[]): RAGChunk[] {
  // 1. 构建索引（在实际应用中应该预先构建）
  const typeIndex = new Map<string, RAGChunk[]>();
  const domainIndex = new Map<string, RAGChunk[]>();
  const keywordIndex = new Map<string, RAGChunk[]>();
  
  allChunks.forEach(c => {
    // 按类型索引
    if (!typeIndex.has(c.type)) {
      typeIndex.set(c.type, []);
    }
    typeIndex.get(c.type)!.push(c);
    
    // 按业务域索引
    c.metadata.businessDomains.forEach(domain => {
      if (!domainIndex.has(domain)) {
        domainIndex.set(domain, []);
      }
      domainIndex.get(domain)!.push(c);
    });
    
    // 按关键词索引
    c.metadata.keywords.forEach(keyword => {
      if (!keywordIndex.has(keyword)) {
        keywordIndex.set(keyword, []);
      }
      keywordIndex.get(keyword)!.push(c);
    });
  });
  
  // 2. 使用索引快速筛选候选 chunk
  const candidates = new Set<RAGChunk>();
  
  // 相同类型的 chunk
  const sameTypeChunks = typeIndex.get(chunk.type) || [];
  sameTypeChunks.forEach(c => candidates.add(c));
  
  // 相同业务域的 chunk
  chunk.metadata.businessDomains.forEach(domain => {
    const sameDomainChunks = domainIndex.get(domain) || [];
    sameDomainChunks.forEach(c => candidates.add(c));
  });
  
  // 共享关键词的 chunk
  chunk.metadata.keywords.forEach(keyword => {
    const sameKeywordChunks = keywordIndex.get(keyword) || [];
    sameKeywordChunks.forEach(c => candidates.add(c));
  });
  
  // 3. 只对候选 chunk 计算相似度
  const similar: Array<{ chunk: RAGChunk; score: number }> = [];
  
  candidates.forEach(otherChunk => {
    if (otherChunk.id === chunk.id) {
      return;
    }
    
    let score = 0;
    
    // 相同类型的 chunk 更相似
    if (otherChunk.type === chunk.type) {
      score += 0.3;
    }
    
    // 相同业务域的 chunk 更相似
    const commonDomains = chunk.metadata.businessDomains.filter(domain =>
      otherChunk.metadata.businessDomains.includes(domain)
    );
    score += commonDomains.length * 0.2;
    
    // 共享关键词的 chunk 更相似
    const commonKeywords = chunk.metadata.keywords.filter(keyword =>
      otherChunk.metadata.keywords.includes(keyword)
    );
    score += commonKeywords.length * 0.1;
    
    if (score > 0.2) { // 相似度阈值
      similar.push({ chunk: otherChunk, score });
    }
  });
  
  // 按相似度排序，返回前5个
  return similar
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(item => item.chunk);
}
```

## 3. 并行处理优化

### 问题描述
当前处理是串行的，可以利用并行处理提高性能。

### 解决方案
使用 Promise.all 和 Worker 线程进行并行处理。

```typescript
/**
 * 并行生成组件级 chunk
 */
private async generateComponentChunks(graph: CodeGraph): Promise<RAGChunk[]> {
  const componentNodes = graph.nodes.filter(node => node.type === 'component');
  console.log(`  生成组件级 chunk: ${componentNodes.length} 个组件`);
  
  // 将组件分批处理
  const batchSize = 10; // 每批处理10个组件
  const batches: CodeNode[][] = [];
  
  for (let i = 0; i < componentNodes.length; i += batchSize) {
    batches.push(componentNodes.slice(i, i + batchSize));
  }
  
  // 并行处理每批
  const results: RAGChunk[][] = [];
  for (let i = 0; i < batches.length; i++) {
    console.log(`    处理批次 ${i + 1}/${batches.length} (${batches[i].length} 个组件)`);
    const batchChunks = await Promise.all(
      batches[i].map(node => Promise.resolve(this.createComponentChunk(node, graph)))
    );
    results.push(batchChunks);
  }
  
  // 合并结果
  return results.flat();
}
```

## 4. 嵌入向量生成优化

### 问题描述
当前为每个 chunk 生成 512 维向量，且使用随机值填充，效率不高。

### 解决方案
1. 降低嵌入向量维度
2. 使用更高效的向量生成方法
3. 考虑使用预训练模型或外部 API

```typescript
/**
 * 优化后的嵌入向量生成
 */
private generateEmbeddings(chunks: RAGChunk[], graph: CodeGraph): void {
  console.log('  生成 Embedding...');
  
  // 使用更低的维度，如 128 或 256
  const dimension = Math.min(this.config.embedding.dimension, 256);
  
  chunks.forEach((chunk, index) => {
    if (index % 100 === 0) {
      console.log(`    生成嵌入向量 ${index + 1}/${chunks.length}`);
    }
    
    // 使用更高效的向量生成方法
    const embedding = this.generateOptimizedEmbedding(chunk, dimension);
    
    // 存储 Embedding
    chunk.metadata.embedding = embedding;
    chunk.metadata.embeddingModel = 'graph-injected-optimized';
    chunk.metadata.embeddingTimestamp = new Date().toISOString();
  });
}

/**
 * 优化的嵌入向量生成方法
 */
private generateOptimizedEmbedding(chunk: RAGChunk, dimension: number): number[] {
  const embedding = new Array(dimension).fill(0);
  const content = chunk.content;
  
  // 1. 基于内容的哈希特征（更确定性）
  const contentHash = this.simpleHash(content);
  embedding[0] = (contentHash % 1000) / 1000;
  
  // 2. 类型编码
  const typeEncodings: Record<string, number> = {
    'component': 0.1,
    'api': 0.2,
    'store': 0.3,
    'flow': 0.4
  };
  embedding[1] = typeEncodings[chunk.type] || 0;
  
  // 3. 业务域编码
  if (chunk.metadata.businessDomains.length > 0) {
    const domainIndex = Object.values(BusinessDomain).indexOf(chunk.metadata.businessDomains[0]);
    embedding[2] = domainIndex / Object.values(BusinessDomain).length;
  }
  
  // 4. 基于关键词的特征
  const keywordHash = chunk.metadata.keywords.reduce((hash, keyword) => {
    return hash + this.simpleHash(keyword);
  }, 0);
  embedding[3] = (keywordHash % 1000) / 1000;
  
  // 5. 基于大小的特征
  embedding[4] = Math.min(chunk.metadata.size / 5000, 1);
  
  // 6. 使用伪随机序列（基于内容哈希作为种子）
  const seed = contentHash;
  let random = this.seededRandom(seed);
  for (let i = 5; i < dimension; i++) {
    embedding[i] = random() * 0.1;
  }
  
  return embedding;
}

/**
 * 简单哈希函数
 */
private simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // 转换为32位整数
  }
  return Math.abs(hash);
}

/**
 * 基于种子的伪随机数生成器
 */
private seededRandom(seed: number): () => number {
  let m = 0x80000000; // 2**31
  let a = 1103515245;
  let c = 12345;
  let state = seed ? seed : Math.floor(Math.random() * (m - 1));
  
  return function() {
    state = (a * state + c) % m;
    return state / (m - 1);
  };
}
```

## 5. I/O 操作优化

### 问题描述
当前将每个 chunk 保存为单独的 JSON 文件，大量写入操作可能导致 I/O 瓶颈。

### 解决方案
1. 批量写入操作
2. 使用流式写入
3. 考虑使用数据库存储

```typescript
/**
 * 优化后的 RAG Chunks 保存方法
 */
private async saveRAGChunks(chunks: any[]): Promise<void> {
  const chunksPath = path.join(this.outputPath, 'rag-chunks');
  await fs.ensureDir(chunksPath);
  
  console.log(`保存 ${chunks.length} 个 RAG Chunks...`);
  
  // 按类型分组
  const typeGroups: Record<string, any[]> = {};
  chunks.forEach(chunk => {
    const type = chunk.type;
    if (!typeGroups[type]) {
      typeGroups[type] = [];
    }
    typeGroups[type].push(chunk);
  });
  
  // 并行保存不同类型的 chunks
  const savePromises = Object.entries(typeGroups).map(async ([type, typeChunks]) => {
    console.log(`  保存 ${type} 类型 chunks (${typeChunks.length} 个)`);
    
    const typeDir = path.join(chunksPath, type);
    await fs.ensureDir(typeDir);
    
    // 批量写入 - 将多个 chunks 合并到一个文件中
    const batchSize = 50; // 每批50个chunks
    const batches: any[][] = [];
    
    for (let i = 0; i < typeChunks.length; i += batchSize) {
      batches.push(typeChunks.slice(i, i + batchSize));
    }
    
    // 并行保存每批
    const batchPromises = batches.map(async (batch, batchIndex) => {
      const batchPath = path.join(typeDir, `batch-${batchIndex}.json`);
      await fs.writeJSON(batchPath, batch, { spaces: 2 });
      return batch.length;
    });
    
    const batchCounts = await Promise.all(batchPromises);
    const totalSaved = batchCounts.reduce((sum, count) => sum + count, 0);
    
    console.log(`  ${type} 类型 chunks 保存完成: ${totalSaved} 个`);
    return totalSaved;
  });
  
  const savedCounts = await Promise.all(savePromises);
  const totalSaved = savedCounts.reduce((sum, count) => sum + count, 0);
  
  // 保存元数据索引
  const metadata = {
    totalChunks: chunks.length,
    totalSaved,
    typeDistribution: Object.fromEntries(
      Object.entries(typeGroups).map(([type, typeChunks]) => [type, typeChunks.length])
    ),
    generatedAt: new Date().toISOString(),
    batched: true
  };
  
  const metadataPath = path.join(chunksPath, 'metadata.json');
  await fs.writeJSON(metadataPath, metadata, { spaces: 2 });
  
  console.log(`所有 RAG Chunks 保存完成: ${totalSaved} 个`);
}
```

## 6. 缓存机制优化

### 问题描述
重复运行时没有有效利用缓存，导致重复计算。

### 解决方案
实现多级缓存机制。

```typescript
/**
 * 带缓存的 Chunk 生成器
 */
export class CachedChunkGenerator extends ChunkGenerator {
  private cachePath: string;
  private cache: Map<string, any> = new Map();
  
  constructor(config: ChunkGeneratorConfig, outputPath: string) {
    super(config);
    this.cachePath = path.join(outputPath, '.chunk-cache');
    this.loadCache();
  }
  
  /**
   * 加载缓存
   */
  private async loadCache(): Promise<void> {
    try {
      if (await fs.pathExists(this.cachePath)) {
        const cacheData = await fs.readJSON(this.cachePath);
        this.cache = new Map(Object.entries(cacheData));
        console.log(`加载了 ${this.cache.size} 条缓存记录`);
      }
    } catch (error) {
      console.warn('加载缓存失败:', error);
    }
  }
  
  /**
   * 保存缓存
   */
  private async saveCache(): Promise<void> {
    try {
      const cacheData = Object.fromEntries(this.cache);
      await fs.writeJSON(this.cachePath, cacheData, { spaces: 2 });
    } catch (error) {
      console.warn('保存缓存失败:', error);
    }
  }
  
  /**
   * 生成带缓存的组件 chunk
   */
  private createCachedComponentChunk(node: CodeNode, graph: CodeGraph): RAGChunk {
    const cacheKey = `component:${node.id}:${this.getNodeHash(node)}`;
    
    // 检查缓存
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }
    
    // 生成新的 chunk
    const chunk = this.createComponentChunk(node, graph);
    
    // 存入缓存
    this.cache.set(cacheKey, chunk);
    
    return chunk;
  }
  
  /**
   * 获取节点哈希值（用于检测变更）
   */
  private getNodeHash(node: CodeNode): string {
    const content = `${node.id}:${node.name}:${node.filePath}:${node.dependencies.join(',')}:${node.keywords.join(',')}`;
    return this.simpleHash(content).toString();
  }
  
  /**
   * 简单哈希函数
   */
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
  
  /**
   * 生成所有 RAG Chunk（带缓存）
   */
  async generate(graph: CodeGraph): Promise<RAGChunk[]> {
    console.log('开始生成 RAG Chunk（带缓存）...');
    
    const chunks: RAGChunk[] = [];
    
    // 生成组件级 chunk
    if (this.config.chunkTypes.includes('component')) {
      const componentChunks = this.generateCachedComponentChunks(graph);
      chunks.push(...componentChunks);
    }
    
    // ... 其他类型的 chunk 生成
    
    // 生成 chunk 关系
    this.generateChunkRelations(chunks, graph);
    
    // 生成 Embedding
    if (this.config.embedding.injectGraphContext) {
      this.generateEmbeddings(chunks, graph);
    }
    
    // 保存缓存
    await this.saveCache();
    
    console.log(`RAG Chunk 生成完成: ${chunks.length} 个 chunk`);
    return chunks;
  }
}
```

## 7. 配置优化

### 问题描述
当前配置参数可能导致不必要的计算量。

### 解决方案
提供性能优化配置选项。

```json
{
  "rag": {
    "chunkTypes": ["component", "api", "store", "flow"],
    "chunkSize": {
      "component": 1000,
      "api": 800,
      "store": 1200,
      "flow": 2000
    },
    "embedding": {
      "dimension": 256,
      "injectGraphContext": true,
      "includeRelations": true,
      "useOptimizedGenerator": true
    },
    "metadata": {
      "includeDependencies": true,
      "includeBusinessDomain": true,
      "includeKeywords": true,
      "maxKeywords": 10
    },
    "performance": {
      "enableCaching": true,
      "batchSize": 50,
      "parallelProcessing": true,
      "maxConcurrency": 4,
      "useBatchedIO": true,
      "similarityThreshold": 0.2,
      "maxSimilarChunks": 5
    }
  }
}
```

## 8. 内存优化

### 问题描述
处理大型项目时可能导致内存占用过高。

### 解决方案
实现流式处理和内存回收。

```typescript
/**
 * 流式 Chunk 生成器
 */
export class StreamingChunkGenerator extends ChunkGenerator {
  private maxMemoryUsage: number; // 最大内存使用量（MB）
  
  constructor(config: ChunkGeneratorConfig, maxMemoryUsage: number = 1024) {
    super(config);
    this.maxMemoryUsage = maxMemoryUsage;
  }
  
  /**
   * 流式生成 RAG Chunk
   */
  async *generateStream(graph: CodeGraph): AsyncGenerator<RAGChunk> {
    console.log('开始流式生成 RAG Chunk...');
    
    // 生成组件级 chunk
    if (this.config.chunkTypes.includes('component')) {
      const componentNodes = graph.nodes.filter(node => node.type === 'component');
      console.log(`  生成组件级 chunk: ${componentNodes.length} 个组件`);
      
      for (const node of componentNodes) {
        // 检查内存使用
        if (this.getMemoryUsage() > this.maxMemoryUsage) {
          console.log('内存使用过高，执行垃圾回收...');
          if (global.gc) {
            global.gc();
          }
        }
        
        yield this.createComponentChunk(node, graph);
      }
    }
    
    // ... 其他类型的 chunk 生成
  }
  
  /**
   * 获取当前内存使用量（MB）
   */
  private getMemoryUsage(): number {
    const usage = process.memoryUsage();
    return usage.heapUsed / 1024 / 1024;
  }
  
  /**
   * 批量处理流式生成的 chunk
   */
  async processBatched(chunks: AsyncGenerator<RAGChunk>, batchSize: number = 100): Promise<RAGChunk[]> {
    const allChunks: RAGChunk[] = [];
    let batch: RAGChunk[] = [];
    
    for await (const chunk of chunks) {
      batch.push(chunk);
      
      if (batch.length >= batchSize) {
        // 处理当前批次
        this.processBatch(batch);
        allChunks.push(...batch);
        batch = [];
        
        // 强制垃圾回收
        if (global.gc) {
          global.gc();
        }
      }
    }
    
    // 处理最后一批
    if (batch.length > 0) {
      this.processBatch(batch);
      allChunks.push(...batch);
    }
    
    return allChunks;
  }
  
  /**
   * 处理单个批次
   */
  private processBatch(batch: RAGChunk[]): void {
    // 生成 chunk 关系
    // this.generateChunkRelations(batch, graph);
    
    // 生成 Embedding
    // if (this.config.embedding.injectGraphContext) {
    //   this.generateEmbeddings(batch, graph);
    // }
  }
}
```

## 9. 实施建议

### 优先级排序
1. **高优先级**：进度反馈优化、相似度计算优化、I/O 操作优化
2. **中优先级**：并行处理优化、嵌入向量生成优化、配置优化
3. **低优先级**：缓存机制优化、内存优化

### 实施步骤
1. 首先实施进度反馈优化，提供更好的用户体验
2. 然后优化相似度计算和 I/O 操作，解决主要性能瓶颈
3. 最后考虑并行处理和缓存机制，进一步提升性能

### 性能监控
建议添加性能监控代码，记录各个步骤的耗时：

```typescript
class PerformanceMonitor {
  private timers: Map<string, number> = new Map();
  
  start(label: string): void {
    this.timers.set(label, Date.now());
  }
  
  end(label: string): number {
    const startTime = this.timers.get(label);
    if (!startTime) return 0;
    
    const duration = Date.now() - startTime;
    console.log(`${label}: ${duration}ms`);
    this.timers.delete(label);
    
    return duration;
  }
  
  measureMemory(label: string): void {
    const usage = process.memoryUsage();
    console.log(`${label} 内存使用: ${(usage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
  }
}
```

通过实施这些优化方案，RAG Chunk 生成的性能应该能得到显著提升，特别是在处理大型项目时。