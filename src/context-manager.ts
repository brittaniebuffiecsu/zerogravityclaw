// ── Context Manager ──────────────────────────────────────────────
// Agent Zero-inspired conversation summarization for infinite context.
// Compresses older messages while keeping recent ones intact.

import { chat } from "./llm.js";
import type { ChatCompletionMessageParam } from "./llm.js";
import { addMemory } from "./memory.js";

// ── Configuration ────────────────────────────────────────────────
const MAX_CONTEXT_CHARS = 8000;   // ~2000 tokens (Fits in Groq 6k TPM better)
const KEEP_RECENT_MESSAGES = 4;   // Keep last N messages uncompressed

/**
 * Estimate token count from text (rough: ~4 chars per token).
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Get total character count of all messages.
 */
function totalChars(messages: ChatCompletionMessageParam[]): number {
  return messages.reduce((sum, m) => {
    const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? "");
    return sum + content.length;
  }, 0);
}

/**
 * Summarize older messages into a compressed context block.
 * Keeps the most recent messages intact for immediate context.
 * Extracts durable facts and stores them in vector memory.
 */
export async function summarizeOlderMessages(
  messages: ChatCompletionMessageParam[]
): Promise<ChatCompletionMessageParam[]> {
  // Don't compress if we're under the limit
  if (totalChars(messages) <= MAX_CONTEXT_CHARS || messages.length <= KEEP_RECENT_MESSAGES) {
    return messages;
  }

  // Split: older messages to compress, recent messages to keep
  const cutoff = messages.length - KEEP_RECENT_MESSAGES;
  const olderMessages = messages.slice(0, cutoff);
  const recentMessages = messages.slice(cutoff);

  // Build text from older messages for summarization
  const olderText = olderMessages.map((m) => {
    const role = String(m.role).toUpperCase();
    const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? "");
    return `[${role}]: ${content}`;
  }).join("\n\n");

  try {
    console.log(`  📦 Compressing ${olderMessages.length} older messages (${olderText.length} chars)…`);

    const summaryResponse = await chat({
      systemPrompt: `You are a precise context summarizer. Your job is to compress conversation history into a concise summary that preserves:
1. Key facts, decisions, and outcomes
2. Important user preferences or instructions
3. Tool results and their significance
4. Any unresolved tasks or pending items

Output format:
## Conversation Summary
[Your concise summary here]

## Durable Facts (if any)
- [Fact 1]
- [Fact 2]

Keep the summary under 500 words. Be ruthlessly concise but don't lose critical context.`,
      messages: [{ role: "user", content: `Summarize this conversation history:\n\n${olderText}` }],
      maxTokens: 512,
      lean: true,
    });

    const summary = summaryResponse.choices[0]?.message?.content ?? olderText.slice(0, 1000);

    // Extract durable facts and store in vector memory
    const factsMatch = summary.match(/## Durable Facts.*?\n([\s\S]*?)(?=\n##|$)/);
    if (factsMatch) {
      const facts = factsMatch[1].split("\n").filter((l) => l.trim().startsWith("-"));
      for (const fact of facts.slice(0, 5)) {
        const cleanFact = fact.replace(/^-\s*/, "").trim();
        if (cleanFact.length > 10) {
          await addMemory(cleanFact, "fragments");
        }
      }
    }

    console.log(`  📦 Compressed to ${summary.length} chars (${((1 - summary.length / olderText.length) * 100).toFixed(0)}% reduction)`);

    // Return compressed history + recent messages
    return [
      { role: "system" as const, content: `## Previous Conversation Context (Compressed)\n${summary}` },
      ...recentMessages,
    ];
  } catch (err) {
    console.error("  ⚠️ Context compression failed, truncating instead:", err);
    // Fallback: just keep recent messages
    return recentMessages;
  }
}
