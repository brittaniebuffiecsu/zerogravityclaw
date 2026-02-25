import { loadSettings, getSettings, updateSettings, type ModelSwitchingMode } from "../src/dashboard/settings.js";
import { chat } from "../src/llm.js";

interface ModeStats {
  mode: ModelSwitchingMode;
  requests: number;
  succeeded: number;
  failed: number;
  successRatePct: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  uniqueModelsUsed: string[];
  score: number;
}

const MODES: ModelSwitchingMode[] = [
  "ranked_reset_5",
  "adaptive_health",
  "latency_first",
  "cost_saver",
  "resilience_cycle",
];

const requestsPerMode = Math.max(3, Number(process.argv[2] || 6));
const applyWinner = String(process.argv[3] || "true").toLowerCase() !== "false";

const prompts = [
  "Give a one-sentence summary of how to debug a Node.js API timeout.",
  "Write three short bullet points for a launch checklist.",
  "Suggest two quick UI improvements for mobile dashboard layout.",
  "Provide a tiny TypeScript helper function for safe JSON parsing.",
  "List three risk checks before deploying to production.",
  "Give a concise model-switching strategy for high reliability.",
  "Write a 2-line commit message for a bugfix release.",
  "Give a brief status update template for engineering teams.",
  "Recommend a short A/B test plan for onboarding screens.",
  "Give one paragraph on fallback strategy during API rate limits.",
];

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx] || 0;
}

function score(stats: Pick<ModeStats, "successRatePct" | "avgLatencyMs" | "p95LatencyMs">): number {
  return Number((stats.successRatePct * 100 - stats.avgLatencyMs * 0.08 - stats.p95LatencyMs * 0.04).toFixed(2));
}

async function main() {
  loadSettings();
  const originalMode = getSettings().orchestration.modelSwitchingMode;

  const oldLog = console.log;
  const oldWarn = console.warn;
  console.log = () => {};
  console.warn = () => {};

  const results: ModeStats[] = [];

  try {
    for (const mode of MODES) {
      updateSettings({ orchestration: { modelSwitchingMode: mode } as any });

      const latencies: number[] = [];
      const modelsUsed = new Set<string>();
      let succeeded = 0;
      let failed = 0;

      for (let i = 0; i < requestsPerMode; i += 1) {
        const prompt = prompts[(i + mode.length) % prompts.length] || prompts[0] || "Quick health check.";
        const start = Date.now();
        try {
          const response = await chat({
            model: "auto",
            lean: true,
            maxTokens: 120,
            messages: [{ role: "user", content: prompt }],
          });

          const latency = Date.now() - start;
          latencies.push(latency);
          succeeded += 1;

          const model = String((response as any)?.model || "").trim();
          if (model) modelsUsed.add(model);
        } catch {
          const latency = Date.now() - start;
          latencies.push(Math.max(1, latency));
          failed += 1;
        }
      }

      const requests = succeeded + failed;
      const avgLatencyMs = requests > 0 ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / requests) : 0;
      const p95LatencyMs = percentile(latencies, 0.95);
      const successRatePct = requests > 0 ? Number(((succeeded / requests) * 100).toFixed(2)) : 0;

      const stats: ModeStats = {
        mode,
        requests,
        succeeded,
        failed,
        successRatePct,
        avgLatencyMs,
        p95LatencyMs,
        uniqueModelsUsed: Array.from(modelsUsed),
        score: score({ successRatePct, avgLatencyMs, p95LatencyMs }),
      };
      results.push(stats);
    }
  } finally {
    console.log = oldLog;
    console.warn = oldWarn;
  }

  const ranked = [...results].sort((a, b) => {
    if (a.successRatePct !== b.successRatePct) return b.successRatePct - a.successRatePct;
    if (a.avgLatencyMs !== b.avgLatencyMs) return a.avgLatencyMs - b.avgLatencyMs;
    if (a.p95LatencyMs !== b.p95LatencyMs) return a.p95LatencyMs - b.p95LatencyMs;
    if (a.score !== b.score) return b.score - a.score;
    return a.mode.localeCompare(b.mode);
  });

  const winner = ranked[0]?.mode || originalMode;

  if (applyWinner) {
    updateSettings({ orchestration: { modelSwitchingMode: winner } as any });
  } else {
    updateSettings({ orchestration: { modelSwitchingMode: originalMode } as any });
  }

  process.stdout.write(
    JSON.stringify(
      {
        benchmark: "live",
        requestsPerMode,
        applyWinner,
        originalMode,
        winner,
        ranked,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  process.stderr.write(String((error as Error)?.message || error));
  process.exit(1);
});
