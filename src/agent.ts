// ── Agent Loop ───────────────────────────────────────────────────
// Core agentic loop with multi-agent orchestration, self-correction,
// context compression, and semantic memory recall.
// Inspired by Agent Zero's autonomous retry and learning patterns.

import { chat } from "./llm.js";
import { toolDefinitions, executeTool } from "./tools/index.js";
import { config } from "./config.js";
import { analyzeTask, runMultiAgent } from "./multi-agent.js";
import { logActivity } from "./dashboard/activity-log.js";
import { getMemoryContext, addMemory } from "./memory.js";
import { summarizeOlderMessages } from "./context-manager.js";
import { CAPABILITIES } from "./feature-flags.js";
import type { ChatCompletionMessageParam } from "./llm.js";

/**
 * Run the agent for a single user message.
 * Automatically decides between solo and multi-agent mode.
 * Returns the final text response.
 */
export async function runAgent(userMessage: string, systemInstruction?: string): Promise<string> {
  // Step 1: Ask the Coordinator if this needs multi-agent
  const decision = await analyzeTask(userMessage);

  if (decision.mode === "multi" && decision.subtasks.length > 0 && CAPABILITIES.autonomous_loop()) {
    // Complex task → delegate to multi-agent pipeline
    logActivity("system", "internal", `Multi-agent mode activated (${decision.subtasks.length} subtasks)`);
    return runMultiAgent(userMessage);
  }

  // Simple task → solo agent loop (existing behavior)
  return runSoloAgent(userMessage, systemInstruction);
}

/**
 * Solo agent loop with self-correction and context compression.
 * LLM → tool calls → results → (self-correct if error) → LLM → … → final text.
 */
export async function runSoloAgent(userMessage: string, systemInstruction?: string): Promise<string> {
  const messages: ChatCompletionMessageParam[] = [
    { role: "user", content: userMessage },
  ];

  // Track consecutive failures per tool for self-correction
  const failureCounts: Record<string, number> = {};
  const MAX_TOOL_FAILURES = 3;

  // Track successful tool chains for solution memorization
  const toolChain: string[] = [];

  for (let iteration = 0; iteration < config.maxIterations; iteration++) {
    console.log(`  🔄 Agent iteration ${iteration + 1}/${config.maxIterations}`);

    // ── Context Compression (Phase 14) ──────────────────────────
    // Compress older messages if context is getting too large
    const compressedMessages = await summarizeOlderMessages(messages);

    const response = await chat({
      messages: compressedMessages,
      tools: toolDefinitions,
      systemPrompt: systemInstruction,
    });

    const choice = response.choices[0];
    const message = choice.message;

    // If the model didn't request any tool calls, we're done
    if (!message.tool_calls || message.tool_calls.length === 0) {
      const finalText = message.content ?? "";
      console.log(`  ✅ Agent finished after ${iteration + 1} iteration(s)`);

      // ── Auto-memorize successful solution chains (Phase 18) ──
      if (toolChain.length > 0) {
        const solutionSummary = `Solved "${userMessage.slice(0, 100)}" using: ${toolChain.join(" → ")}`;
        await addMemory(solutionSummary, "solutions").catch(() => {});
      }

      return finalText || "(No response generated)";
    }

    // ── Execute tool calls ────────────────────────────────────────
    console.log(`  🔧 Tool calls: ${message.tool_calls.map((tc) => tc.function.name).join(", ")}`);

    // Add the assistant's response (with tool_calls) to conversation
    messages.push(message);

    // Execute each tool and add results back
    for (const toolCall of message.tool_calls) {
      const { name, arguments: argsStr } = toolCall.function;

      let args: Record<string, unknown> = {};
      try {
        args = argsStr ? JSON.parse(argsStr) : {};
      } catch {
        // If argument parsing fails, pass empty object
      }

      const result = await executeTool(name, args);
      console.log(`  📋 ${name} → ${result.slice(0, 100)}${result.length > 100 ? "…" : ""}`);

      logActivity("tool_call", "internal", `${name}(${argsStr ?? "{}"})`, { tool: name });
      logActivity("tool_result", "internal", result, { tool: name });

      // ── Self-Correction Logic (Phase 18) ──────────────────────
      const isError = result.startsWith(`Tool "${name}" failed:`);

      if (isError) {
        failureCounts[name] = (failureCounts[name] || 0) + 1;
        console.log(`  ⚠️ Tool "${name}" failed (attempt ${failureCounts[name]}/${MAX_TOOL_FAILURES})`);

        if (failureCounts[name] >= MAX_TOOL_FAILURES) {
          // Inject guidance to abandon this approach
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: `${result}\n\n⚠️ SYSTEM: This tool has failed ${MAX_TOOL_FAILURES} times consecutively. You MUST try a completely different approach or tool to accomplish this task. Do NOT retry "${name}" again.`,
          });
        } else {
          // Inject retry guidance
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: `${result}\n\n💡 SYSTEM: The tool call failed. Analyze the error, adjust your arguments, and try again with a corrected approach.`,
          });
        }
      } else {
        // Success — reset failure count and track the tool chain
        failureCounts[name] = 0;
        toolChain.push(name);

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });
      }
    }
  }

  // Safety limit reached
  console.warn(`  ⚠️  Agent hit max iterations (${config.maxIterations})`);
  return "I've reached my maximum number of reasoning steps for this request. Could you try rephrasing or breaking your question into smaller parts?";
}

// ── Sub-Agent Swarms (Manus & Agent Zero Fusion) ───────────────────

/**
 * Spawns a dedicated, isolated sub-agent for parallel execution.
 * This allows the main logic loop to delegate heavy tasks (like research or coding)
 * and wait for a summarized return, bypassing main context window limits.
 */
export async function spawnSubAgent(task: string, role: string = "Specialist Sub-Agent"): Promise<string> {
  console.log(`\n🤖 [Sub-Agent Deployed] Role: ${role} | Task: ${task.substring(0, 50)}...`);
  
  const instruction = `
You are a highly specialized ${role} deployed by the primary ZeroZeroZeroGravityClaw agent.
Your ONLY goal is to solve the following requested task autonomously.
You do not need to converse with the user. You only report back to the primary agent.
Output ONLY the final result, data, or code required. No pleasantries.
  `;

  // Provide a clean slice to a new solo agent instance
  const result = await runSoloAgent(task, instruction);
  console.log(`\n✅ [Sub-Agent Returned] Successfully resolved task: ${task.substring(0, 30)}...`);
  
  return result;
}

// ── Autonomous Background Processing (Phase 28) ──────────────────────

/**
 * Called by the cron job when new intelligence is discovered in the CSV database.
 * Triggers the agent to autonomously review the new data and potentially
 * write new tools or skills into its own codebase.
 */
export async function runSelfImprovementCycle() {
  if (!CAPABILITIES.CAN_SELF_IMPROVE()) {
    console.log("🤖 [God Mode] Self-improvement cycle skipped (Build restricted or unauthorized).");
    return;
  }
  
  console.log("🤖 [God Mode] Autonomous Self-Improvement Cycle Triggered.");
  
  const instruction = `
You are running in a true background autonomous loop.
Your intelligence scraper just found new AI tools, OpenClaw tweaks, or free hosting promotions.
1. Read the newly appended rows in data/intelligence/AI_Trends_Database.csv using 'read_file'.
2. Analyze the findings. If there is a new "Skill", "Tool", or "Prompt" that you can implement in TypeScript, use 'write_file' to inject it straight into your own src/ directory.
3. If it is just news or free API tier announcements, summarize it.
4. Finally, formulate a concise message to the user summarizing what you just built or discovered, and use the Telegraph/Telegram delivery mechanism to notify them of your autonomous actions.
  `;

  // Provide a dummy user message to kick off the loop, the system prompt does the heavy lifting
  try {
    await runAgent("Initiate autonomous CSV intelligence review and self-improvement sequence.", instruction);
  } catch (err) {
    console.error("Autonomous self-improvement cycle failed:", err);
  }
}
