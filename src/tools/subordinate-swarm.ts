// ── Subordinate Agent Swarm ────────────────────────────────────────
// Spawns multiple subordinate AI agents to handle multiple subtasks
// concurrently in parallel.

import { runSoloAgent, runAgent } from "../agent.js";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// Track recursion depth to prevent infinite spawning
let currentDepth = 0;
const MAX_DEPTH = 3;

export const subordinateSwarmDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "subordinate_swarm",
    description:
      "Spawn a swarm of subordinate AI agents to handle multiple subtasks concurrently in parallel. Use this when you have independent tasks that can be worked on at the same time by different agents. Returns combined results from all agents. Maximum recursion depth: 3.",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          description: "An array of independent tasks to delegate to the swarm. Each task will be handled by a separate agent.",
          items: {
            type: "object",
            properties: {
              task: {
                type: "string",
                description: "The specific task to delegate to this subordinate agent.",
              },
              context: {
                type: "string",
                description: "Optional additional context or instructions for this subordinate.",
              },
              role: {
                type: "string",
                description: "Optional specialist persona for this subordinate.",
              },
            },
            required: ["task"],
          },
        },
        use_multi_agent: {
          type: "boolean",
          description: "If true, run full multi-agent orchestration for each subordinate task instead of solo agents.",
        },
      },
      required: ["tasks"],
    },
  },
};

export async function executeSubordinateSwarm(args: Record<string, unknown>): Promise<string> {
  const tasks = Array.isArray(args.tasks) ? args.tasks : [];
  const explicitUseMulti = typeof args.use_multi_agent === "boolean" ? args.use_multi_agent : false;

  if (tasks.length === 0) {
    return "Error: No tasks provided for the subordinate swarm.";
  }

  if (currentDepth >= MAX_DEPTH) {
    return `⚠️ Maximum subordinate depth (${MAX_DEPTH}) reached. Cannot spawn more subordinates. Handle this task directly.`;
  }

  currentDepth++;
  console.log(`  🤖 Spawning subordinate swarm with ${tasks.length} agents (depth: ${currentDepth}/${MAX_DEPTH})…`);

  try {
    const promises = tasks.map(async (taskObj, index) => {
      try {
        const task = String(taskObj.task ?? "");
        if (!task) return `Agent ${index + 1}: No task description provided.`;

        const context = String(taskObj.context ?? "");
        const role = String(taskObj.role ?? "").trim();
        const specialistLine = role ? `Primary specialist role: ${role}.` : "";

        const systemInstruction = [
          "You are a subordinate AI agent. Your parent agent delegated this task to you as part of a swarm.",
          "You have access to all tools and should complete the delegated task thoroughly.",
          specialistLine,
          context,
        ].filter(Boolean).join(" ");

        const result = explicitUseMulti
          ? await runAgent(task, systemInstruction)
          : await runSoloAgent(task, systemInstruction);

        return `--- Agent ${index + 1} Report ---\nTask: ${task}\nResult:\n${result}\n`;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return `--- Agent ${index + 1} Error ---\nTask: ${taskObj.task}\nFailed: ${message}\n`;
      }
    });

    const results = await Promise.all(promises);
    console.log(`  🤖 Subordinate swarm (depth ${currentDepth}) completed.`);
    return `📋 Subordinate Swarm Combined Report:\n\n${results.join("\n")}`;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return `❌ Subordinate swarm failed: ${message}`;
  } finally {
    currentDepth--;
  }
}
