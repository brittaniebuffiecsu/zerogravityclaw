// ── Agent Loop ───────────────────────────────────────────────────
// Core agentic loop with multi-agent orchestration, self-correction,
// context compression, and semantic memory recall.
// Inspired by Agent Zero's autonomous retry and learning patterns.

import { chat } from "./llm.js";
import { executeTool, getToolDefinitionsForCurrentPlan } from "./tools/index.js";
import { config } from "./config.js";
import { analyzeTask, requiresCollectiveWorkflow, runMultiAgent } from "./multi-agent.js";
import { logActivity } from "./dashboard/activity-log.js";
import { getMemoryContext, addMemory } from "./memory.js";
import { summarizeOlderMessages } from "./context-manager.js";
import { CAPABILITIES } from "./feature-flags.js";
import {
  buildEliteRolePrompt,
  recordEliteAgentLearning,
  recordEliteAgentRun,
  suggestEliteMembersForMessage,
} from "./elite-agent-team.js";
import { getControlCenterState } from "./dashboard/control-center.js";
import { errorMessage, logWarning } from "./errors.js";
import { proposalRegistry } from "./proposals.js";
import { snapshotManager } from "./safety/snapshot.js";
import { getNextMostPowerfulFreeModel, getRouterPressure } from "./llm/router.js";
import type { ChatCompletionMessageParam } from "./llm.js";

function enforcePublicReleaseReview(userMessage: string, response: string): string {
  const publishIntent = /\b(publish|public|post|upload|release|tweet|linkedin|youtube|press)\b/i.test(userMessage);
  if (!publishIntent) return response;

  const riskyMarkers = [
    /\bdefam(at|e|ory)\b/i,
    /\bprivacy violation\b/i,
    /\billegal\b/i,
    /\bwithout consent\b/i,
    /\bhate speech\b/i,
    /\bharass(ment)?\b/i,
    /\bdoxx/i,
  ];

  const hasRisk = riskyMarkers.some((pattern) => pattern.test(response));
  if (!hasRisk) return response;

  return [
    "⏸️ PUBLICATION REVIEW REQUIRED",
    "Potential legal/professional risk detected for public publishing.",
    "Review this draft and reply with one of:",
    "- `RESUME_APPROVED` (publish as-is)",
    "- `MODIFY_PLAN` (revise safely)",
    "- `TERMINATE_ACTION` (cancel publishing task)",
    "",
    "Draft Preview:",
    response,
  ].join("\n");
}

/**
 * Run the agent for a single user message.
 * Automatically decides between solo and multi-agent mode.
 * Returns the final text response.
 */
export async function runAgent(userMessage: string, systemInstruction?: string, proposalId?: string): Promise<string> {
  // Step 0: Check if global agent is paused
  const controls = getControlCenterState().agentControls;
  if (controls.isPaused) {
    return "⏸️ ZGC is currently paused. Please resume via dashboard or /resume to continue.";
  }

  const routerPressure = getRouterPressure();
  const freeFallbackAvailable = getNextMostPowerfulFreeModel(config.model, { avoidCurrentProvider: true }) || getNextMostPowerfulFreeModel(config.model);
  if (routerPressure.rateLimitEmergency) {
    const waitSeconds = Math.max(15, Math.ceil(routerPressure.suggestedPauseMs / 1000));
    logActivity("system", "internal", "Router pressure guard activated; skipping heavy agent execution.", {
      reason: routerPressure.reason,
      cooldownModels: routerPressure.cooldownModels,
      waitSeconds,
      freeFallbackAvailable: freeFallbackAvailable || "",
    });
    if (!freeFallbackAvailable) {
      return (
        `⚠️ ZGC entered conservation mode to prevent crash loops while providers are rate-limited.\n\n` +
        `No alternate free model is currently available. Please retry in ~${waitSeconds}s.`
      );
    }
  }

  // Step 1: Ask the Coordinator if this needs multi-agent
  let decision: Awaited<ReturnType<typeof analyzeTask>>;
  if (routerPressure.rateLimitEmergency) {
    decision = { mode: "solo", reasoning: "Router pressure active; forcing solo execution.", subtasks: [] };
  } else {
    try {
      decision = await analyzeTask(userMessage);
    } catch (error: any) {
      const message = String(error?.message || error || "unknown error");
      logActivity("error", "internal", `Coordinator analysis failed; falling back to solo mode: ${message.slice(0, 200)}`);
      decision = { mode: "solo", reasoning: "Coordinator analysis failed; fallback to solo mode.", subtasks: [] };
    }
  }
  const forceCollective = requiresCollectiveWorkflow(userMessage);
  
  // Step 1.5: Check if subagents are paused
  if (controls.subagentsPaused && (decision.mode === "multi" || forceCollective)) {
    console.log("👥 Subagents paused, falling back to solo agent flow.");
  }
  
  const specialistHints = suggestEliteMembersForMessage(userMessage, 2);
  const leadSpecialist = specialistHints[0];

  if (!routerPressure.rateLimitEmergency && !controls.subagentsPaused && ((decision.mode === "multi" && decision.subtasks.length > 0) || forceCollective)) {
    // Complex task → delegate to multi-agent pipeline
    logActivity("system", "internal", `Multi-agent mode activated (${decision.subtasks.length} subtasks)`);
    const multiResult = await runMultiAgent(userMessage, decision);
    return enforcePublicReleaseReview(userMessage, multiResult);
  }

  const specialistInstruction = leadSpecialist
    ? `${buildEliteRolePrompt(leadSpecialist.name)}\nIf the request spans multiple domains, autonomously delegate with call_subordinate where useful.`
    : "";
  const combinedInstruction = [systemInstruction, specialistInstruction].filter(Boolean).join("\n\n");

  // Simple task → solo agent loop (existing behavior)
  const result = await runSoloAgent(userMessage, combinedInstruction || undefined, proposalId);
  if (leadSpecialist) {
    recordEliteAgentRun(leadSpecialist.name);
    recordEliteAgentLearning(leadSpecialist.name, [
      `Solo route selected for "${userMessage.slice(0, 90)}" after intent prediction.`,
      `Recent result preview: ${result.replace(/\s+/g, " ").slice(0, 180)}`,
    ]);
  }
  return enforcePublicReleaseReview(userMessage, result);
}

/**
 * Solo agent loop with self-correction and context compression.
 * LLM → tool calls → results → (self-correct if error) → LLM → … → final text.
 */
export async function runSoloAgent(userMessage: string, systemInstruction?: string, proposalId?: string): Promise<string> {
  const controls = getControlCenterState().agentControls;
  if (controls.isPaused) {
    return "⏸️ Agent loop is currently paused.";
  }
  const toolDefinitions = getToolDefinitionsForCurrentPlan();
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

    if (!response) throw new Error("Failed to get response after retries.");

    const choice = response.choices[0];
    const message = choice.message;

    // If the model didn't request any tool calls, we're done
    if (!message.tool_calls || message.tool_calls.length === 0) {
      const finalText = message.content ?? "";
      console.log(`  ✅ Agent finished after ${iteration + 1} iteration(s)`);

      // ── Auto-memorize successful solution chains (Phase 18) ──
      if (toolChain.length > 0) {
        const solutionSummary = `Solved "${userMessage.slice(0, 100)}" using: ${toolChain.join(" → ")}`;
        await addMemory(solutionSummary, "solutions").catch((error) =>
          logWarning("agent", `Failed to store solution memory: ${errorMessage(error)}`),
        );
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
      let argsError: string | null = null;
      try {
        args = argsStr ? JSON.parse(argsStr) : {};
      } catch (error) {
        argsError = errorMessage(error);
        logWarning("agent", `Invalid arguments for tool "${name}": ${argsError}`);
      }

      const result = argsError
        ? `Error: Could not parse the arguments for "${name}" (${argsError}). Call the tool again with valid JSON arguments.`
        : await executeTool(name, args, proposalId);
      console.log(`  📋 ${name} → ${result.slice(0, 100)}${result.length > 100 ? "…" : ""}`);

      logActivity("tool_call", "internal", `${name}(${argsStr ?? "{}"})`, { tool: name });
      logActivity("tool_result", "internal", result, { tool: name });

      if (result.startsWith("⏸️")) {
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });
        return result;
      }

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
You are a highly specialized ${role} deployed by the primary agent, Tiffanie.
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
    const proposal = proposalRegistry.propose({
      type: "self_improvement",
      category: "code",
      description: "Autonomous Self-Improvement Cycle: Reviewing intelligence and updating skills.",
      impact: "Potentially modifies src/ directory to add new capabilities or tools.",
      action: {
        type: "callback",
        target: "runAgent",
        params: { 
          message: "Initiate autonomous CSV intelligence review and self-improvement sequence.",
          instruction 
        }
      }
    });

    // Note: The actual execution happens once the proposal is approved.
    // For Trial Phase, the runAgent call within executeProposal will need to handle snapshots.
    console.log(`🤖 [God Mode] Self-improvement proposal created: ${proposal.id}`);
  } catch (err) {
    console.error("Autonomous self-improvement cycle failed to propose:", err);
  }
}
