// ── Multi-Provider LLM Router ────────────────────────────────────
// ZeroClaw/OpenClaw-inspired pluggable LLM provider system.
// Supports Groq, OpenRouter, Ollama, llama.cpp, vLLM, Osaurus,
// Anthropic, OpenAI, and custom OpenAI-compatible endpoints.
// Provider configs are hot-reloadable via the dashboard.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";
import { getSettings } from "./dashboard/settings.js";
import { getTopFreeModelsByType } from "./content-model-catalog.js";
import { errorMessage, logError } from "./errors.js";
import { quarantineCorruptFile } from "./data-store.js";

const DATA_DIR = join(process.cwd(), "data");
const PROVIDERS_FILE = join(DATA_DIR, "providers.json");
const DEPRECATED_PROVIDER_MODELS = new Set<string>(["mixtral-8x7b-32768", "gemma2-9b-it"]);

// ── Provider Definition ──────────────────────────────────────────

export interface LlmProvider {
  id: string;
  name: string;
  apiUrl: string;
  apiKeyEnvVar: string;
  models: string[];
  isLocal: boolean;
  enabled: boolean;
  /** Supports tool calling */
  supportsTools: boolean;
  /** Supports streaming */
  supportsStreaming: boolean;
  /** Default model for this provider */
  defaultModel?: string;
}

// ── Built-in Providers ───────────────────────────────────────────

export const BUILTIN_PROVIDERS: LlmProvider[] = [
  {
    id: "groq",
    name: "Groq Cloud",
    apiUrl: "https://api.groq.com/openai/v1",
    apiKeyEnvVar: "GROQ_API_KEY",
    models: [
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
    ],
    isLocal: false,
    enabled: true,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "llama-3.3-70b-versatile",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    apiUrl: "https://openrouter.ai/api/v1",
    apiKeyEnvVar: "OPENROUTER_API_KEY",
    models: [
      // ── Free Models ──
      "meta-llama/llama-4-maverick:free",
      "meta-llama/llama-4-scout:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemini-2.5-flash-preview:free",
      "google/gemini-2.5-pro-exp-03-25:free",
      "google/gemini-2.0-flash-exp:free",
      "google/gemma-3-12b-it:free",
      "google/gemma-3-4b-it:free",
      "deepseek/deepseek-chat-v3-0324:free",
      "deepseek/deepseek-r1:free",
      "microsoft/mai-ds-r1:free",
      "nvidia/nemotron-3-nano-30b-a3b:free",
      "nvidia/nemotron-nano-12b-v2-vl:free",
      "nvidia/nemotron-nano-9b-v2:free",
      "qwen/qwen3-235b-a22b:free",
      "qwen/qwen3-30b-a3b:free",
      "qwen/qwen3-next-80b-a3b-instruct:free",
      "qwen/qwen3-coder:free",
      "qwen/qwen3-4b:free",
      "qwen/qwen3-vl-235b-a22b-thinking",
      "qwen/qwen3-vl-30b-a3b-thinking",
      "z-ai/glm-4.5-air:free",
      "google/gemma-3-27b-it:free",
      "openai/gpt-oss-120b:free",
      "openai/gpt-oss-20b:free",
      "openrouter/free",
      "stepfun/step-3.5-flash:free",
      "mistralai/mistral-small-3.1-24b-instruct:free",
      "arcee-ai/trinity-large-preview:free",
      // ── Kimi K2.5 (Agent Swarm) ──
      "moonshotai/kimi-k2",
      "moonshotai/kimi-k2-instruct",
      // ── MiniMax ──
      "minimax/minimax-m1",
      "minimax/minimax-01",
      // ── Uncensored / Abliterated ──
      "cognitivecomputations/dolphin-mistral-24b-venice-edition:free",
      "nousresearch/hermes-3-llama-3.1-405b:free",
      "cognitivecomputations/dolphin-mixtral-8x7b",
      "nousresearch/hermes-3-llama-3.1-405b",
      "huggingfaceh4/zephyr-orpo-141b-A35b-v0.1",
      "sao10k/l3.3-euryale-70b",
      "sophosympatheia/rogue-rose-103b-v0.8",
      // ── Agent Zero Base Models ──
      "nousresearch/nous-hermes-2-mixtral-8x7b-dpo",
      "liquid/lfm-40b",
      "cohere/command-r-plus-08-2024",
      // ── Premium Cloud ──
      "anthropic/claude-sonnet-4",
      "anthropic/claude-3-5-sonnet",
      "openai/gpt-4o",
      "openai/o3-mini",
      "openai/codex-mini",
      "perplexity/sonar-pro",
      "perplexity/sonar-reasoning-pro",
    ],
    isLocal: false,
    enabled: true,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "deepseek/deepseek-chat-v3-0324:free",
  },
  {
    id: "huggingface-router",
    name: "Hugging Face Router",
    apiUrl: "https://router.huggingface.co/v1",
    apiKeyEnvVar: "HF_TOKEN",
    models: [
      "Qwen/Qwen3.5-397B-A17B:cheapest",
      "zai-org/GLM-5:cheapest",
      "zai-org/GLM-4.7-Flash:cheapest",
      "moonshotai/Kimi-K2.5:cheapest",
      "deepseek-ai/DeepSeek-V3.2:cheapest",
      "deepseek-ai/DeepSeek-R1:cheapest",
      "openai/gpt-oss-120b:cheapest",
      "google/gemma-3-27b-it:cheapest",
      "meta-llama/Llama-3.3-70B-Instruct:cheapest",
      "meta-llama/Llama-3.1-8B-Instruct:cheapest",
      "Qwen/Qwen3-Coder-30B-A3B-Instruct:cheapest",
      "Qwen/Qwen3-Coder-Next:cheapest",
      "Qwen/Qwen2.5-Coder-7B-Instruct:cheapest",
      "Qwen/Qwen2.5-7B-Instruct:cheapest",
      "Qwen/Qwen3-32B:cheapest",
      "Qwen/Qwen3-14B:cheapest",
      "Qwen/Qwen3-VL-8B-Instruct:cheapest",
      "Qwen/Qwen3-VL-4B-Instruct:cheapest",
      "Qwen/Qwen3-VL-2B-Instruct:cheapest",
      "zai-org/GLM-4.5V:cheapest",
      "zai-org/GLM-4.6V-Flash:cheapest",
      "deepseek-ai/DeepSeek-OCR:cheapest",
      "ServiceNow-AI/Apriel-1.6-15b-Thinker:cheapest",
    ],
    isLocal: false,
    enabled: true,
    supportsTools: false,
    supportsStreaming: true,
    defaultModel: "Qwen/Qwen3.5-397B-A17B:cheapest",
  },
  {
    id: "venice",
    name: "Venice AI (Uncensored)",
    apiUrl: "https://api.venice.ai/api/v1",
    apiKeyEnvVar: "VENICE_API_KEY",
    models: [
      "llama-3.3-70b",
      "deepseek-r1-671b",
      "qwen-2.5-coder",
      "dolphin-2.9.2-qwen2-72b",
    ],
    isLocal: false,
    enabled: true,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "llama-3.3-70b",
  },
  {
    id: "google",
    name: "Google AI (Gemini)",
    apiUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKeyEnvVar: "GEMINI_API_KEY",
    models: [
      "gemini-2.5-pro",
      "gemini-2.5-flash",
      "gemini-2.0-flash",
      "gemini-2.0-flash-lite",
    ],
    isLocal: false,
    enabled: true,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "gemini-2.5-pro",
  },
  {
    id: "ollama",
    name: "Ollama (Local)",
    apiUrl: "http://localhost:11434/v1",
    apiKeyEnvVar: "OLLAMA_API_KEY",
    models: [
      "llama3.2",
      "llama3.1",
      "mistral",
      "mixtral",
      "codellama",
      "qwen2.5",
      "deepseek-coder-v2",
      "phi3",
      "gemma2",
      "dolphin-mixtral",
      "nous-hermes2",
    ],
    isLocal: true,
    enabled: false,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "llama3.2",
  },
  {
    id: "llamacpp",
    name: "llama.cpp Server",
    apiUrl: "http://localhost:8080/v1",
    apiKeyEnvVar: "LLAMACPP_API_KEY",
    models: ["local-model"],
    isLocal: true,
    enabled: false,
    supportsTools: false,
    supportsStreaming: true,
    defaultModel: "local-model",
  },
  {
    id: "vllm",
    name: "vLLM Server",
    apiUrl: "http://localhost:8000/v1",
    apiKeyEnvVar: "VLLM_API_KEY",
    models: ["meta-llama/Llama-3.1-8B-Instruct"],
    isLocal: true,
    enabled: false,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "meta-llama/Llama-3.1-8B-Instruct",
  },
  {
    id: "osaurus",
    name: "Osaurus (macOS MLX)",
    apiUrl: "http://localhost:1337/v1",
    apiKeyEnvVar: "OSAURUS_API_KEY",
    models: ["qwen3-30b-a3b-8bit", "llama-3.2-3b-instruct"],
    isLocal: true,
    enabled: false,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "qwen3-30b-a3b-8bit",
  },
  {
    id: "anthropic",
    name: "Anthropic Direct",
    apiUrl: "https://api.anthropic.com/v1",
    apiKeyEnvVar: "ANTHROPIC_API_KEY",
    models: [
      "claude-sonnet-4-20250514",
      "claude-3-5-sonnet-20241022",
      "claude-3-haiku-20240307",
    ],
    isLocal: false,
    enabled: false,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "claude-sonnet-4-20250514",
  },
  {
    id: "openai",
    name: "OpenAI Direct",
    apiUrl: "https://api.openai.com/v1",
    apiKeyEnvVar: "OPENAI_API_KEY",
    models: ["gpt-4o", "gpt-4o-mini", "o3-mini", "o4-mini", "codex-mini"],
    isLocal: false,
    enabled: false,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "gpt-4o",
  },
  {
    id: "notebooklm",
    name: "Google NotebookLM",
    apiUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKeyEnvVar: "GEMINI_API_KEY",
    models: ["gemini-2.5-flash"],
    isLocal: false,
    enabled: true,
    supportsTools: false,
    supportsStreaming: true,
    defaultModel: "gemini-2.5-flash",
  },
  {
    id: "zhipu",
    name: "Zhipu AI (GLM-5)",
    apiUrl: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    apiKeyEnvVar: "ZHIPU_API_KEY",
    models: ["glm-5", "glm-4", "glm-4-flash", "glm-4-vision-preview"],
    isLocal: false,
    enabled: true,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "glm-5",
  },
  {
    id: "mammouth",
    name: "Mammouth AI",
    apiUrl: "https://api.mammouth.ai/v1",
    apiKeyEnvVar: "MAMMOUTH_API_KEY",
    models: [
      "gpt-4o",
      "claude-3-5-sonnet-20241022",
      "gemini-1.5-pro",
      "mistral-large-latest",
      "meta-llama/Meta-Llama-3.1-405B-Instruct",
      "flux-pro"
    ],
    isLocal: false,
    enabled: true,
    supportsTools: true,
    supportsStreaming: true,
    defaultModel: "gpt-4o",
  },
];

// ── Provider Registry ────────────────────────────────────────────

class ProviderRegistry {
  private providers: LlmProvider[] = [];
  private loaded = false;

  private sanitizeProviderModels(): boolean {
    let changed = false;
    for (const provider of this.providers) {
      const originalModels = Array.isArray(provider.models) ? provider.models : [];
      const filtered = originalModels.filter((model) => !DEPRECATED_PROVIDER_MODELS.has(model));
      if (filtered.length !== originalModels.length) {
        provider.models = filtered;
        changed = true;
      }

      if (provider.defaultModel && DEPRECATED_PROVIDER_MODELS.has(provider.defaultModel)) {
        provider.defaultModel = provider.models[0];
        changed = true;
      }
    }
    return changed;
  }

  private syncCatalogChatModels(): boolean {
    const byProvider = new Map<string, Set<string>>();
    const catalog = getTopFreeModelsByType();

    for (const group of catalog) {
      for (const model of group.models) {
        if (model.endpoint !== "chat_completions" || !model.integrated) continue;
        if (!byProvider.has(model.provider)) {
          byProvider.set(model.provider, new Set<string>());
        }
        byProvider.get(model.provider)!.add(model.model);
      }
    }

    let changed = false;
    for (const provider of this.providers) {
      const catalogModels = byProvider.get(provider.id);
      if (!catalogModels || catalogModels.size === 0) continue;

      const original = Array.isArray(provider.models) ? provider.models : [];
      const merged = Array.from(new Set([...original, ...catalogModels]));
      if (merged.length !== original.length) {
        provider.models = merged;
        changed = true;
      }

      if (provider.defaultModel && !provider.models.includes(provider.defaultModel)) {
        provider.defaultModel = provider.models[0];
        changed = true;
      }
    }

    return changed;
  }

  private load(): void {
    if (this.loaded) return;
    this.providers = [...BUILTIN_PROVIDERS];

    if (existsSync(PROVIDERS_FILE)) {
      try {
        const saved: LlmProvider[] = JSON.parse(readFileSync(PROVIDERS_FILE, "utf-8"));
        for (const saved_prov of saved) {
          const existing = this.providers.find((p) => p.id === saved_prov.id);
          if (existing) {
            // Merge saved state (enabled/apiUrl/defaults), but preserve new built-in models.
            const builtinModels = Array.isArray(existing.models) ? [...existing.models] : [];
            Object.assign(existing, saved_prov);
            const savedModels = Array.isArray(saved_prov.models) ? saved_prov.models : [];
            if (builtinModels.length > 0) {
              existing.models = Array.from(new Set([...savedModels, ...builtinModels]));
            }
            if (existing.defaultModel && !existing.models.includes(existing.defaultModel)) {
              existing.defaultModel = existing.models[0];
            }
          } else {
            // Custom provider
            this.providers.push(saved_prov);
          }
        }
      } catch (error) {
        logError("providers", `Failed to load ${PROVIDERS_FILE}: ${errorMessage(error)}`);
        quarantineCorruptFile("providers", PROVIDERS_FILE);
        this.providers = [...BUILTIN_PROVIDERS];
      }
    }
    if (this.syncCatalogChatModels() || this.sanitizeProviderModels()) {
      this.save();
    }
    this.loaded = true;
  }

  private save(): void {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(PROVIDERS_FILE, JSON.stringify(this.providers, null, 2), "utf-8");
  }

  /** Get all providers */
  getAll(): LlmProvider[] {
    this.load();
    return [...this.providers];
  }

  /** Get enabled providers */
  getEnabled(): LlmProvider[] {
    this.load();
    return this.providers.filter((p) => p.enabled && this.hasApiKey(p));
  }

  /** Check if a provider has an API key configured */
  hasApiKey(provider: LlmProvider): boolean {
    if (provider.isLocal) return true; // Local providers don't need API keys
    const envKey = String(process.env[provider.apiKeyEnvVar] || "").trim();
    if (envKey) return true;

    if (provider.id === "huggingface-router") {
      if (String(process.env.HUGGINGFACE_API_KEY || "").trim()) return true;
    }

    const settings = getSettings() as any;
    const apiKeys = settings?.apiKeys || {};
    const settingsMap: Record<string, string> = {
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
    const settingsKey = settingsMap[provider.id];
    if (!settingsKey) return false;
    return Boolean(String(apiKeys?.[settingsKey] || "").trim());
  }

  /** Get provider by ID */
  getProvider(id: string): LlmProvider | undefined {
    this.load();
    return this.providers.find((p) => p.id === id);
  }

  /** Toggle provider on/off */
  toggle(id: string, enabled: boolean): boolean {
    this.load();
    const provider = this.providers.find((p) => p.id === id);
    if (!provider) return false;
    provider.enabled = enabled;
    this.save();
    return true;
  }

  /** Update provider configuration */
  updateProvider(id: string, updates: Partial<LlmProvider>): boolean {
    this.load();
    const provider = this.providers.find((p) => p.id === id);
    if (!provider) return false;
    Object.assign(provider, updates);
    this.save();
    return true;
  }

  /** Add a custom provider */
  addCustom(provider: LlmProvider): string {
    this.load();
    this.providers.push(provider);
    this.save();
    return provider.id;
  }

  /** Remove a custom provider */
  removeCustom(id: string): boolean {
    this.load();
    // Don't allow removal of built-in providers
    const builtinIds = BUILTIN_PROVIDERS.map((p) => p.id);
    if (builtinIds.includes(id)) return false;
    const idx = this.providers.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.providers.splice(idx, 1);
    this.save();
    return true;
  }

  /**
   * Resolve a model string to its provider.
   * If model contains "/" and matches a known provider, use that.
   * Otherwise fall back to the default provider.
   */
  resolveProvider(modelId: string): { provider: LlmProvider; model: string } | null {
    this.load();
    const enabled = this.getEnabled();

    // Check if any provider explicitly lists this model
    for (const prov of enabled) {
      if (prov.models.includes(modelId)) {
        return { provider: prov, model: modelId };
      }
    }

    // For OpenRouter-style models (e.g., "deepseek/deepseek-r1:free")
    if (modelId.includes("/")) {
      const openrouter = enabled.find((p) => p.id === "openrouter");
      if (openrouter) return { provider: openrouter, model: modelId };
    }

    // Fall back to first enabled provider's default model
    if (enabled.length > 0) {
      return { provider: enabled[0], model: enabled[0].defaultModel || enabled[0].models[0] };
    }

    return null;
  }

  /** Get fallback chain for resilience */
  getFallbackChain(): LlmProvider[] {
    return this.getEnabled().sort((a, b) => {
      // Prefer cloud providers first (more reliable), then local
      if (a.isLocal !== b.isLocal) return a.isLocal ? 1 : -1;
      return 0;
    });
  }
}

// Singleton
export const providerRegistry = new ProviderRegistry();
