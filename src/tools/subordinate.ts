// ── Subordinate Agent Spawning ────────────────────────────────────
// Agent Zero-inspired: any agent can dynamically spawn child agents
// for subtask delegation, creating a recursive hierarchy.

import { runSoloAgent } from "../agent.js";
import { runAgent } from "../agent.js";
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
        role: {
          type: "string",
          description: "Optional specialist persona for the subordinate (e.g., 'UX Product Design Director').",
        },
        team_size: {
          type: "number",
          description: "Optional number of helper specialists this subordinate should spawn internally for this task.",
        },
        specialists: {
          type: "array",
          description: "Optional list of specialist role names the subordinate should include in its internal team.",
          items: { type: "string" },
        },
        use_multi_agent: {
          type: "boolean",
          description: "If true, run full multi-agent orchestration for the subordinate task.",
        },
      },
      required: ["task"],
    },
  },
};

export async function callSubordinate(args: Record<string, unknown>): Promise<string> {
  const task = String(args.task ?? "");
  const context = String(args.context ?? "");
  const role = String(args.role ?? "").trim();
  const teamSizeRaw = Number(args.team_size ?? 0);
  const teamSize = Number.isFinite(teamSizeRaw) ? Math.max(0, Math.min(8, Math.round(teamSizeRaw))) : 0;
  const specialists = Array.isArray(args.specialists)
    ? args.specialists.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 8)
    : [];
  const explicitUseMulti = typeof args.use_multi_agent === "boolean" ? args.use_multi_agent : undefined;

  if (!task) return "Error: No task provided for the subordinate.";

  if (currentDepth >= MAX_DEPTH) {
    return `⚠️ Maximum subordinate depth (${MAX_DEPTH}) reached. Cannot spawn more subordinates. Handle this task directly.`;
  }

  currentDepth++;
  console.log(`  🤖 Spawning subordinate agent (depth: ${currentDepth}/${MAX_DEPTH})…`);

  try {
    const specialistLine = role ? `Primary specialist role: ${role}.` : "";
    const teamLine = teamSize > 0 ? `Spawn up to ${teamSize} internal helper specialists when useful.` : "";
    const specialistListLine = specialists.length
      ? `Preferred helper specialist roles: ${specialists.join(", ")}.`
      : "";

    const systemInstruction = [
      "You are a subordinate AI agent. Your parent agent delegated this task to you.",
      "You have access to all tools and should complete the delegated task thoroughly.",
      specialistLine,
      teamLine,
      specialistListLine,
      context,
    ].filter(Boolean).join(" ");

    const useMultiAgent = explicitUseMulti ?? (teamSize > 1 || specialists.length > 0);
    const result = useMultiAgent
      ? await runAgent(task, systemInstruction)
      : await runSoloAgent(task, systemInstruction);

    console.log(`  🤖 Subordinate (depth ${currentDepth}) completed (${result.length} chars)`);
    return `📋 Subordinate Agent Report:\n${result}`;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return `❌ Subordinate agent failed: ${message}`;
  } finally {
    currentDepth--;
  }
}
