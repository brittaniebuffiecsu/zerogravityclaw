// ── LLM Client ──────────────────────────────────────────────────
// Multi-provider LLM wrapper — supports Groq, OpenRouter, Ollama,
// llama.cpp, vLLM, Osaurus, Anthropic, and OpenAI via the
// ZeroClaw-inspired provider registry + legacy prefix routing.

import Groq from "groq-sdk";
import OpenAI from "openai";
import { config } from "./config.js";
import { buildSystemPrompt } from "./system-prompt.js";
import { getSettings } from "./dashboard/settings.js";
import { providerRegistry } from "./providers.js";
import { getNextBestModel, recordFailure, recordSuccess } from "./llm/router.js";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletion,
} from "groq-sdk/resources/chat/completions.js";

const groqClient = new Groq({ apiKey: config.groqApiKey });
// Cache dynamically generated OpenAI-compatible clients
const clients: Record<string, OpenAI> = {};

function getOpenAIClient(provider: string, baseURL: string, apiKey: string, extraHeaders: Record<string, string> = {}) {
  if (!apiKey) return null;
  const cacheKey = `${provider}-${apiKey}`;
  
  if (!clients[cacheKey]) {
    clients[cacheKey] = new OpenAI({
      baseURL,
      apiKey,
      defaultHeaders: extraHeaders
    });
  }
  return clients[cacheKey];
}

export type { ChatCompletionMessageParam, ChatCompletionTool, ChatCompletion };

export interface ChatOptions {
  messages: ChatCompletionMessageParam[];
  tools?: ChatCompletionTool[];
  /** Override the default system prompt (used by multi-agent roles) */
  systemPrompt?: string;
  /** Override max tokens */
  maxTokens?: number;
}

/**
 * Send messages to Groq and get a response.
 * Returns the full ChatCompletion object (may contain text and/or tool_calls).
 */
export async function chat(options: ChatOptions) {
  const systemPrompt = options.systemPrompt ?? buildSystemPrompt();
  const settings = getSettings();
  let modelToUse = settings.model || config.model; // Fallback to Groq env model

  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    ...options.messages,
  ];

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
    "cohere/": { url: "https://api.openrouter.ai/api/v1", key: settings.apiKeys.openRouter }
  };

  // --- AUTONOMOUS MODEL ROUTING ---
  if (modelToUse === "auto") {
    // 1. Gather context of what user is asking
    const lastUserMessage = options.messages.filter(m => m.role === "user").pop()?.content || "";
    
    // 2. Identify available premium capabilities based on keys
    const hasOpenRouter = !!settings.apiKeys.openRouter;
    const hasOpenAI = !!settings.apiKeys.openai;
    const hasAnthropic = !!settings.apiKeys.anthropic;
    const hasGemini = !!settings.apiKeys.gemini;
    const hasPerplexity = !!settings.apiKeys.perplexity;
    
    let availableModelList = "Fast Free Models (Groq): llama-3.1-8b-instant, llama-3.3-70b-versatile, mixtral-8x7b-32768\\n";
    if (hasOpenRouter) availableModelList += "OpenRouter (Everything, Uncensored, Claude, Web Search): anthropic/claude-3.5-sonnet, anthropic/claude-3-opus, google/gemini-pro-1.5, cohere/command-r-plus-08-2024\\n";
    if (hasOpenAI) availableModelList += "OpenAI: openai/gpt-4o, openai/o3-mini\\n";
    if (hasAnthropic) availableModelList += "Anthropic Direct: anthropic/claude-3-5-sonnet-20241022\\n";
    if (hasGemini) availableModelList += "Google Direct: google/gemini-2.0-pro-exp-0205\\n";
    if (hasPerplexity) availableModelList += "Perplexity (Best for Search/Reasoning): perplexity/sonar-pro, perplexity/sonar-reasoning-pro\\n";

    // 3. Use ultra-fast Llama 3 8B on Groq to make a routing decision
    try {
      const routerResponse = await groqClient.chat.completions.create({
        model: "llama-3.1-8b-instant",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are the Autonomous Model Router. Analyze the user prompt and decide the absolute best LLM to handle it based on Cost, Complexity, and Features required.
Available Models & Capabilities:
${availableModelList}
Return JSON: { "selectedModel": "exact-model-name-from-the-list" }
Rules:
- For simple greetings, chit-chat, or fast tasks: Use llama-3.1-8b-instant or llama-3.3-70b-versatile
- For intense coding/logic: Prefer claude-3-5-sonnet, gpt-4o, o3-mini, or gemini-2.0-pro (if available).
- For web search/current events: Prefer perplexity models or command-r-plus if available.`
          },
          { role: "user", content: String(lastUserMessage) }
        ],
        max_tokens: 150
      });
      
      const content = routerResponse.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        if (parsed.selectedModel) {
          modelToUse = parsed.selectedModel;
          console.log(`[Auto-Router] Selected optimal model for task: ${modelToUse}`);
        } else {
           modelToUse = "llama-3.1-8b-instant"; // Fallback to fast free
        }
      }
    } catch (err) {
      console.error("[Auto-Router] Failed to route request, falling back to Llama 3.1 8B", err);
      modelToUse = "llama-3.1-8b-instant";
    }
  }
  // --- END AUTONOMOUS MODEL ROUTING ---

  // Check router for active bans/limits and swap to the next best model instantly
  modelToUse = getNextBestModel(modelToUse);

  let matchingProvider = null;
  let prefixKey = "";

  // ── Provider Registry Resolution (ZeroClaw-inspired) ───────────
  // Try provider registry first — enables Ollama, llama.cpp, vLLM, Osaurus
  const registryMatch = providerRegistry.resolveProvider(modelToUse);
  if (registryMatch && (registryMatch.provider.isLocal || registryMatch.provider.id === 'groq')) {
    // Local provider or native Groq  — route directly via OpenAI-compatible API
    const prov = registryMatch.provider;
    const localApiKey = process.env[prov.apiKeyEnvVar] || config.groqApiKey || "not-needed";
    if (prov.id === 'groq') {
       // Just pass through to native groq client at bottom if we resolved to groq
    } else {
        const client = getOpenAIClient(prov.id, prov.apiUrl, localApiKey);
        if (client) {
          try {
            console.log(`  🏠 [${prov.name}] Using local model: ${registryMatch.model}`);
            const response = await client.chat.completions.create({
              model: registryMatch.model,
              max_tokens: options.maxTokens ?? 4096,
              messages: messages as any,
              tools: options.tools && options.tools.length > 0 ? (options.tools as any) : undefined,
            });
            recordSuccess(modelToUse);
            return response as unknown as ChatCompletion;
          } catch (localErr: any) {
            console.warn(`  ⚠️ [${prov.name}] Local model failed, falling back...`, localErr);
            if (localErr.status === 429 || localErr.status >= 500) {
              recordFailure(modelToUse);
            }
            // Fall through to cloud providers
          }
        }
    }
  }

  // ── Legacy Prefix Routing ──────────────────────────────────────
  for (const [prefix, config] of Object.entries(providers)) {
    if (modelToUse.startsWith(prefix)) {
      matchingProvider = config;
      prefixKey = prefix;
      break;
    }
  }

  // If it's a known non-Groq model
  if (matchingProvider || modelToUse.includes("/")) {
    // Default fallback to OpenRouter if we don't have a specific native endpoint map
    const url = matchingProvider?.url || "https://openrouter.ai/api/v1";
    let apiKey = matchingProvider?.key;
    
    // If specific key isn't set, try to default to openrouter
    if (!apiKey && url === "https://api.openrouter.ai/api/v1") {
        apiKey = settings.apiKeys.openRouter;
    }

    if (!apiKey) {
      throw new Error(`Cannot use model (${modelToUse}) because the required API key is missing. Add it in the Dashboard Configuration tab.`);
    }

    const extraHeaders: Record<string, string> = url.includes("openrouter") ? {
      "HTTP-Referer": "https://github.com/gravityclaw",
      "X-Title": "ZeroZeroGravityClaw",
    } : {};

    const client = getOpenAIClient("dynamic", url, apiKey, extraHeaders);
    if (!client) throw new Error("Failed to initialize dynamic client.");

    // Clean model name if necessary for native providers (e.g., openai/gpt-4o -> gpt-4o for pure OpenAI)
    let finalModelString = modelToUse;
    if (url !== "https://openrouter.ai/api/v1" && modelToUse.startsWith(prefixKey)) {
        finalModelString = modelToUse.replace(prefixKey, "");
    }

    try {
      const response = await client.chat.completions.create({
        model: finalModelString,
        max_tokens: options.maxTokens ?? 4096,
        messages: messages as any,
        tools: options.tools && options.tools.length > 0 ? (options.tools as any) : undefined,
      });
      
      recordSuccess(modelToUse);
      return response as unknown as ChatCompletion;
    } catch (err: any) {
      if (err.status === 429 || err.status >= 500) {
        console.error(`[LLM Router] API Provider failed or rate limited for model ${modelToUse}. Registering strike.`);
        recordFailure(modelToUse);
      }
      throw err;
    }
  } else {
    // Native Groq (Models like llama-3.3-70b-versatile, mixtral-8x7b-32768)
    try {
      const response = await groqClient.chat.completions.create({
        model: modelToUse,
        max_tokens: options.maxTokens ?? 4096,
        messages,
        tools: options.tools && options.tools.length > 0 ? options.tools : undefined,
      });

      recordSuccess(modelToUse);
      return response;
    } catch (err: any) {
      if (err.status === 429 || err.status >= 500) {
        console.error(`[LLM Router] Groq rate limited for model ${modelToUse}. Registering strike.`);
        recordFailure(modelToUse);
      }
      throw err;
    }
  }
}
