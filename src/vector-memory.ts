// ── Vector Memory System ─────────────────────────────────────────
// Agent Zero-inspired persistent vector memory with semantic recall.
// Uses vectra LocalIndex for fast local vector search.
// Embeddings are generated via a lightweight local hash-projection.

import { LocalIndex } from "vectra";
import { join } from "path";
import { mkdirSync, existsSync } from "fs";
import type { QueryResult, MetadataTypes } from "vectra";

const DATA_DIR = join(process.cwd(), "data");
const VECTRA_DIR = join(DATA_DIR, "vectra");

// ── Lightweight Local Embeddings ────────────────────────────────
// Instead of requiring an external API, we use a deterministic
// hash-projection to create 384-dimensional vectors from text.
// This gives us "good enough" semantic similarity for memory recall
// without any API cost or network dependency.

const EMBEDDING_DIM = 384;

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return hash;
}

/**
 * Generate a local embedding vector from text.
 * Uses overlapping n-gram hashing projected into a fixed-dimension space.
 */
function localEmbed(text: string): number[] {
  const vec = new Float32Array(EMBEDDING_DIM).fill(0);
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const words = normalized.split(/\s+/).filter(Boolean);

  // Unigrams
  for (const word of words) {
    const idx = Math.abs(hashCode(word)) % EMBEDDING_DIM;
    vec[idx] += 1;
  }

  // Bigrams for richer semantics
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = words[i] + " " + words[i + 1];
    const idx = Math.abs(hashCode(bigram)) % EMBEDDING_DIM;
    vec[idx] += 0.7;
  }

  // Trigrams
  for (let i = 0; i < words.length - 2; i++) {
    const trigram = words[i] + " " + words[i + 1] + " " + words[i + 2];
    const idx = Math.abs(hashCode(trigram)) % EMBEDDING_DIM;
    vec[idx] += 0.5;
  }

  // L2 normalize
  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  const result: number[] = [];
  for (let i = 0; i < EMBEDDING_DIM; i++) result.push(vec[i] / norm);

  return result;
}

// ── Memory Categories ───────────────────────────────────────────

export type MemoryCategory = "fragments" | "solutions" | "facts";

interface MemoryMetadata extends Record<string, MetadataTypes> {
  text: string;
  category: string;
  timestamp: string;
}

// ── Vector Memory Class ─────────────────────────────────────────

class VectorMemory {
  private indexes: Record<MemoryCategory, LocalIndex> = {} as any;
  private initialized = false;

  private async ensureInit(): Promise<void> {
    if (this.initialized) return;

    mkdirSync(VECTRA_DIR, { recursive: true });

    const categories: MemoryCategory[] = ["fragments", "solutions", "facts"];
    for (const cat of categories) {
      const indexPath = join(VECTRA_DIR, cat);
      mkdirSync(indexPath, { recursive: true });
      this.indexes[cat] = new LocalIndex(indexPath);

      if (!await this.indexes[cat].isIndexCreated()) {
        await this.indexes[cat].createIndex();
      }
    }

    this.initialized = true;
  }

  /**
   * Store a memory entry with its vector embedding.
   */
  async addMemory(text: string, category: MemoryCategory = "facts"): Promise<string> {
    await this.ensureInit();
    const vector = localEmbed(text);
    const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    await this.indexes[category].insertItem({
      id,
      vector,
      metadata: {
        text,
        category,
        timestamp: new Date().toISOString(),
      } as MemoryMetadata,
    });

    return id;
  }

  /**
   * Semantic search across one or all memory categories.
   * Returns the top-K most relevant memories.
   */
  async recall(query: string, topK: number = 5, category?: MemoryCategory): Promise<Array<{ id: string; text: string; score: number; category: string }>> {
    await this.ensureInit();
    const vector = localEmbed(query);
    const results: Array<{ id: string; text: string; score: number; category: string }> = [];

    const categoriesToSearch: MemoryCategory[] = category ? [category] : ["fragments", "solutions", "facts"];

    for (const cat of categoriesToSearch) {
      const items: QueryResult<MemoryMetadata>[] = await (this.indexes[cat] as any).queryItems(vector, topK);
      for (const item of items) {
        if (item.score > 0.1) { // Minimum similarity threshold
          results.push({
            id: item.item.id,
            text: String(item.item.metadata.text),
            score: item.score,
            category: cat,
          });
        }
      }
    }

    // Sort by score descending and take top K
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }

  /**
   * Delete a specific memory by ID.
   */
  async forget(id: string): Promise<boolean> {
    await this.ensureInit();
    for (const cat of Object.values(this.indexes)) {
      try {
        const item = await cat.getItem(id);
        if (item) {
          await cat.deleteItem(id);
          return true;
        }
      } catch {
        // Item not in this index, try next
      }
    }
    return false;
  }

  /**
   * Get all memory stats.
   */
  async getStats(): Promise<Record<string, number>> {
    await this.ensureInit();
    const stats: Record<string, number> = {};
    for (const [cat, index] of Object.entries(this.indexes)) {
      try {
        const indexStats = await index.getIndexStats();
        stats[cat] = indexStats?.items ?? 0;
      } catch {
        stats[cat] = 0;
      }
    }
    return stats;
  }
}

// Singleton instance
export const vectorMemory = new VectorMemory();
