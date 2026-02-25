// ── Enhanced Memory Tool ─────────────────────────────────────────
// Agent Zero-inspired memory tool with save, query, forget, and stats.
// Replaces the simple save_memory tool.

import { addMemory, queryMemory, forgetMemory, getMemoryStats } from "../memory.js";
import type { MemoryCategory } from "../vector-memory.js";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

export const memoryToolDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "memory_tool",
    description:
      "Manage your persistent memory. You can save facts/solutions/fragments, query memories semantically, forget specific entries, or check memory stats. Use this to remember important information across conversations.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["save", "query", "forget", "stats"],
          description:
            "Action to perform: 'save' = store a new memory, 'query' = search memories semantically, 'forget' = delete a memory by ID, 'stats' = show memory statistics",
        },
        text: {
          type: "string",
          description:
            "For 'save': the fact/info to remember. For 'query': the search query. For 'forget': the memory ID to delete.",
        },
        category: {
          type: "string",
          enum: ["facts", "solutions", "fragments", "conversation"],
          description:
            "Memory category. 'facts' = user preferences/info, 'solutions' = successful tool chains/approaches, 'fragments'/'conversation' = conversation snippets. Defaults to 'facts'.",
        },
      },
      required: ["action"],
    },
  },
};

function normalizeMemoryCategory(value: unknown): MemoryCategory {
  const raw = String(value || "").trim().toLowerCase();
  if (raw === "solutions") return "solutions";
  if (raw === "fragments" || raw === "conversation") return "fragments";
  return "facts";
}

export async function memoryTool(args: Record<string, unknown>): Promise<string> {
  const action = String(args.action ?? "");
  const text = String(args.text ?? "");
  const category = normalizeMemoryCategory(args.category);

  switch (action) {
    case "save": {
      if (!text) return "Error: No text provided to save.";
      const id = await addMemory(text, category);
      return `✅ Saved to ${category} memory (ID: ${id}): "${text}"`;
    }

    case "query": {
      if (!text) return "Error: No search query provided.";
      const results = await queryMemory(text, 5, category !== "facts" ? category : undefined);
      if (results.length === 0) return "No relevant memories found.";

      const lines = results.map(
        (r, i) =>
          `${i + 1}. [${r.category}] ${r.text} (relevance: ${(r.score * 100).toFixed(0)}%, ID: ${r.id})`
      );
      return `🧠 Found ${results.length} relevant memories:\n${lines.join("\n")}`;
    }

    case "forget": {
      if (!text) return "Error: No memory ID provided.";
      const success = await forgetMemory(text);
      return success ? `✅ Memory ${text} forgotten.` : `❌ Memory ${text} not found.`;
    }

    case "stats": {
      const stats = await getMemoryStats();
      const lines = Object.entries(stats).map(([cat, count]) => `  • ${cat}: ${count} entries`);
      return `🧠 Memory Stats:\n${lines.join("\n")}`;
    }

    default:
      return `Unknown action: "${action}". Use: save, query, forget, or stats.`;
  }
}
