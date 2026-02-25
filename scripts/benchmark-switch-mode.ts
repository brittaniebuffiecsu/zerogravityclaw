import { loadSettings, getSettings, updateSettings, type ModelSwitchingMode } from "../src/dashboard/settings.js";
import { getGlobalRankedChatModelList } from "../src/content-model-catalog.js";
import { selectAdaptiveModel, getNextBestModel, recordFailure, recordSuccess } from "../src/llm/router.js";

interface ModeResult {
  mode: ModelSwitchingMode;
  tasks: number;
  succeeded: number;
  failed: number;
  successRatePct: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  avgAttempts: number;
  score: number;
}

const modeArg = String(process.argv[2] || "ranked_reset_5") as ModelSwitchingMode;
const runs = Number(process.argv[3] || 600);

const allowedModes: ModelSwitchingMode[] = [
  "ranked_reset_5",
  "adaptive_health",
  "latency_first",
  "cost_saver",
  "resilience_cycle",
];

if (!allowedModes.includes(modeArg)) {
  console.error(JSON.stringify({ error: `Unsupported mode ${modeArg}` }));
  process.exit(1);
}

loadSettings();
const originalMode = getSettings().orchestration?.modelSwitchingMode || "ranked_reset_5";
updateSettings({ orchestration: { modelSwitchingMode: modeArg } as any });

const oldWarn = console.warn;
console.warn = () => {};

let seed = 133742;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function modelProfile(model: string) {
  const id = String(model || "").toLowerCase();
  let latency = 850;

  if (/instant|flash|mini|3b|4b|7b|8b/.test(id)) latency = 420;
  else if (/12b|14b|20b|24b|27b|30b|32b/.test(id)) latency = 780;
  else if (/70b|120b|235b|397b|r1|reason/.test(id)) latency = 1350;

  let fail = 0.09;
  if (id.includes(":free")) fail += 0.02;
  if (id.includes(":cheapest")) fail += 0.03;
  if (/397b|235b|120b|r1|deepseek-r1/.test(id)) fail += 0.04;
  if (/instant|flash|mini|4b|7b|8b/.test(id)) fail -= 0.03;
  if (id.includes("llama-3.1-8b-instant")) fail -= 0.02;

  return {
    baseLatency: latency,
    failProb: clamp(fail, 0.02, 0.32),
  };
}

const prompts = [
  "Write a concise launch strategy",
  "Debug this TypeScript API issue and patch it",
  "Analyze this screenshot and summarize key issues",
  "Generate social post copy for three channels",
  "Research the best approach and list sources",
  "Create a marketing plan with milestones",
  "Explain this code and propose tests",
  "Give me a one-line answer quickly",
];

const ranked = getGlobalRankedChatModelList();
if (ranked.length === 0) {
  console.warn = oldWarn;
  updateSettings({ orchestration: { modelSwitchingMode: originalMode } as any });
  console.error(JSON.stringify({ error: "No ranked chat models found" }));
  process.exit(1);
}

const latencies: number[] = [];
let succeeded = 0;
let failed = 0;
let attemptsTotal = 0;

for (let i = 0; i < runs; i += 1) {
  const prompt = prompts[Math.floor(rand() * prompts.length)] || prompts[0];
  const estimatedTokens = Math.floor(300 + rand() * 9500);
  const toolsCount = rand() < 0.28 ? 1 : 0;

  const baseContext = {
    requestedModel: "auto",
    inputText: prompt,
    estimatedTokens,
    queueDepth: Math.floor(rand() * 6),
    toolsCount,
    leanMode: rand() < 0.2,
    maxTokens: 4096,
  } as const;

  let currentModel = selectAdaptiveModel(baseContext).model;
  let taskLatency = 0;
  let ok = false;
  let attempts = 0;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    attempts += 1;
    const profile = modelProfile(currentModel);
    const latency = Math.max(80, Math.round(profile.baseLatency + (rand() - 0.5) * 280));
    taskLatency += latency;

    const failNow = rand() < profile.failProb;
    if (!failNow) {
      recordSuccess(currentModel, {
        latencyMs: latency,
        inputTokens: Math.floor(estimatedTokens * 0.7),
        outputTokens: Math.floor(80 + rand() * 420),
      });
      ok = true;
      break;
    }

    recordFailure(currentModel, {
      status: rand() < 0.4 ? 429 : 503,
      error: "simulated provider failure",
      retryAfterMs: 500,
      latencyMs: latency,
      inputTokens: Math.floor(estimatedTokens * 0.7),
    });

    currentModel = getNextBestModel(currentModel, baseContext as any);
  }

  attemptsTotal += attempts;
  latencies.push(taskLatency);
  if (ok) succeeded += 1;
  else failed += 1;
}

latencies.sort((a, b) => a - b);
const avgLatency = latencies.length ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length) : 0;
const p95Latency = latencies.length ? latencies[Math.floor((latencies.length - 1) * 0.95)] : 0;
const successRate = runs > 0 ? (succeeded / runs) * 100 : 0;
const avgAttempts = runs > 0 ? attemptsTotal / runs : 0;

const result: ModeResult = {
  mode: modeArg,
  tasks: runs,
  succeeded,
  failed,
  successRatePct: Number(successRate.toFixed(2)),
  avgLatencyMs: avgLatency,
  p95LatencyMs: p95Latency,
  avgAttempts: Number(avgAttempts.toFixed(2)),
  score: Number((successRate * 100 - avgLatency * 0.1 - p95Latency * 0.05).toFixed(2)),
};

console.warn = oldWarn;
updateSettings({ orchestration: { modelSwitchingMode: originalMode } as any });
process.stdout.write(JSON.stringify(result));
