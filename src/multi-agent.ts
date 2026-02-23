// ── Multi-Agent Orchestration ────────────────────────────────────
// Coordinator → Workers (parallel, expert-routed) → Reviewer → Synthesizer.
// Each worker gets an expert role and the optimal AI model for their task.

import { chat } from "./llm.js";
import {
  COORDINATOR_PROMPT,
  WORKER_PROMPT,
  REVIEWER_PROMPT,
  SYNTHESIZER_PROMPT,
} from "./agent-prompts.js";
import { logActivity } from "./dashboard/activity-log.js";
import { getSettings } from "./dashboard/settings.js";
import { isGodModeAuthorized } from "./feature-flags.js";

// ── Types ────────────────────────────────────────────────────────

interface Subtask {
  id: number;
  title: string;
  prompt: string;
  expertRole?: string;   // e.g. "Senior Python Developer"
  model?: string;        // e.g. "deepseek/deepseek-r1:free"
}

interface CoordinatorDecision {
  mode: "solo" | "multi" | "parallel-swarm";
  reasoning: string;
  subtasks: Subtask[];
}

interface ReviewResult {
  approved: boolean;
  score: number;
  feedback: string;
  improvements: string;
}

interface WorkerResult {
  subtask: Subtask;
  output: string;
  review: ReviewResult;
  revisedOutput?: string;
  modelUsed: string;
}

// ── Model Validation ─────────────────────────────────────────────

/**
 * Check if a model is usable given current API keys.
 * Free models are always usable; premium ones require configured keys.
 */
function isModelUsable(modelId: string): boolean {
  const settings = getSettings();

  // Free Groq models — always available
  const groqFree = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "llama-3.1-70b-versatile", "mixtral-8x7b-32768", "gemma2-9b-it"];
  if (groqFree.includes(modelId)) return true;

  // OpenRouter models (free tier) — need openRouter key
  if (modelId.includes("/") && modelId.endsWith(":free")) return !!settings.apiKeys?.openRouter;

  // OpenRouter models (non-free) — need openRouter key
  if (modelId.startsWith("meta-llama/") || modelId.startsWith("google/") || modelId.startsWith("deepseek/") ||
      modelId.startsWith("qwen/") || modelId.startsWith("mistralai/") || modelId.startsWith("cohere/") ||
      modelId.startsWith("microsoft/")) return !!settings.apiKeys?.openRouter;

  // Anthropic models
  if (modelId.startsWith("anthropic/")) return !!(settings.apiKeys?.openRouter || settings.apiKeys?.anthropic);

  // OpenAI models
  if (modelId.startsWith("openai/")) return !!(settings.apiKeys?.openai || settings.apiKeys?.openRouter);

  // Perplexity models
  if (modelId.startsWith("perplexity/")) return !!settings.apiKeys?.perplexity;

  return true; // Default: try it
}

/**
 * Validate and fallback model selection.
 */
function resolveModel(requestedModel?: string): string {
  if (requestedModel && isModelUsable(requestedModel)) {
    return requestedModel;
  }
  // Default fallback (Fast/Free)
  return "llama-3.1-8b-instant";
}

// ── Coordinator ──────────────────────────────────────────────────

/**
 * Ask the Coordinator to analyze a user message, assign expert roles and models.
 */
export async function analyzeTask(userMessage: string): Promise<CoordinatorDecision> {
  console.log("  🧠 Coordinator analyzing task…");

  const response = await chat({
    systemPrompt: COORDINATOR_PROMPT,
    messages: [
      { role: "user", content: userMessage },
    ],
    maxTokens: 1024,
  });

  const text = response.choices[0]?.message?.content ?? "";

  try {
    const jsonStr = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const decision = JSON.parse(jsonStr) as CoordinatorDecision;

    console.log(`  🧠 Decision: ${decision.mode} mode — ${decision.reasoning}`);
    
    // For normal multi mode
    if (decision.mode === "multi") {
      if (!isGodModeAuthorized()) {
        console.warn("  ⚠️ Multi-agent mode requested but 'God Mode' is not authorized. Falling back to solo.");
        return { mode: "solo", reasoning: "Multi-agent requires Quantum Overdrive activation.", subtasks: [] };
      }
      for (const s of decision.subtasks) {
        const model = resolveModel(s.model);
        s.model = model;
        console.log(`  📋 Subtask ${s.id}: "${s.title}" → 🎭 ${s.expertRole || "Generalist"} → 🤖 ${model}`);
      }
    }

    // For parallel-swarm mode (run the same prompt against multiple top-tier models)
    if (decision.mode === "parallel-swarm") {
      if (!isGodModeAuthorized()) {
        console.warn("  ⚠️ Parallel Swarm requested but 'God Mode' is not authorized. Falling back to solo.");
        return { mode: "solo", reasoning: "Parallel Swarm requires Quantum Overdrive activation.", subtasks: [] };
      }
      console.log(`  🌪️  Parallel Swarm Initiated! Sending to multiple models simultaneously...`);
      const defaultSwarm = [
        "anthropic/claude-3.5-sonnet",         // Cline / Claude
        "moonshotai/kimi-k2",                  // Kimi
        "glm-5",                               // Zhipu GLM-5
        "deepseek/deepseek-r1:free",           // Reasoning
        "llama-3.3-70b-versatile"              // Local/Fast Groq fallback
      ];
      
      // Override subtasks to just be exact clones of the user's prompt but targeting different models
      decision.subtasks = defaultSwarm.map((model, idx) => ({
        id: idx + 1,
        title: `Swarm Executor: ${model}`,
        prompt: userMessage,
        expertRole: "AI Specialist",
        model: resolveModel(model)
      }));
    }

    logActivity("system", "internal", `Coordinator: ${decision.mode} mode — ${decision.reasoning}`, {
      subtaskCount: decision.subtasks.length,
    });

    return decision;
  } catch {
    console.log("  🧠 Coordinator defaulted to solo mode (parse failed)");
    return { mode: "solo", reasoning: "Could not parse decision, using solo mode", subtasks: [] };
  }
}

// ── Worker ───────────────────────────────────────────────────────

/**
 * Run a worker agent on a specific subtask using its assigned expert role and model.
 */
async function runWorker(subtask: Subtask, originalRequest: string): Promise<{ output: string; modelUsed: string }> {
  const model = subtask.model || "llama-3.1-8b-instant";
  const role = subtask.expertRole || "AI Specialist";

  console.log(`  👷 Worker ${subtask.id} starting: "${subtask.title}" as ${role} on ${model}`);

  logActivity("system", "internal", `Worker ${subtask.id}: ${role} → ${model} → ${subtask.title}`);

  // Build expert system prompt
  const expertPrompt = `${WORKER_PROMPT}

## Your Expert Role
You are a **${role}**. You bring deep, specialized expertise in this domain.
Approach this task as a world-class ${role} would — with precision, depth, and authoritative knowledge.`;

  const response = await chat({
    systemPrompt: expertPrompt,
    messages: [
      {
        role: "user",
        content: `## Original User Request\n${originalRequest}\n\n## Your Assigned Subtask\n**${subtask.title}**\n\n${subtask.prompt}`,
      },
    ],
    maxTokens: 2048,
  });

  const output = response.choices[0]?.message?.content ?? "(no output)";
  console.log(`  👷 Worker ${subtask.id} (${role}) done (${output.length} chars)`);

  logActivity("system", "internal", `Worker ${subtask.id} complete: ${subtask.title} (${output.length} chars, model: ${model})`);

  return { output, modelUsed: model };
}

// ── Reviewer ─────────────────────────────────────────────────────

async function reviewWork(subtask: Subtask, workerOutput: string): Promise<ReviewResult> {
  console.log(`  🔍 Reviewing Worker ${subtask.id}'s output…`);

  const response = await chat({
    systemPrompt: REVIEWER_PROMPT,
    messages: [
      {
        role: "user",
        content: `## Subtask\n**${subtask.title}** (Expert: ${subtask.expertRole || "Generalist"})\n${subtask.prompt}\n\n## Worker Output\n${workerOutput}\n\nReview this output for accuracy, completeness, expertise quality.`,
      },
    ],
    maxTokens: 1024,
  });

  const text = response.choices[0]?.message?.content ?? "";

  try {
    const jsonStr = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const review = JSON.parse(jsonStr) as ReviewResult;

    const statusEmoji = review.approved ? "✅" : "⚠️";
    console.log(`  🔍 Review ${subtask.id}: ${statusEmoji} Score ${review.score}/10 — ${review.feedback.slice(0, 80)}`);

    logActivity("system", "internal", `Review for Worker ${subtask.id}: ${review.score}/10 — ${review.feedback}`, {
      approved: review.approved,
      score: review.score,
    });

    return review;
  } catch {
    console.log(`  🔍 Review ${subtask.id}: ✅ (parse failed, auto-approved)`);
    return { approved: true, score: 7, feedback: "Auto-approved (review parse failed)", improvements: "" };
  }
}

// ── Revision ─────────────────────────────────────────────────────

async function reviseWork(subtask: Subtask, originalOutput: string, review: ReviewResult): Promise<string> {
  console.log(`  🔄 Revising Worker ${subtask.id}'s output based on feedback…`);

  const role = subtask.expertRole || "AI Specialist";
  const expertPrompt = `${WORKER_PROMPT}\n\n## Your Expert Role\nYou are a **${role}**.`;

  const response = await chat({
    systemPrompt: expertPrompt,
    messages: [
      {
        role: "user",
        content: `Your previous work on this subtask needs improvement.\n\n## Subtask\n**${subtask.title}**: ${subtask.prompt}\n\n## Your Previous Output\n${originalOutput}\n\n## Reviewer Feedback\n${review.feedback}\n\n## Suggested Improvements\n${review.improvements}\n\nPlease revise your output to address this feedback.`,
      },
    ],
    maxTokens: 2048,
  });

  const revised = response.choices[0]?.message?.content ?? originalOutput;
  console.log(`  🔄 Revision for Worker ${subtask.id} done (${revised.length} chars)`);

  logActivity("system", "internal", `Worker ${subtask.id} revised output (${revised.length} chars)`);

  return revised;
}

// ── Synthesizer ──────────────────────────────────────────────────

async function synthesize(originalRequest: string, results: WorkerResult[]): Promise<string> {
  console.log("  ✨ Synthesizer merging results…");

  const workerSummaries = results.map((r) => {
    const output = r.revisedOutput ?? r.output;
    return `### Subtask: ${r.subtask.title}\n**Expert: ${r.subtask.expertRole || "Generalist"}** | Model: ${r.modelUsed} | Review Score: ${r.review.score}/10\n\n${output}`;
  }).join("\n\n---\n\n");

  const response = await chat({
    systemPrompt: SYNTHESIZER_PROMPT,
    messages: [
      {
        role: "user",
        content: `## Original User Request\n${originalRequest}\n\n## Worker Results\n\n${workerSummaries}\n\nSynthesize these into one polished, cohesive response to the user.`,
      },
    ],
    maxTokens: 4096,
  });

  const final = response.choices[0]?.message?.content ?? "(synthesis failed)";
  console.log(`  ✨ Synthesis complete (${final.length} chars)`);

  logActivity("system", "internal", `Synthesizer produced final response (${final.length} chars)`);

  return final;
}

// ── Full Multi-Agent Pipeline ────────────────────────────────────

/**
 * Run the full multi-agent pipeline:
 * Coordinator → Workers (parallel, expert-routed) → Reviewer → (Revision) → Synthesizer
 */
export async function runMultiAgent(userMessage: string): Promise<string> {
  console.log("\n  🤖 Multi-Agent Expert Pipeline Starting…");
  logActivity("system", "internal", "Multi-agent expert pipeline started");

  // Step 1: Coordinator breaks down task, assigns roles and models
  const decision = await analyzeTask(userMessage);

  if (decision.mode === "solo" || decision.subtasks.length === 0) {
    return "";
  }

  // Step 2: Run expert workers in parallel (each with their assigned model)
  console.log(`\n  👷 Running ${decision.subtasks.length} logic instances in parallel…`);
  const workerOutputs = await Promise.all(
    decision.subtasks.map((subtask) => runWorker(subtask, userMessage)),
  );

  // If we are in parallel-swarm mode, we just want to extract the best ideas and synthesize immediately without revisions
  if (decision.mode === "parallel-swarm") {
      console.log(`\n  ✨ Synthesizing Parallel Swarm results…`);
      const finalResponse = await synthesize(userMessage, workerOutputs.map((wo, i) => ({
        subtask: decision.subtasks[i],
        output: wo.output,
        modelUsed: wo.modelUsed,
        review: { approved: true, score: 10, feedback: "Swarm logic", improvements: "" }
      })));
      return finalResponse;
  }

  // Step 3: Review each worker's output
  console.log(`\n  🔍 Reviewing ${decision.subtasks.length} outputs…`);
  const results: WorkerResult[] = [];

  for (let i = 0; i < decision.subtasks.length; i++) {
    const subtask = decision.subtasks[i];
    const { output, modelUsed } = workerOutputs[i];
    const review = await reviewWork(subtask, output);

    const result: WorkerResult = { subtask, output, review, modelUsed };

    // If score is low, request a revision
    if (!review.approved || review.score < 6) {
      result.revisedOutput = await reviseWork(subtask, output, review);
    }

    results.push(result);
  }

  // Step 4: Synthesize
  console.log("\n  ✨ Synthesizing final response…");
  const finalResponse = await synthesize(userMessage, results);

  // Log summary
  const avgScore = results.reduce((sum, r) => sum + r.review.score, 0) / results.length;
  const revisions = results.filter((r) => r.revisedOutput).length;
  const modelsUsed = [...new Set(results.map((r) => r.modelUsed))];
  console.log(`\n  📊 Pipeline complete: ${decision.subtasks.length} subtasks, avg score ${avgScore.toFixed(1)}/10, ${revisions} revision(s), models: ${modelsUsed.join(", ")}`);

  logActivity("system", "internal",
    `Pipeline complete: ${decision.subtasks.length} subtasks, avg ${avgScore.toFixed(1)}/10, ${revisions} revision(s), models: ${modelsUsed.join(", ")}`,
    { subtaskCount: decision.subtasks.length, avgScore, revisions, modelsUsed },
  );

  return finalResponse;
}
