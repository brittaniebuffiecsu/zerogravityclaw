import { LlmProvider, providerRegistry } from "../providers.js";

interface ProviderFailure {
  count: number;
  lastFailureAt: number;
}

// Memory-based tracking of which models/providers are currently rate-limited or failing
const failureTracker: Record<string, ProviderFailure> = {};

// Ban duration for a provider after consecutive failures (5 minutes)
const BAN_DURATION_MS = 5 * 60 * 1000;
const MAX_FAILURES = 3;

/** List of fallback models from best capabilities to worst (ordered by tier) */
const FALLBACK_CHAIN = [
  // Tier 1: Heavy Reasoning
  "deepseek/deepseek-r1:free",
  "perplexity/sonar-reasoning-pro",
  
  // Tier 2: Heavy Coding / Complex Logic
  "anthropic/claude-3.5-sonnet",
  "openai/gpt-4o",
  "gemini-2.5-pro",
  "moonshotai/kimi-k2-instruct",
  
  // Tier 3: Uncensored / Open
  "cognitivecomputations/dolphin-mixtral-8x7b",
  
  // Tier 4: Fast & Free (Ultimate Fallback)
  "llama-3.1-8b-instant",
  "deepseek/deepseek-chat-v3-0324:free",
  "glm-5"
];

export function recordFailure(modelId: string) {
  const now = Date.now();
  if (!failureTracker[modelId]) {
    failureTracker[modelId] = { count: 0, lastFailureAt: 0 };
  }
  
  failureTracker[modelId].count += 1;
  failureTracker[modelId].lastFailureAt = now;
  
  console.warn(`[Router] Model ${modelId} failed. Failure count: ${failureTracker[modelId].count}`);
}

export function recordSuccess(modelId: string) {
  if (failureTracker[modelId]) {
    failureTracker[modelId].count = 0;
  }
}

export function isModelBanned(modelId: string): boolean {
  const tracker = failureTracker[modelId];
  if (!tracker) return false;
  
  const now = Date.now();
  if (tracker.count >= MAX_FAILURES) {
    if (now - tracker.lastFailureAt < BAN_DURATION_MS) {
       return true; 
    } else {
       // Ban expired
       tracker.count = 0;
       return false;
    }
  }
  return false;
}

/**
 * Attempts to find a working equivalent model if the requested model is failing.
 * Follows the pre-defined fallback tier chain.
 */
export function getNextBestModel(requestedModel: string): string {
  // If the requested model isn't banned, just use it
  if (!isModelBanned(requestedModel)) {
    return requestedModel;
  }

  console.warn(`[Router] Primary model '${requestedModel}' is rate-limited or failing. Seeking fallback...`);

  // Find where the requested model sits in the chain, then step down
  const currentIndex = FALLBACK_CHAIN.indexOf(requestedModel);
  let searchStartIndex = currentIndex !== -1 ? currentIndex + 1 : 0;

  for (let i = searchStartIndex; i < FALLBACK_CHAIN.length; i++) {
    const candidate = FALLBACK_CHAIN[i];
    
    // Check if we actually have the keys enabled for this candidate
    const registryMatch = providerRegistry.resolveProvider(candidate);
    
    // If the provider registry says we can use it, and it isn't also banned
    if (registryMatch && !isModelBanned(candidate)) {
       console.log(`[Router] Auto-switching to fallback model: '${candidate}'`);
       return candidate;
    }
  }

  console.error("[Router] FATAL: All fallback models are exhausted or banned! Falling back to absolute zero.");
  return "llama-3.1-8b-instant"; // The ultimate failsafe Groq model
}
