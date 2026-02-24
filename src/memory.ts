// ── Memory System ────────────────────────────────────────────────
// Hybrid memory: flat-file (human-readable) + vector DB (semantic recall).
// Inspired by Agent Zero's fragment/solution/fact memory architecture.

import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";
import { vectorMemory, type MemoryCategory } from "./vector-memory.js";
import { getPrimaryAgentDisplayName } from "./identity.js";

const DATA_DIR = join(process.cwd(), "data");
const MEMORY_FILE = join(DATA_DIR, "memory.md");
const DAILY_LOG_DIR = join(DATA_DIR, "logs");
const PRIMARY_AGENT_NAME = getPrimaryAgentDisplayName();

// Ensure directories exist
function ensureDirs(): void {
  mkdirSync(DATA_DIR, { recursive: true });
  mkdirSync(DAILY_LOG_DIR, { recursive: true });
}

// ── Long-Term Memory ─────────────────────────────────────────────

/**
 * Load the flat-file memory (human-readable backup).
 */
export function loadMemory(): string {
  ensureDirs();
  if (!existsSync(MEMORY_FILE)) {
    writeFileSync(MEMORY_FILE, `# ${PRIMARY_AGENT_NAME} Memory\n\n_No memories stored yet._\n`, "utf-8");
  }
  return readFileSync(MEMORY_FILE, "utf-8");
}

/**
 * Dual-write: append to flat file AND insert into vector memory.
 */
export async function addMemory(entry: string, category: MemoryCategory = "facts"): Promise<string> {
  ensureDirs();
  const timestamp = new Date().toISOString();
  const line = `\n- [${timestamp}] [${category}] ${entry}`;
  appendFileSync(MEMORY_FILE, line, "utf-8");

  // Also store in vector DB for semantic recall
  const id = await vectorMemory.addMemory(entry, category);
  return id;
}

/**
 * Semantic recall: query vector memory for the most relevant memories.
 * Replaces the old "dump last 2000 chars" approach.
 */
export async function getMemoryContext(query?: string): Promise<string> {
  if (!query) {
    // Fallback to flat-file if no query provided
    const content = loadMemory();
    if (content.includes("No memories stored yet")) return "";
    const trimmed = content.length > 2000 ? "…" + content.slice(-2000) : content;
    return `\n\n## Your Memory\nThings you remember from past conversations:\n${trimmed}`;
  }

  try {
    const memories = await vectorMemory.recall(query, 8);
    if (memories.length === 0) return "";

    const memoryLines = memories.map((m) => {
      const icon = m.category === "solutions" ? "💡" : m.category === "fragments" ? "💬" : "📌";
      return `- ${icon} [${m.category}] ${m.text} (relevance: ${(m.score * 100).toFixed(0)}%)`;
    });

    return `\n\n## Recalled Memories (Semantic Search)\n${memoryLines.join("\n")}`;
  } catch (err) {
    console.error("  ⚠️ Vector memory recall failed, falling back to flat-file:", err);
    const content = loadMemory();
    if (content.includes("No memories stored yet")) return "";
    const trimmed = content.length > 2000 ? "…" + content.slice(-2000) : content;
    return `\n\n## Your Memory\n${trimmed}`;
  }
}

/**
 * Query vector memory directly (used by the memory tool).
 */
export async function queryMemory(query: string, topK: number = 5, category?: MemoryCategory) {
  return vectorMemory.recall(query, topK, category);
}

/**
 * Forget a specific memory by ID.
 */
export async function forgetMemory(id: string): Promise<boolean> {
  return vectorMemory.forget(id);
}

/**
 * Get memory statistics.
 */
export async function getMemoryStats() {
  return vectorMemory.getStats();
}

// ── Daily Logs ───────────────────────────────────────────────────

function getTodayLogPath(): string {
  const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  return join(DAILY_LOG_DIR, `${date}.md`);
}

/**
 * Log a conversation exchange to today's daily log.
 */
export function logConversation(userMessage: string, agentResponse: string): void {
  ensureDirs();
  const logPath = getTodayLogPath();
  const time = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  let content = "";
  if (!existsSync(logPath)) {
    const date = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    content += `# Daily Log — ${date}\n\n`;
  }

  content += `## ${time}\n`;
  content += `**User**: ${userMessage.slice(0, 500)}\n\n`;
  content += `**${PRIMARY_AGENT_NAME}**: ${agentResponse.slice(0, 500)}\n\n---\n\n`;

  appendFileSync(logPath, content, "utf-8");
}

/**
 * Get recent daily log context (today) for the system prompt.
 */
export function getRecentLogContext(): string {
  ensureDirs();
  const today = getTodayLogPath();

  let context = "";
  if (existsSync(today)) {
    const content = readFileSync(today, "utf-8");
    const trimmed = content.length > 1500 ? "…" + content.slice(-1500) : content;
    context += `\n\n## Today's Conversations\n${trimmed}`;
  }

  return context;
}
