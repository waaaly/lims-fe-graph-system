import * as fs from 'fs-extra';
import * as path from 'path';
import { RAGChunk } from '../types';

/**
 * 优化后的 RAG Chunk 保存器
 */
export class OptimizedRAGSaver {
  private outputPath: string;
  private batchSize: number;
  private enableBatchedIO: boolean;

  constructor(outputPath: string, options: {
    batchSize?: number;
    enableBatchedIO?: boolean;
  } = {}) {
    this.outputPath = outputPath;
    this.batchSize = options.batchSize || 50;
    this.enableBatchedIO = options.enableBatchedIO !== false; // 默认启用
  }

  /**
   * 保存 RAG Chunks（优化版）
   */
  async saveRAGChunks(chunks: RAGChunk[]): Promise<void> {
    const startTime = Date.now();
    console.log(`保存 ${chunks.length} 个 RAG Chunks...`);
    
    const chunksPath = path.join(this.outputPath, 'rag-chunks');
    await fs.ensureDir(chunksPath);
    
    // 按类型分组
    const typeGroups: Record<string, RAGChunk[]> = {};
    chunks.forEach(chunk => {
      const type = chunk.type;
      if (!typeGroups[type]) {
        typeGroups[type] = [];
      }
      typeGroups[type].push(chunk);
    });
    
    if (this.enableBatchedIO) {
      await this.saveWithBatchedIO(typeGroups, chunksPath);
    } else {
      await this.saveWithIndividualFiles(typeGroups, chunksPath);
    }
    
    // 保存元数据索引
    await this.saveMetadata(chunks, typeGroups, chunksPath);
    
    const endTime = Date.now();
    console.log(`所有 RAG Chunks 保存完成 (耗时: ${endTime - startTime}ms)`);
  }

  /**
   * 使用批量 I/O 保存 chunks
   */
  private async saveWithBatchedIO(typeGroups: Record<string, RAGChunk[]>, chunksPath: string): Promise<void> {
    console.log('使用批量 I/O 模式保存 chunks...');
    
    // 并行保存不同类型的 chunks
    const savePromises = Object.entries(typeGroups).map(async ([type, typeChunks]) => {
      console.log(`  保存 ${type} 类型 chunks (${typeChunks.length} 个)`);
      
      const typeDir = path.join(chunksPath, type);
      await fs.ensureDir(typeDir);
      
      // 批量写入 - 将多个 chunks 合并到一个文件中
      const batches: RAGChunk[][] = [];
      
      for (let i = 0; i < typeChunks.length; i += this.batchSize) {
        batches.push(typeChunks.slice(i, i + this.batchSize));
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
    
    console.log(`批量 I/O 保存完成: ${totalSaved} 个 chunks`);
  }

  /**
   * 使用单独文件保存 chunks（原始方法）
   */
  private async saveWithIndividualFiles(typeGroups: Record<string, RAGChunk[]>, chunksPath: string): Promise<void> {
    console.log('使用单独文件模式保存 chunks...');
    
    // 按类型分组保存
    const savePromises = Object.entries(typeGroups).map(async ([type, typeChunks]) => {
      console.log(`  保存 ${type} 类型 chunks (${typeChunks.length} 个)`);
      
      const typeDir = path.join(chunksPath, type);
      await fs.ensureDir(typeDir);
      
      // 保存每个 chunk
      const chunkPromises = typeChunks.map(async chunk => {
        const chunkPath = path.join(typeDir, `${chunk.id}.json`);
        await fs.writeJSON(chunkPath, chunk, { spaces: 2 });
      });
      
      await Promise.all(chunkPromises);
      return typeChunks.length;
    });
    
    const savedCounts = await Promise.all(savePromises);
    const totalSaved = savedCounts.reduce((sum, count) => sum + count, 0);
    
    console.log(`单独文件保存完成: ${totalSaved} 个 chunks`);
  }

  /**
   * 保存元数据
   */
  private async saveMetadata(chunks: RAGChunk[], typeGroups: Record<string, RAGChunk[]>, chunksPath: string): Promise<void> {
    const metadata = {
      totalChunks: chunks.length,
      typeDistribution: Object.fromEntries(
        Object.entries(typeGroups).map(([type, typeChunks]) => [type, typeChunks.length])
      ),
      generatedAt: new Date().toISOString(),
      batched: this.enableBatchedIO,
      batchSize: this.enableBatchedIO ? this.batchSize : 1
    };
    
    const metadataPath = path.join(chunksPath, 'metadata.json');
    await fs.writeJSON(metadataPath, metadata, { spaces: 2 });
  }

  /**
   * 生成 chunk 索引（优化版）
   */
  generateChunkIndex(chunks: RAGChunk[]): any {
    const startTime = Date.now();
    console.log('生成 chunk 索引...');
    
    const index = {
      totalChunks: chunks.length,
      byType: {} as Record<string, number>,
      byBusinessDomain: {} as Record<string, number>,
      avgSize: 0,
      maxSize: 0,
      minSize: Infinity,
      sizeDistribution: {
        small: 0,    // < 500
        medium: 0,   // 500-1000
        large: 0,    // 1000-2000
        xlarge: 0    // > 2000
      }
    };
    
    let totalSize = 0;
    
    // 使用 Map 提高查找效率
    const domainCount = new Map<string, number>();
    const typeCount = new Map<string, number>();
    
    chunks.forEach(chunk => {
      // 按类型统计
      const currentTypeCount = typeCount.get(chunk.type) || 0;
      typeCount.set(chunk.type, currentTypeCount + 1);
      
      // 按业务域统计
      chunk.metadata.businessDomains.forEach(domain => {
        const currentDomainCount = domainCount.get(domain) || 0;
        domainCount.set(domain, currentDomainCount + 1);
      });
      
      // 大小统计
      const size = chunk.metadata.size;
      totalSize += size;
      index.maxSize = Math.max(index.maxSize, size);
      index.minSize = Math.min(index.minSize, size);
      
      // 大小分布统计
      if (size < 500) {
        index.sizeDistribution.small++;
      } else if (size < 1000) {
        index.sizeDistribution.medium++;
      } else if (size < 2000) {
        index.sizeDistribution.large++;
      } else {
        index.sizeDistribution.xlarge++;
      }
    });
    
    // 转换 Map 为对象
    index.byType = Object.fromEntries(typeCount);
    index.byBusinessDomain = Object.fromEntries(domainCount);
    
    if (chunks.length > 0) {
      index.avgSize = totalSize / chunks.length;
    } else {
      index.minSize = 0;
    }
    
    const endTime = Date.now();
    console.log(`chunk 索引生成完成 (耗时: ${endTime - startTime}ms)`);
    
    return index;
  }

  /**
   * 保存 chunk 索引
   */
  async saveChunkIndex(index: any): Promise<void> {
    const indexPath = path.join(this.outputPath, 'rag-chunks', 'index.json');
    await fs.writeJSON(indexPath, index, { spaces: 2 });
    console.log('chunk 索引已保存');
  }
}