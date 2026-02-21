// ── Subordinate Agent Spawning ────────────────────────────────────
// Agent Zero-inspired: any agent can dynamically spawn child agents
// for subtask delegation, creating a recursive hierarchy.

import { runSoloAgent } from "../agent.js";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// Track recursion depth to prevent infinite spawning
let currentDepth = 0;
const MAX_DEPTH = 3;

export const callSubordinateDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "call_subordinate",
    description:
      "Spawn a fresh subordinate AI agent to handle a subtask. The subordinate gets its own clean context and all available tools. Use this to delegate complex sub-problems, research tasks, or multi-step operations. The subordinate's response is returned to you. Maximum recursion depth: 3.",
    parameters: {
      type: "object",
      properties: {
        task: {
          type: "string",
          description: "The task to delegate to the subordinate agent. Be specific and detailed.",
        },
        context: {
          type: "string",
          description:
            "Optional additional context or instructions for the subordinate (e.g., 'Focus on Python code', 'Be concise').",
        },
      },
      required: ["task"],
    },
  },
};

export async function callSubordinate(args: Record<string, unknown>): Promise<string> {
  const task = String(args.task ?? "");
  const context = String(args.context ?? "");

  if (!task) return "Error: No task provided for the subordinate.";

  if (currentDepth >= MAX_DEPTH) {
    return `⚠️ Maximum subordinate depth (${MAX_DEPTH}) reached. Cannot spawn more subordinates. Handle this task directly.`;
  }

  currentDepth++;
  console.log(`  🤖 Spawning subordinate agent (depth: ${currentDepth}/${MAX_DEPTH})…`);

  try {
    const systemInstruction = context
      ? `You are a subordinate AI agent. Your parent agent delegated this task to you. You have access to all tools. ${context}`
      : `You are a subordinate AI agent. Your parent agent delegated this task to you. You have access to all tools. Complete the task and provide a clear, detailed response.`;

    const result = await runSoloAgent(task, systemInstruction);

    console.log(`  🤖 Subordinate (depth ${currentDepth}) completed (${result.length} chars)`);
    return `📋 Subordinate Agent Report:\n${result}`;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return `❌ Subordinate agent failed: ${message}`;
  } finally {
    currentDepth--;
  }
}
