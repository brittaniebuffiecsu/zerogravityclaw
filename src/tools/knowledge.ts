// ── Knowledge Base with Document RAG ─────────────────────────────
// Agent Zero-inspired: ingest documents, chunk, embed, and query them.
// Supports .md, .txt, .csv, .json files.

import { readFileSync, readdirSync, mkdirSync, existsSync } from "fs";
import { join, extname, basename } from "path";
import { vectorMemory, type MemoryCategory } from "../vector-memory.js";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

const KNOWLEDGE_DIR = join(process.cwd(), "data", "knowledge");

// ── Document Chunking ────────────────────────────────────────────

function chunkText(text: string, chunkSize: number = 500, overlap: number = 50): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    start += chunkSize - overlap;
  }

  return chunks;
}

/**
 * Read and parse a file based on its extension.
 */
function readDocument(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  const raw = readFileSync(filePath, "utf-8");

  switch (ext) {
    case ".json":
      try {
        return JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        return raw;
      }
    case ".csv":
      // Convert CSV rows to readable text
      return raw.split("\n").map((row, i) => `Row ${i}: ${row}`).join("\n");
    case ".md":
    case ".txt":
    case ".html":
    default:
      return raw;
  }
}

// ── Ingest Function ──────────────────────────────────────────────

async function ingestDocument(filePath: string): Promise<number> {
  const content = readDocument(filePath);
  const chunks = chunkText(content);
  const fileName = basename(filePath);

  let ingested = 0;
  for (const chunk of chunks) {
    const text = `[${fileName}] ${chunk}`;
    await vectorMemory.addMemory(text, "facts");
    ingested++;
  }

  return ingested;
}

// ── Tool Definition ──────────────────────────────────────────────

export const knowledgeToolDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "knowledge_tool",
    description:
      "Manage the knowledge base. Ingest documents (markdown, text, CSV, JSON) for RAG queries, search the knowledge base, or list available documents. Place files in data/knowledge/ directory.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["ingest", "query", "list", "ingest_all"],
          description:
            "Action: 'ingest' = add a specific file, 'query' = semantic search, 'list' = show available docs, 'ingest_all' = ingest all files in knowledge dir",
        },
        text: {
          type: "string",
          description:
            "For 'ingest': filename in data/knowledge/. For 'query': the search question.",
        },
      },
      required: ["action"],
    },
  },
};

export async function knowledgeTool(args: Record<string, unknown>): Promise<string> {
  const action = String(args.action ?? "");
  const text = String(args.text ?? "");

  mkdirSync(KNOWLEDGE_DIR, { recursive: true });

  switch (action) {
    case "list": {
      if (!existsSync(KNOWLEDGE_DIR)) return "Knowledge directory is empty.";
      const files = readdirSync(KNOWLEDGE_DIR).filter(
        (f) => [".md", ".txt", ".csv", ".json", ".html"].includes(extname(f).toLowerCase())
      );
      if (files.length === 0) return "No documents found in data/knowledge/.";
      return `📚 Available documents (${files.length}):\n${files.map((f) => `  • ${f}`).join("\n")}`;
    }

    case "ingest": {
      if (!text) return "Error: Provide a filename to ingest.";
      const filePath = join(KNOWLEDGE_DIR, text);
      if (!existsSync(filePath)) return `Error: File not found: ${text}`;
      const chunks = await ingestDocument(filePath);
      return `✅ Ingested "${text}" into knowledge base (${chunks} chunks)`;
    }

    case "ingest_all": {
      if (!existsSync(KNOWLEDGE_DIR)) return "Knowledge directory is empty.";
      const files = readdirSync(KNOWLEDGE_DIR).filter(
        (f) => [".md", ".txt", ".csv", ".json", ".html"].includes(extname(f).toLowerCase())
      );
      if (files.length === 0) return "No documents found to ingest.";

      let totalChunks = 0;
      for (const file of files) {
        const chunks = await ingestDocument(join(KNOWLEDGE_DIR, file));
        totalChunks += chunks;
      }
      return `✅ Ingested ${files.length} documents (${totalChunks} total chunks)`;
    }

    case "query": {
      if (!text) return "Error: Provide a search query.";
      const results = await vectorMemory.recall(text, 5, "facts");
      if (results.length === 0) return "No relevant knowledge found.";

      const lines = results.map(
        (r, i) => `${i + 1}. ${r.text.slice(0, 200)} (relevance: ${(r.score * 100).toFixed(0)}%)`
      );
      return `📚 Knowledge Results:\n${lines.join("\n")}`;
    }

    default:
      return `Unknown action: "${action}". Use: ingest, query, list, or ingest_all.`;
  }
}
