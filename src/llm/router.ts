import { providerRegistry, type LlmProvider } from "../providers.js";

interface ModelHealth {
  calls: number;
  successes: number;
  failures: number;
  rateLimits: number;
  consecutiveFailures: number;
  totalLatencyMs: number;
  avgLatencyMs: number;
  lastUsedAt: number;
  lastSuccessAt: number;
  lastFailureAt: number;
  cooldownUntil: number;
  lastError: string;
  windowStartedAt: number;
  windowRequests: number;
  windowInputTokens: number;
  windowOutputTokens: number;
}

interface ProviderFailure {
  status?: number;
  error?: string;
  retryAfterMs?: number;
  latencyMs?: number;
  inputTokens?: number;
}

interface SuccessMetrics {
  latencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface ModelSelectionContext {
  requestedModel: string;
  inputText: string;
  estimatedTokens: number;
  queueDepth: number;
  toolsCount: number;
  leanMode: boolean;
  maxTokens: number;
}

type WorkloadClass = "speed" | "general" | "reasoning" | "coding" | "research" | "vision";
type SpeedClass = "ultra" | "fast" | "balanced" | "deep";
type PowerTier = "elite" | "pro" | "balanced" | "speed";

export interface AdaptiveModelDecision {
  model: string;
  switched: boolean;
  reason: string;
  workload: WorkloadClass;
  candidates: Array<{ model: string; score: number; note: string }>;
}

export interface ModelRuntimeSnapshot {
  model: string;
  powerTier: PowerTier;
  powerScore: number;
  speedClass: SpeedClass;
  features: string[];
  isFree: boolean;
  requestsUsed: number;
  requestLimit: number | null;
  requestUsagePct: number;
  tokensUsed: number;
  tokenLimit: number | null;
  tokenUsagePct: number;
  avgLatencyMs: number;
  failureRatePct: number;
  inCooldown: boolean;
  cooldownRemainingMs: number;
  calls: number;
  successes: number;
  failures: number;
  rateLimits: number;
  lastUsedAt: string;
  lastError: string;
}

const modelHealth = new Map<string, ModelHealth>();

const WINDOW_MS = 24 * 60 * 60 * 1000;
const BASE_BAN_MS = 5 * 60 * 1000;
const RATE_LIMIT_BAN_MS = 10 * 60 * 1000;
const MAX_CONSECUTIVE_FAILURES = 3;

const FALLBACK_CHAIN = [
  "llama-3.3-70b-versatile",
  "deepseek/deepseek-r1:free",
  "anthropic/claude-3-5-sonnet",
  "openai/gpt-4o",
  "google/gemini-pro-1.5",
  "moonshotai/kimi-k2-instruct",
  "perplexity/sonar-reasoning-pro",
  "deepseek/deepseek-chat-v3-0324:free",
  "qwen/qwen3-30b-a3b:free",
  "google/gemini-2.5-flash-preview:free",
  "llama-3.1-8b-instant",
  "glm-5",
];

const SPEEDY_HINTS = ["instant", "flash", "mini", "lite", "8b", "small", "3b"];
const THINKING_HINTS = ["reason", "r1", "o3", "sonnet", "pro", "70b", "405b", "235b", "m1"];
const CODING_HINTS = ["code", "coder", "codex", "qwen", "deepseek", "llama", "claude", "mixtral"];
const SEARCH_HINTS = ["perplexity", "sonar", "command-r", "search"];
const VISION_HINTS = ["vision", "gpt-4o", "gemini", "claude", "llama-4", "glm-4-vision", "omni"];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function nowMs(): number {
  return Date.now();
}

function ensureHealth(modelId: string): ModelHealth {
  const now = nowMs();
  const existing = modelHealth.get(modelId);
  if (existing) {
    if (now - existing.windowStartedAt >= WINDOW_MS) {
      existing.windowStartedAt = now;
      existing.windowRequests = 0;
      existing.windowInputTokens = 0;
      existing.windowOutputTokens = 0;
    }
    return existing;
  }

  const created: ModelHealth = {
    calls: 0,
    successes: 0,
    failures: 0,
    rateLimits: 0,
    consecutiveFailures: 0,
    totalLatencyMs: 0,
    avgLatencyMs: 0,
    lastUsedAt: 0,
    lastSuccessAt: 0,
    lastFailureAt: 0,
    cooldownUntil: 0,
    lastError: "",
    windowStartedAt: now,
    windowRequests: 0,
    windowInputTokens: 0,
    windowOutputTokens: 0,
  };
  modelHealth.set(modelId, created);
  return created;
}

function getEnabledProviders(): LlmProvider[] {
  return providerRegistry.getEnabled();
}

function getEnabledModels(): string[] {
  const models = new Set<string>();
  for (const provider of getEnabledProviders()) {
    for (const model of provider.models) {
      if (model) models.add(model);
    }
    if (provider.defaultModel) models.add(provider.defaultModel);
  }
  models.add("llama-3.1-8b-instant");
  models.add("llama-3.3-70b-versatile");
  return Array.from(models);
}

function hasOpenRouterAccess(): boolean {
  return getEnabledProviders().some((provider) => provider.id === "openrouter");
}

function isModelConfigured(modelId: string): boolean {
  const enabled = getEnabledProviders();
  if (enabled.length === 0) return modelId === "llama-3.1-8b-instant";

  for (const provider of enabled) {
    if (provider.models.includes(modelId) || provider.defaultModel === modelId) return true;
  }

  if (modelId.includes("/")) {
    return hasOpenRouterAccess();
  }

  return false;
}

function lower(value: string): string {
  return String(value || "").toLowerCase();
}

function containsAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

function getPowerScore(modelId: string): number {
  const id = lower(modelId);
  let score = 52;

  if (/405b|235b|70b|r1|sonnet-4|gpt-4o|o3|opus|ultra/.test(id)) score += 30;
  else if (/30b|24b|20b|pro|sonnet|kimi-k2|reasoning/.test(id)) score += 18;
  else if (/14b|13b|12b|11b/.test(id)) score += 8;

  if (/8b|7b|3b|mini|flash|lite|instant|small/.test(id)) score -= 9;
  if (/free/.test(id)) score -= 2;

  return clamp(score, 28, 98);
}

function getPowerTier(modelId: string): PowerTier {
  const score = getPowerScore(modelId);
  if (score >= 84) return "elite";
  if (score >= 70) return "pro";
  if (score >= 56) return "balanced";
  return "speed";
}

function getSpeedClass(modelId: string): SpeedClass {
  const id = lower(modelId);
  if (containsAny(id, ["instant", "flash", "lite", "mini", "3b", "7b", "8b"])) return "ultra";
  if (containsAny(id, ["small", "14b", "13b", "qwen3-30b", "deepseek-chat"])) return "fast";
  if (containsAny(id, ["70b", "reason", "r1", "405b", "235b", "opus"])) return "deep";
  return "balanced";
}

function getFeatureList(modelId: string, provider?: LlmProvider): string[] {
  const id = lower(modelId);
  const features = new Set<string>();

  if (containsAny(id, THINKING_HINTS)) features.add("thinking");
  if (containsAny(id, CODING_HINTS)) features.add("coding");
  if (containsAny(id, SEARCH_HINTS)) features.add("search");
  if (containsAny(id, VISION_HINTS)) features.add("vision");
  if (id.includes("free")) features.add("free-tier");
  if (provider?.isLocal) features.add("local");
  if (provider?.supportsTools ?? true) features.add("tool-use");

  if (features.size === 0) {
    features.add("general");
  }

  return Array.from(features);
}

function getEstimatedLimits(modelId: string, provider?: LlmProvider): { requestLimit: number | null; tokenLimit: number | null } {
  if (provider?.isLocal) {
    return { requestLimit: null, tokenLimit: null };
  }

  const id = lower(modelId);
  const tier = getPowerTier(modelId);

  let requestLimit = 900;
  let tokenLimit = 1_500_000;

  if (tier === "elite") {
    requestLimit = 320;
    tokenLimit = 700_000;
  } else if (tier === "pro") {
    requestLimit = 520;
    tokenLimit = 980_000;
  } else if (tier === "speed") {
    requestLimit = 1700;
    tokenLimit = 2_400_000;
  }

  if (id.includes("free")) {
    requestLimit = Math.round(requestLimit * 0.7);
    tokenLimit = Math.round(tokenLimit * 0.72);
  }

  if (id.includes("perplexity") || id.includes("sonar")) {
    requestLimit = Math.round(requestLimit * 0.55);
  }

  return { requestLimit, tokenLimit };
}

function classifyWorkload(inputText: string, estimatedTokens: number, toolsCount: number, maxTokens: number): WorkloadClass {
  const text = lower(inputText);

  if (containsAny(text, ["image", "vision", "screenshot", "photo", "avatar", "design from this picture"])) {
    return "vision";
  }

  if (containsAny(text, ["latest", "current", "news", "research", "web", "source", "search", "summarize article"])) {
    return "research";
  }

  if (containsAny(text, ["code", "debug", "refactor", "typescript", "python", "build", "compile", "api", "database"])) {
    return "coding";
  }

  if (estimatedTokens > 7500 || maxTokens > 4000 || containsAny(text, ["strategy", "analyze", "complex", "multi-step", "architecture", "reason"])) {
    return "reasoning";
  }

  if (estimatedTokens < 1200 && toolsCount === 0 && containsAny(text, ["quick", "short", "fast", "brief", "one line"])) {
    return "speed";
  }

  return "general";
}

function computeModelScore(
  modelId: string,
  context: ModelSelectionContext,
  workload: WorkloadClass,
  isPreferred: boolean,
): { score: number; note: string } {
  const health = ensureHealth(modelId);
  const speedClass = getSpeedClass(modelId);
  const tier = getPowerTier(modelId);
  const id = lower(modelId);

  if (isModelBanned(modelId)) {
    return { score: -1000, note: "cooldown-active" };
  }

  let score = 0;
  const reasons: string[] = [];

  if (isPreferred) {
    score += 24;
    reasons.push("preferred");
  }

  if (workload === "speed") {
    if (speedClass === "ultra") {
      score += 36;
      reasons.push("ultra-fast");
    } else if (speedClass === "fast") {
      score += 22;
      reasons.push("fast");
    } else {
      score -= 8;
    }
  }

  if (workload === "reasoning") {
    if (tier === "elite") {
      score += 34;
      reasons.push("deep-reasoning");
    } else if (tier === "pro") {
      score += 20;
      reasons.push("reasoning-capable");
    }
    if (containsAny(id, THINKING_HINTS)) score += 10;
  }

  if (workload === "coding") {
    if (containsAny(id, CODING_HINTS)) {
      score += 30;
      reasons.push("coding-optimized");
    } else {
      score -= 6;
    }
  }

  if (workload === "research") {
    if (containsAny(id, SEARCH_HINTS)) {
      score += 32;
      reasons.push("search-strong");
    } else if (containsAny(id, THINKING_HINTS)) {
      score += 16;
      reasons.push("analysis-strong");
    }
  }

  if (workload === "vision") {
    if (containsAny(id, VISION_HINTS)) {
      score += 34;
      reasons.push("vision-capable");
    } else {
      score -= 14;
    }
  }

  if (workload === "general") {
    if (speedClass === "fast" || speedClass === "ultra") {
      score += 10;
      reasons.push("efficient");
    }
    if (tier === "pro" || tier === "balanced") {
      score += 8;
    }
  }

  if (context.queueDepth >= 4) {
    if (speedClass === "ultra") score += 18;
    if (speedClass === "deep") score -= 12;
    reasons.push("queue-aware");
  }

  if (context.estimatedTokens >= 9000) {
    if (tier === "elite" || tier === "pro") score += 12;
    if (speedClass === "ultra") score -= 8;
    reasons.push("context-aware");
  }

  if (context.leanMode) {
    if (speedClass === "ultra" || speedClass === "fast") score += 12;
  }

  if (id.includes(":free")) {
    score += 5;
    reasons.push("cost-efficient");
  }

  const failureRate = health.calls > 0 ? health.failures / health.calls : 0;
  score += clamp((1 - failureRate) * 20, -20, 20);
  score -= health.consecutiveFailures * 9;

  if (health.avgLatencyMs > 0) {
    const latencyBonus = clamp((4200 - health.avgLatencyMs) / 180, -16, 16);
    score += latencyBonus;
  }

  if (!isModelConfigured(modelId)) {
    score -= 100;
    reasons.push("provider-unavailable");
  }

  if (reasons.length === 0) {
    reasons.push("fallback");
  }

  return {
    score,
    note: reasons.join(", "),
  };
}

function buildCandidates(context: ModelSelectionContext, workload: WorkloadClass): string[] {
  const candidates = new Set<string>();
  const requested = context.requestedModel;

  if (requested && requested !== "auto") {
    candidates.add(requested);
  }

  const enabledModels = getEnabledModels();

  for (const model of enabledModels) {
    const id = lower(model);
    if (workload === "vision" && containsAny(id, VISION_HINTS)) candidates.add(model);
    if (workload === "research" && (containsAny(id, SEARCH_HINTS) || containsAny(id, THINKING_HINTS))) candidates.add(model);
    if (workload === "coding" && containsAny(id, CODING_HINTS)) candidates.add(model);
    if (workload === "reasoning" && containsAny(id, THINKING_HINTS)) candidates.add(model);
    if (workload === "speed" && containsAny(id, SPEEDY_HINTS)) candidates.add(model);
  }

  for (const fallback of FALLBACK_CHAIN) {
    candidates.add(fallback);
  }

  for (const model of enabledModels) {
    candidates.add(model);
  }

  candidates.add("llama-3.1-8b-instant");

  return Array.from(candidates).filter(Boolean);
}

export function selectAdaptiveModel(context: ModelSelectionContext): AdaptiveModelDecision {
  const requestedModel = String(context.requestedModel || "").trim() || "llama-3.1-8b-instant";
  const workload = classifyWorkload(context.inputText, context.estimatedTokens, context.toolsCount, context.maxTokens);

  const requestedPinned = requestedModel !== "auto";
  if (requestedPinned && !isModelBanned(requestedModel) && isModelConfigured(requestedModel)) {
    return {
      model: requestedModel,
      switched: false,
      reason: "Manual model selected and healthy.",
      workload,
      candidates: [{ model: requestedModel, score: 100, note: "manual pin" }],
    };
  }

  const candidates = buildCandidates({ ...context, requestedModel }, workload);
  const scored = candidates
    .map((candidate) => {
      const { score, note } = computeModelScore(candidate, context, workload, candidate === requestedModel);
      return { model: candidate, score, note };
    })
    .sort((a, b) => b.score - a.score);

  const selected = scored.find((row) => row.score > -999 && isModelConfigured(row.model)) || scored[0];
  const selectedModel = selected?.model || "llama-3.1-8b-instant";

  return {
    model: selectedModel,
    switched: selectedModel !== requestedModel,
    reason: selected ? `Adaptive routing selected ${selectedModel} (${selected.note}).` : "Fallback model selected.",
    workload,
    candidates: scored.slice(0, 8),
  };
}

export function recordFailure(modelId: string, failure: ProviderFailure = {}): void {
  const health = ensureHealth(modelId);
  const now = nowMs();
  const status = Number(failure.status || 0);
  const isRateLimit = status === 429 || /rate[_\s-]?limit/i.test(String(failure.error || ""));

  health.calls += 1;
  health.failures += 1;
  health.consecutiveFailures += 1;
  health.lastFailureAt = now;
  health.lastUsedAt = now;
  health.lastError = String(failure.error || "");
  health.windowRequests += 1;
  health.windowInputTokens += Math.max(0, Math.round(Number(failure.inputTokens || 0)));

  if (failure.latencyMs && Number.isFinite(failure.latencyMs)) {
    health.totalLatencyMs += Math.max(0, Math.round(failure.latencyMs));
    health.avgLatencyMs = Math.round(health.totalLatencyMs / Math.max(1, health.successes + health.failures));
  }

  if (isRateLimit) {
    health.rateLimits += 1;
    const waitMs = Number(failure.retryAfterMs || RATE_LIMIT_BAN_MS);
    health.cooldownUntil = Math.max(health.cooldownUntil, now + clamp(waitMs, 5_000, 30 * 60 * 1000));
  } else if (health.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
    health.cooldownUntil = Math.max(health.cooldownUntil, now + BASE_BAN_MS);
  }

  console.warn(
    `[Router] Model ${modelId} failure #${health.failures} (consecutive=${health.consecutiveFailures}, cooldown=${Math.max(0, health.cooldownUntil - now)}ms).`,
  );
}

export function recordSuccess(modelId: string, metrics: SuccessMetrics = {}): void {
  const health = ensureHealth(modelId);
  const now = nowMs();

  health.calls += 1;
  health.successes += 1;
  health.consecutiveFailures = 0;
  health.lastSuccessAt = now;
  health.lastUsedAt = now;
  health.lastError = "";

  const latencyMs = Math.max(0, Math.round(Number(metrics.latencyMs || 0)));
  if (latencyMs > 0) {
    health.totalLatencyMs += latencyMs;
  }
  health.avgLatencyMs = Math.round(health.totalLatencyMs / Math.max(1, health.successes));

  health.windowRequests += 1;
  health.windowInputTokens += Math.max(0, Math.round(Number(metrics.inputTokens || 0)));
  health.windowOutputTokens += Math.max(0, Math.round(Number(metrics.outputTokens || 0)));

  if (health.cooldownUntil && now >= health.cooldownUntil) {
    health.cooldownUntil = 0;
  }
}

export function isModelBanned(modelId: string): boolean {
  const health = ensureHealth(modelId);
  if (!health.cooldownUntil) return false;
  return nowMs() < health.cooldownUntil;
}

export function getNextBestModel(requestedModel: string, partialContext: Partial<ModelSelectionContext> = {}): string {
  const context: ModelSelectionContext = {
    requestedModel,
    inputText: partialContext.inputText || "",
    estimatedTokens: Math.max(0, Number(partialContext.estimatedTokens || 0)),
    queueDepth: Math.max(0, Number(partialContext.queueDepth || 0)),
    toolsCount: Math.max(0, Number(partialContext.toolsCount || 0)),
    leanMode: Boolean(partialContext.leanMode),
    maxTokens: Math.max(0, Number(partialContext.maxTokens || 0)),
  };
  return selectAdaptiveModel(context).model;
}

function resolveProviderForModel(modelId: string): LlmProvider | undefined {
  const enabled = getEnabledProviders();
  for (const provider of enabled) {
    if (provider.models.includes(modelId) || provider.defaultModel === modelId) {
      return provider;
    }
  }
  if (modelId.includes("/")) {
    return enabled.find((provider) => provider.id === "openrouter");
  }
  return enabled.find((provider) => provider.id === "groq");
}

export function getModelRuntimeSnapshot(modelId: string): ModelRuntimeSnapshot {
  const provider = resolveProviderForModel(modelId);
  const health = ensureHealth(modelId);
  const powerScore = getPowerScore(modelId);
  const powerTier = getPowerTier(modelId);
  const speedClass = getSpeedClass(modelId);
  const features = getFeatureList(modelId, provider);
  const limits = getEstimatedLimits(modelId, provider);

  const requestUsagePct = limits.requestLimit
    ? clamp(Math.round((health.windowRequests / Math.max(1, limits.requestLimit)) * 100), 0, 100)
    : 0;

  const tokenUsed = health.windowInputTokens + health.windowOutputTokens;
  const tokenUsagePct = limits.tokenLimit
    ? clamp(Math.round((tokenUsed / Math.max(1, limits.tokenLimit)) * 100), 0, 100)
    : 0;

  const failureRatePct = health.calls > 0
    ? clamp(Math.round((health.failures / health.calls) * 100), 0, 100)
    : 0;

  const cooldownRemainingMs = Math.max(0, health.cooldownUntil - nowMs());

  return {
    model: modelId,
    powerTier,
    powerScore,
    speedClass,
    features,
    isFree: lower(modelId).includes(":free"),
    requestsUsed: health.windowRequests,
    requestLimit: limits.requestLimit,
    requestUsagePct,
    tokensUsed: tokenUsed,
    tokenLimit: limits.tokenLimit,
    tokenUsagePct,
    avgLatencyMs: health.avgLatencyMs,
    failureRatePct,
    inCooldown: cooldownRemainingMs > 0,
    cooldownRemainingMs,
    calls: health.calls,
    successes: health.successes,
    failures: health.failures,
    rateLimits: health.rateLimits,
    lastUsedAt: health.lastUsedAt ? new Date(health.lastUsedAt).toISOString() : "",
    lastError: health.lastError,
  };
}

export function getRouterSummary(): {
  trackedModels: number;
  hottestModel: string;
  queueSafeFallback: string;
} {
  const entries = Array.from(modelHealth.entries());
  const hottest = entries.sort((a, b) => b[1].windowRequests - a[1].windowRequests)[0]?.[0] || "";
  return {
    trackedModels: entries.length,
    hottestModel: hottest,
    queueSafeFallback: "llama-3.1-8b-instant",
  };
}
