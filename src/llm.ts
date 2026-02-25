// ── LLM Client ──────────────────────────────────────────────────
// Multi-provider LLM wrapper — supports Groq, OpenRouter, Ollama,
// llama.cpp, vLLM, Osaurus, Anthropic, and OpenAI via the
// ZeroClaw-inspired provider registry + adaptive model routing.

import Groq from "groq-sdk";
import OpenAI from "openai";
import { config } from "./config.js";
import { buildSystemPrompt } from "./system-prompt.js";
import { getSettings } from "./dashboard/settings.js";
import { resolveEntitlements } from "./subscription.js";
import { getBestUnlockedChatModelForTier, isChatModelAllowedForTier } from "./content-model-catalog.js";
import { providerRegistry } from "./providers.js";
import { getNextBestModel, getNextMostPowerfulFreeModel, recordFailure, recordSuccess, selectAdaptiveModel } from "./llm/router.js";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletion,
} from "groq-sdk/resources/chat/completions.js";
import { reportRuntimeStatus, updateSystemStatus } from "./dashboard/server.js";
import { recordIncident } from "./safety/incidents.js";

// Cache dynamically generated OpenAI-compatible clients
const clients: Record<string, OpenAI> = {};
const groqClients: Record<string, Groq> = {};
let inFlightChatRequests = 0;
const MAX_RECURSION = 5;
const GROQ_KEY_SOFT_TPD = Math.max(1, Number(process.env.GROQ_KEY_SOFT_TPD || 450_000));
const GROQ_KEY_HARD_TPD = Math.max(GROQ_KEY_SOFT_TPD + 1, Number(process.env.GROQ_KEY_HARD_TPD || 500_000));

interface GroqKeyState {
  key: string;
  estimatedTokens: number;
  cooldownUntil: number;
  lastUsedAt: number;
  lastError: string;
  softWarnedAt: number;
}

const groqKeyState = new Map<string, GroqKeyState>();

function parseApiKeyList(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\n]/g)
    .map((value) => value.trim())
    .filter(Boolean);
}

function isUsableApiKey(value: string): boolean {
  const key = String(value || "").trim();
  if (!key) return false;
  if (key === "gsk_disabled" || key === "sk_disabled") return false;
  return key.length >= 20;
}

function ensureGroqKeyState(key: string): GroqKeyState {
  const existing = groqKeyState.get(key);
  if (existing) return existing;
  const created: GroqKeyState = {
    key,
    estimatedTokens: 0,
    cooldownUntil: 0,
    lastUsedAt: 0,
    lastError: "",
    softWarnedAt: 0,
  };
  groqKeyState.set(key, created);
  return created;
}

function getGroqClient(apiKey: string): Groq {
  const cacheKey = `groq-${apiKey}`;
  if (!groqClients[cacheKey]) {
    groqClients[cacheKey] = new Groq({ apiKey });
  }
  return groqClients[cacheKey];
}

function getConfiguredGroqApiKeys(settings: ReturnType<typeof getSettings>): string[] {
  const keys = new Set<string>();

  for (const key of parseApiKeyList(String(process.env.GROQ_API_KEYS || ""))) {
    if (isUsableApiKey(key)) keys.add(key);
  }

  const envSingle = String(process.env.GROQ_API_KEY || "").trim();
  if (isUsableApiKey(envSingle)) keys.add(envSingle);

  const settingsRaw = String(settings.apiKeys?.groq || "").trim();
  for (const key of parseApiKeyList(settingsRaw)) {
    if (isUsableApiKey(key)) keys.add(key);
  }

  if (isUsableApiKey(config.groqApiKey)) {
    keys.add(config.groqApiKey);
  }

  return Array.from(keys);
}

function pickGroqApiKey(settings: ReturnType<typeof getSettings>, exclude: string[] = []): string | null {
  const excludeSet = new Set(exclude);
  const keys = getConfiguredGroqApiKeys(settings).filter((key) => !excludeSet.has(key));
  if (keys.length === 0) return null;

  const now = Date.now();
  const available = keys
    .map((key) => ensureGroqKeyState(key))
    .filter((entry) => entry.cooldownUntil <= now && entry.estimatedTokens < GROQ_KEY_HARD_TPD)
    .sort((a, b) => {
      if (a.estimatedTokens !== b.estimatedTokens) return a.estimatedTokens - b.estimatedTokens;
      return a.lastUsedAt - b.lastUsedAt;
    });

  if (available.length > 0) {
    return available[0].key;
  }

  // As a fallback, choose the key with the shortest remaining cooldown.
  const shortestCooldown = keys
    .map((key) => ensureGroqKeyState(key))
    .sort((a, b) => a.cooldownUntil - b.cooldownUntil)[0];
  return shortestCooldown?.key || null;
}

function hasAlternativeGroqApiKey(settings: ReturnType<typeof getSettings>, currentKey: string): boolean {
  return getConfiguredGroqApiKeys(settings).some((key) => key !== currentKey);
}

function markGroqKeyUsage(key: string, consumedTokens: number): void {
  const state = ensureGroqKeyState(key);
  state.estimatedTokens += Math.max(0, Math.round(consumedTokens));
  state.lastUsedAt = Date.now();

  if (state.estimatedTokens >= GROQ_KEY_SOFT_TPD && state.softWarnedAt === 0) {
    state.softWarnedAt = Date.now();
    reportRuntimeStatus({
      state: "resource_risk",
      severity: "warn",
      source: "model-router",
      message: `Groq key nearing quota limit. Preparing key rotation.`,
      details: {
        estimatedTokens: state.estimatedTokens,
        softLimit: GROQ_KEY_SOFT_TPD,
      },
    });
  }
}

function markGroqKeyRateLimit(key: string, errorMessage: string, retryAfterMs: number): void {
  const state = ensureGroqKeyState(key);
  const now = Date.now();
  state.lastError = errorMessage;
  state.lastUsedAt = now;

  if (/tokens per day|TPD/i.test(errorMessage)) {
    state.estimatedTokens = Math.max(state.estimatedTokens, GROQ_KEY_HARD_TPD);
    state.cooldownUntil = Math.max(state.cooldownUntil, now + 12 * 60 * 60 * 1000);
    return;
  }

  const cooldown = Math.max(5_000, retryAfterMs);
  state.cooldownUntil = Math.max(state.cooldownUntil, now + cooldown);
}

function getOpenAIClient(provider: string, baseURL: string, apiKey: string, extraHeaders: Record<string, string> = {}) {
  if (!apiKey) return null;
  const cacheKey = `${provider}-${apiKey}-${baseURL}`;

  if (!clients[cacheKey]) {
    clients[cacheKey] = new OpenAI({
      baseURL,
      apiKey,
      defaultHeaders: extraHeaders,
    });
  }
  return clients[cacheKey];
}

function getSettingsApiKeyForProvider(providerId: string, settings: ReturnType<typeof getSettings>): string {
  const keyMap: Record<string, keyof typeof settings.apiKeys> = {
    groq: "groq",
    openrouter: "openRouter",
    openai: "openai",
    anthropic: "anthropic",
    google: "gemini",
    notebooklm: "gemini",
    perplexity: "perplexity",
    moonshot: "moonshot",
    "huggingface-router": "huggingFace",
  };
  const keyName = keyMap[providerId];
  if (!keyName) return "";
  return String(settings.apiKeys?.[keyName] || "").trim();
}

function resolveProviderApiKey(
  provider: { id: string; apiKeyEnvVar: string; isLocal: boolean },
  settings: ReturnType<typeof getSettings>,
): string {
  const envPrimary = String(process.env[provider.apiKeyEnvVar] || "").trim();
  if (envPrimary) return envPrimary;

  if (provider.id === "huggingface-router") {
    const envAlt = String(process.env.HUGGINGFACE_API_KEY || "").trim();
    if (envAlt) return envAlt;
  }

  const settingsValue = getSettingsApiKeyForProvider(provider.id, settings);
  if (settingsValue) return settingsValue;

  if (provider.isLocal) return "not-needed";
  return "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeStatus(err: any): number {
  const status = Number(err?.status ?? err?.response?.status ?? 0);
  return Number.isFinite(status) ? status : 0;
}

function isRetriableError(err: any): boolean {
  const status = normalizeStatus(err);
  if (status === 429) return true;
  if (status >= 500 && status < 600) return true;

  const message = String(err?.message || "");
  return /timeout|temporarily|overloaded|try again|rate[_\s-]?limit/i.test(message);
}

function isToolUseFormattingError(err: any): boolean {
  const message = String(err?.message || err?.error?.message || "");
  const code = String(err?.code || err?.error?.code || "");
  return (
    /tool_use_failed/i.test(code) ||
    /failed to call a function/i.test(message) ||
    /failed_generation/i.test(message)
  );
}

function getRetryAfterMs(err: any, fallbackMs = 2000): number {
  const raw = err?.headers?.["retry-after"] ?? err?.response?.headers?.["retry-after"];
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > 0) {
    if (parsed < 1000) return Math.round(parsed * 1000);
    return Math.round(parsed);
  }
  return fallbackMs;
}

function valueToText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const text = (item as any).text;
          if (typeof text === "string") return text;
          const content = (item as any).content;
          if (typeof content === "string") return content;
        }
        try {
          return JSON.stringify(item);
        } catch {
          return "";
        }
      })
      .join("\n");
  }
  if (value && typeof value === "object") {
    const anyValue = value as any;
    if (typeof anyValue.text === "string") return anyValue.text;
    if (typeof anyValue.content === "string") return anyValue.content;
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return "";
}

function estimateTokensFromText(text: string): number {
  const trimmed = String(text || "").trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 4));
}

function estimateTokensFromMessages(messages: ChatCompletionMessageParam[]): number {
  return messages.reduce((sum, message) => sum + estimateTokensFromText(valueToText((message as any).content)), 0);
}

function extractLastUserText(messages: ChatCompletionMessageParam[]): string {
  const lastUser = [...messages].reverse().find((message) => message.role === "user");
  if (!lastUser) return "";
  return valueToText((lastUser as any).content);
}

function extractUsageMetrics(response: any, fallbackMessages: ChatCompletionMessageParam[]) {
  const promptTokens = Number(response?.usage?.prompt_tokens ?? response?.usage?.input_tokens ?? 0);
  const completionTokens = Number(response?.usage?.completion_tokens ?? response?.usage?.output_tokens ?? 0);

  const fallbackInput = estimateTokensFromMessages(fallbackMessages);
  const fallbackOutput = estimateTokensFromText(valueToText(response?.choices?.[0]?.message?.content ?? ""));

  return {
    inputTokens: Number.isFinite(promptTokens) && promptTokens > 0 ? promptTokens : fallbackInput,
    outputTokens: Number.isFinite(completionTokens) && completionTokens > 0 ? completionTokens : fallbackOutput,
  };
}

export type { ChatCompletionMessageParam, ChatCompletionTool, ChatCompletion };

export interface ChatOptions {
  messages: ChatCompletionMessageParam[];
  tools?: ChatCompletionTool[];
  /** Override the default system prompt (used by multi-agent roles) */
  systemPrompt?: string;
  /** Override max tokens */
  maxTokens?: number;
  /** Optional model override for this call */
  model?: string;
  /** Force Lean Mode for this call */
  lean?: boolean;
  /** Internal retry tracking to prevent infinite loops */
  _retryCount?: number;
}

/**
 * Send messages to configured LLM provider and return a ChatCompletion result.
 */
export async function chat(options: ChatOptions): Promise<ChatCompletion> {
  const settings = getSettings();
  const entitlements = resolveEntitlements();
  let requestedModel = String(options.model || settings.model || config.model || "llama-3.1-8b-instant").trim();
  if (!isChatModelAllowedForTier(requestedModel, entitlements.plan, entitlements.buildType)) {
    const fallbackModel = getBestUnlockedChatModelForTier(entitlements.plan, entitlements.buildType);
    reportRuntimeStatus({
      state: "experiencing_issues",
      severity: "warn",
      source: "model-router",
      message: `Model ${requestedModel} is not allowed for ${entitlements.plan} tier. Using ${fallbackModel}.`,
      details: {
        requestedModel,
        fallbackModel,
        plan: entitlements.plan,
        buildType: entitlements.buildType,
      },
    });
    requestedModel = fallbackModel;
  }
  const isLean = Boolean(options.lean);
  const retryCount = options._retryCount || 0;

  if (retryCount >= MAX_RECURSION) {
    const lastMsg = options.messages?.[options.messages.length - 1]?.content || "unknown";
    console.warn(`  🚨 [LLM] MAX_RECURSION (${MAX_RECURSION}) reached for query: "${String(lastMsg).slice(0, 50)}..."`);
    console.warn(`  🛡️ [LLM] Forcing ultra-lean recovery flow (minimal context).`);
    options.lean = true;
    options.model = "llama-3.1-8b-instant";
    // Strip messages to just the essentials if we're this deep
    const lastUser = options.messages.filter(m => m.role === "user").pop();
    options.messages = lastUser ? [lastUser] : options.messages.slice(-1);
    options.tools = [];
  }

  const buildMessages = (leanMode: boolean) => {
    // Check if we already have a system message to avoid duplication during recursion
    const hasSystem = options.messages.some(m => m.role === "system");
    if (hasSystem) return options.messages;

    let sysPrompt = options.systemPrompt || buildSystemPrompt(undefined, leanMode);
    
    // 🚨 Critical Fix: If in lean mode, even custom system prompts must be flattened
    if (leanMode && options.systemPrompt) {
      sysPrompt = `[LEAN MODE ACTIVE] You are Tiffanie (ZGC). Concise specialist output ONLY.\nRole Background: ${options.systemPrompt.slice(0, 500)}...`;
    }

    return [
      { role: "system" as const, content: sysPrompt },
      ...options.messages,
    ];
  };

  const messages = buildMessages(isLean);
  const estimatedTokens = estimateTokensFromMessages(messages);
  const lastUserText = extractLastUserText(options.messages);
  const routing = selectAdaptiveModel({
    requestedModel,
    inputText: lastUserText,
    estimatedTokens,
    queueDepth: inFlightChatRequests,
    toolsCount: options.tools?.length || 0,
    leanMode: isLean,
    maxTokens: options.maxTokens ?? 4096,
  });

  let modelToUse = routing.model;
  if (!isChatModelAllowedForTier(modelToUse, entitlements.plan, entitlements.buildType)) {
    const tierFallbackModel = getBestUnlockedChatModelForTier(entitlements.plan, entitlements.buildType);
    reportRuntimeStatus({
      state: "experiencing_issues",
      severity: "warn",
      source: "model-router",
      message: `Auto/router model ${modelToUse} is outside ${entitlements.plan} tier. Using ${tierFallbackModel}.`,
      details: {
        selectedModel: modelToUse,
        fallbackModel: tierFallbackModel,
        plan: entitlements.plan,
        buildType: entitlements.buildType,
      },
    });
    modelToUse = tierFallbackModel;
  }
  if (requestedModel === "auto" || routing.switched) {
    reportRuntimeStatus({
      state: routing.switched ? "running" : "attempting_to_run",
      severity: "info",
      source: "model-router",
      message: routing.reason,
      details: {
        requestedModel,
        selectedModel: modelToUse,
        workload: routing.workload,
        topCandidates: routing.candidates,
        queueDepth: inFlightChatRequests,
        estimatedTokens,
      },
    });
  }

  updateSystemStatus({ model: modelToUse });

  const huggingFaceRouterKey = String(
    settings.apiKeys.huggingFace || process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || "",
  ).trim();

  // Map prefixes to providers, base URLs, and their required API key
  const providers = {
    "openai/": { url: "https://api.openai.com/v1", key: settings.apiKeys.openai },
    "anthropic/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "google/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "perplexity/": { url: "https://api.perplexity.ai", key: settings.apiKeys.perplexity },
    "moonshot/": { url: "https://api.moonshot.cn/v1", key: settings.apiKeys.moonshot },
    "huggingfaceh4/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "meta-llama/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "minimax/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "cognitivecomputations/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "nousresearch/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "liquid/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "cohere/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter },
    "Qwen/": { url: "https://router.huggingface.co/v1", key: huggingFaceRouterKey },
  } as const;

  const retryWithDelay = async (newOptions: ChatOptions, delayMs = 2000): Promise<ChatCompletion> => {
    await sleep(delayMs);
    return chat(newOptions);
  };

  inFlightChatRequests += 1;
  const requestStart = Date.now();

  try {
    // Check router for active bans/limits and swap to next best model instantly.
    const fallbackModel = getNextBestModel(modelToUse, {
      inputText: lastUserText,
      estimatedTokens,
      queueDepth: inFlightChatRequests,
      toolsCount: options.tools?.length || 0,
      leanMode: isLean,
      maxTokens: options.maxTokens ?? 4096,
    });

    if (fallbackModel !== modelToUse) {
      reportRuntimeStatus({
        state: "experiencing_issues",
        severity: "warn",
        source: "model-router",
        message: `Model ${modelToUse} unavailable. Switched to ${fallbackModel}.`,
        details: { original: modelToUse, fallback: fallbackModel },
      });
      modelToUse = fallbackModel;
      updateSystemStatus({ model: modelToUse });
    }

    let matchingProvider: { url: string; key: string } | null = null;
    let prefixKey = "";

    // ── Provider Registry Resolution (any enabled explicit provider) ─────
    const registryMatch = providerRegistry.resolveProvider(modelToUse);
    if (registryMatch && registryMatch.provider.id !== "groq") {
      const provider = registryMatch.provider;
      const providerApiKey = resolveProviderApiKey(provider, settings);

      if (!providerApiKey) {
        reportRuntimeStatus({
          state: "experiencing_issues",
          severity: "warn",
          source: "model-router",
          message: `API key missing for provider ${provider.name}. Falling back to llama-3.1-8b-instant.`,
          details: { providerId: provider.id, model: modelToUse },
        });
        return chat({ ...options, model: "llama-3.1-8b-instant", _retryCount: (options._retryCount || 0) + 1 });
      }

      const extraHeaders: Record<string, string> = provider.id === "openrouter"
        ? {
            "HTTP-Referer": "https://github.com/gravityclaw",
            "X-Title": "ZeroZeroGravityClaw",
          }
        : {};

      const client = getOpenAIClient(provider.id, provider.apiUrl, providerApiKey, extraHeaders);
      if (client) {
        try {
          const response = await client.chat.completions.create({
            model: registryMatch.model,
            max_tokens: options.maxTokens ?? 4096,
            messages: messages as any,
            tools:
              provider.supportsTools && options.tools && options.tools.length > 0
                ? (options.tools as any)
                : undefined,
          });

          const usage = extractUsageMetrics(response, messages);
          recordSuccess(modelToUse, {
            latencyMs: Date.now() - requestStart,
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
          });

          return response as unknown as ChatCompletion;
        } catch (providerErr: any) {
          const status = normalizeStatus(providerErr);
          recordFailure(modelToUse, {
            status,
            error: providerErr?.message,
            retryAfterMs: getRetryAfterMs(providerErr, 2500),
            latencyMs: Date.now() - requestStart,
            inputTokens: estimatedTokens,
          });

          const retryCount = options._retryCount || 0;
          if (isToolUseFormattingError(providerErr) && options.tools && options.tools.length > 0 && retryCount < 2) {
            reportRuntimeStatus({
              state: "experiencing_issues",
              severity: "warn",
              source: "model-router",
              message: `Tool call formatting failed for ${modelToUse}. Retrying without tools.`,
              details: { error: providerErr?.message, status, retryCount: retryCount + 1, providerId: provider.id },
            });
            return retryWithDelay(
              { ...options, tools: undefined, _retryCount: retryCount + 1 },
              getRetryAfterMs(providerErr, 1200),
            );
          }

          if (isRetriableError(providerErr) && retryCount < 2) {
            const nextModel = getNextBestModel(modelToUse, {
              inputText: lastUserText,
              estimatedTokens,
              queueDepth: inFlightChatRequests,
              toolsCount: options.tools?.length || 0,
              leanMode: isLean,
              maxTokens: options.maxTokens ?? 4096,
            });

            if (nextModel !== modelToUse) {
              reportRuntimeStatus({
                state: "experiencing_issues",
                severity: "warn",
                source: "model-router",
                message: `Model ${modelToUse} failed on ${provider.name}. Retrying with ${nextModel}.`,
                details: { error: providerErr?.message, status, retryCount: retryCount + 1, providerId: provider.id },
              });

              return retryWithDelay(
                { ...options, model: nextModel, _retryCount: retryCount + 1 },
                getRetryAfterMs(providerErr, 1500),
              );
            }
          }
        }
      }
    }

    // ── Prefix Routing ────────────────────────────────────────────
    for (const [prefix, provider] of Object.entries(providers)) {
      if (modelToUse.startsWith(prefix)) {
        matchingProvider = provider as { url: string; key: string };
        prefixKey = prefix;
        break;
      }
    }

    // If it's a known non-Groq model, route via OpenAI-compatible dynamic client.
    if (matchingProvider || modelToUse.includes("/")) {
      const url = matchingProvider?.url || "https://openrouter.ai/api/v1";
      let apiKey = matchingProvider?.key;

      if (!apiKey && url === "https://openrouter.ai/api/v1") {
        apiKey = settings.apiKeys.openRouter;
      }

      if (!apiKey) {
        reportRuntimeStatus({
          state: "experiencing_issues",
          severity: "warn",
          source: "model-router",
          message: `API key missing for ${modelToUse}. Falling back to llama-3.1-8b-instant.`,
        });
        return chat({ ...options, model: "llama-3.1-8b-instant", _retryCount: (options._retryCount || 0) + 1 });
      }

      const extraHeaders: Record<string, string> = url.includes("openrouter")
        ? {
            "HTTP-Referer": "https://github.com/gravityclaw",
            "X-Title": "ZeroZeroGravityClaw",
          }
        : {};

      const client = getOpenAIClient("dynamic", url, apiKey, extraHeaders);
      if (!client) {
        throw new Error("Failed to initialize dynamic model client.");
      }

      let finalModelString = modelToUse;
      const shouldStripPrefix =
        url !== "https://openrouter.ai/api/v1" &&
        !url.includes("router.huggingface.co") &&
        modelToUse.startsWith(prefixKey);
      if (shouldStripPrefix) {
        finalModelString = modelToUse.replace(prefixKey, "");
      }

      const supportsDynamicTools = !url.includes("router.huggingface.co");

      try {
        const response = await client.chat.completions.create({
          model: finalModelString,
          max_tokens: options.maxTokens ?? 4096,
          messages: messages as any,
          tools:
            supportsDynamicTools && options.tools && options.tools.length > 0
              ? (options.tools as any)
              : undefined,
        });

        const usage = extractUsageMetrics(response, messages);
        recordSuccess(modelToUse, {
          latencyMs: Date.now() - requestStart,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
        });

        return response as unknown as ChatCompletion;
      } catch (err: any) {
        const status = normalizeStatus(err);
        recordFailure(modelToUse, {
          status,
          error: err?.message,
          retryAfterMs: getRetryAfterMs(err, 2500),
          latencyMs: Date.now() - requestStart,
          inputTokens: estimatedTokens,
        });

        const retryCount = options._retryCount || 0;
        if (isToolUseFormattingError(err) && options.tools && options.tools.length > 0 && retryCount < 2) {
          reportRuntimeStatus({
            state: "experiencing_issues",
            severity: "warn",
            source: "model-router",
            message: `Tool call formatting failed for ${modelToUse}. Retrying without tools.`,
            details: { status, retryCount: retryCount + 1, error: err?.message },
          });

          return retryWithDelay(
            { ...options, tools: undefined, _retryCount: retryCount + 1 },
            getRetryAfterMs(err, 1200),
          );
        }

        if (isRetriableError(err) && retryCount < 2) {
          const nextModel = getNextBestModel(modelToUse, {
            inputText: lastUserText,
            estimatedTokens,
            queueDepth: inFlightChatRequests,
            toolsCount: options.tools?.length || 0,
            leanMode: isLean,
            maxTokens: options.maxTokens ?? 4096,
          });

          if (nextModel !== modelToUse) {
            reportRuntimeStatus({
              state: "experiencing_issues",
              severity: "warn",
              source: "model-router",
              message: `Model ${modelToUse} hit limits/error. Retrying with ${nextModel}.`,
              details: { status, retryCount: retryCount + 1, error: err?.message },
            });

            return retryWithDelay(
              { ...options, model: nextModel, _retryCount: retryCount + 1 },
              getRetryAfterMs(err, 1800),
            );
          }
        }

        throw err;
      }
    }

    // ── Native Groq ──────────────────────────────────────────────
    const selectedGroqKey = pickGroqApiKey(settings);
    if (!selectedGroqKey) {
      const freeFallback =
        getNextMostPowerfulFreeModel(modelToUse, { avoidCurrentProvider: true }) ||
        getNextMostPowerfulFreeModel(modelToUse);
      reportRuntimeStatus({
        state: "experiencing_issues",
        severity: "warn",
        source: "model-router",
        message: freeFallback
          ? `No Groq API key configured/available. Switching to ${freeFallback}.`
          : "No Groq API key configured/available and no fallback model was found.",
        details: {
          model: modelToUse,
          groqKeysConfigured: getConfiguredGroqApiKeys(settings).length,
        },
      });

      if (freeFallback && freeFallback !== modelToUse && (options._retryCount || 0) < 2) {
        return retryWithDelay({ ...options, model: freeFallback, lean: true, _retryCount: (options._retryCount || 0) + 1 }, 1000);
      }
      throw new Error("No Groq API key available. Configure GROQ_API_KEY or GROQ_API_KEYS.");
    }

    const groqClient = getGroqClient(selectedGroqKey);

    try {
      const payloadMessages = buildMessages(isLean);
      const totalChars = JSON.stringify(payloadMessages).length;
      console.log(
        `  🚀 [Groq Request] model: ${modelToUse}, messages: ${payloadMessages.length}, total_chars: ${totalChars}, lean: ${isLean}`,
      );

      const response = await groqClient.chat.completions.create({
        model: modelToUse,
        max_tokens: options.maxTokens ?? 4096,
        messages: payloadMessages,
        tools: options.tools && options.tools.length > 0 ? options.tools : undefined,
      });

      const usage = extractUsageMetrics(response, messages);
      markGroqKeyUsage(selectedGroqKey, usage.inputTokens + usage.outputTokens);
      recordSuccess(modelToUse, {
        latencyMs: Date.now() - requestStart,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
      });

      return response;
    } catch (err: any) {
      const status = normalizeStatus(err);
      const retryCount = options._retryCount || 0;
      const errorMessage = String(err?.message || "");
      const retryAfterMs = getRetryAfterMs(err, 2500);
      const isSizeError = status === 413 || /too large|context[_\s]?length|max[_\s]?tokens/i.test(errorMessage);
      const isRateLimit = status === 429 || /rate[_\s-]?limit|tokens per|TPM|RPD|TPD/i.test(errorMessage);
      const isTpdLimit = status === 429 && /tokens per day|TPD/i.test(errorMessage);

      recordFailure(modelToUse, {
        status,
        error: errorMessage,
        retryAfterMs,
        latencyMs: Date.now() - requestStart,
        inputTokens: estimatedTokens,
      });

      if (isRateLimit) {
        markGroqKeyRateLimit(selectedGroqKey, errorMessage, retryAfterMs);
      }

      if (isToolUseFormattingError(err) && options.tools && options.tools.length > 0 && retryCount < 2) {
        reportRuntimeStatus({
          state: "experiencing_issues",
          severity: "warn",
          source: "model-router",
          message: `Tool call formatting failed for ${modelToUse}. Retrying without tools.`,
          details: {
            status,
            model: modelToUse,
            retryCount: retryCount + 1,
          },
        });
        return await retryWithDelay(
          { ...options, tools: undefined, _retryCount: retryCount + 1 },
          Math.min(3000, Math.max(800, retryAfterMs)),
        );
      }

      if (isRateLimit && hasAlternativeGroqApiKey(settings, selectedGroqKey) && retryCount < 3) {
        reportRuntimeStatus({
          state: "resource_risk",
          severity: "warn",
          source: "model-router",
          message: `Rate/quota hit on active Groq key. Rotating to another key for ${modelToUse}.`,
          details: {
            model: modelToUse,
            retryAfterMs,
            retryCount: retryCount + 1,
          },
        });
        return await retryWithDelay(
          { ...options, _retryCount: retryCount + 1 },
          Math.min(3000, Math.max(500, retryAfterMs)),
        );
      }

      if (isTpdLimit) {
        const pauseMs = getRetryAfterMs(err, 60_000);
        const retryCount = options._retryCount || 0;
        const freeFallback =
          getNextMostPowerfulFreeModel(modelToUse, { avoidCurrentProvider: true }) ||
          getNextMostPowerfulFreeModel(modelToUse);
        reportRuntimeStatus({
          state: "resource_risk",
          severity: "warn",
          source: "model-router",
          message: freeFallback
            ? `Provider quota exhausted for ${modelToUse}. Switching to free fallback ${freeFallback}.`
            : `Provider quota exhausted for ${modelToUse}. Entering conservation mode.`,
          details: {
            status,
            model: modelToUse,
            retryAfterMs: pauseMs,
            freeFallback: freeFallback || "",
          },
        });
        recordIncident("alert", "llm:quota", `Quota exhausted for ${modelToUse}.`, {
          retryAfterMs: pauseMs,
          freeFallback: freeFallback || "",
          error: errorMessage.slice(0, 500),
        });

        if (freeFallback && retryCount < 2 && freeFallback !== modelToUse) {
          return await retryWithDelay(
            { ...options, model: freeFallback, lean: true, _retryCount: retryCount + 1 },
            Math.min(10_000, Math.max(2_000, pauseMs)),
          );
        }
        throw err;
      }

      if (isRateLimit && retryCount < 3) {
        if (!isLean) {
          console.warn(`  ⏳ Rate limit hit for ${modelToUse}. Retrying with Lean Mode (Retry #${retryCount + 1})...`);
          return await retryWithDelay({ ...options, lean: true, _retryCount: retryCount + 1 }, 2000);
        }

        // Hard Lean Mode: Strip messages and tools to absolute minimum
        console.warn(`  🚨 Severe rate limit. Stripping context to restore service (Retry #${retryCount + 1})...`);
        const lastUser = options.messages.filter((m) => m.role === "user").pop();
        return await retryWithDelay(
          {
            ...options,
            messages: lastUser ? [lastUser] : [],
            tools: [],
            lean: true,
            _retryCount: retryCount + 1,
          },
          Math.min(10000, 3000 * (retryCount + 1))
        );
      }

      if (isRetriableError(err) && retryCount < 3) {
        // If we've already tried multiple times, bypass the router and stick to the safest model
        let nextModel: string;
        if (retryCount >= 2) {
          console.warn(`  ⚠️ High retry count. Bypassing router for safest fallback (llama-3.1-8b-instant).`);
          nextModel = "llama-3.1-8b-instant";
        } else {
          nextModel = getNextBestModel(modelToUse, {
            inputText: lastUserText,
            estimatedTokens,
            queueDepth: inFlightChatRequests,
            toolsCount: options.tools?.length || 0,
            leanMode: isLean,
            maxTokens: options.maxTokens ?? 4096,
          });
        }

        if (nextModel !== modelToUse || retryCount >= 2) {
          reportRuntimeStatus({
            state: "experiencing_issues",
            severity: "warn",
            source: "model-router",
            message: `Model ${modelToUse} failed. Retrying with ${nextModel}.`,
            details: { status, retryCount: retryCount + 1, error: err?.message },
          });

          if (retryCount > MAX_RECURSION + 1) {
            console.error(`  ❌ CRITICAL: LLM retry limit exhausted (${retryCount}). Aborting request.`);
            throw err;
          }

          return await retryWithDelay(
            { ...options, model: nextModel, _retryCount: retryCount + 1 },
            getRetryAfterMs(err, 2000),
          );
        }
      }

      throw err;
    }
  } finally {
    inFlightChatRequests = Math.max(0, inFlightChatRequests - 1);
  }
}
