import axios from 'axios';
import { ModelConfig } from '../types.js';

interface ProviderConfig { name: string; baseUrl: string; requiresAuth: boolean; defaultModel?: string; }

const providers: Record<string, ProviderConfig> = {
  ollama: { name: 'Ollama (Local)', baseUrl: 'http://localhost:11434', requiresAuth: false, defaultModel: 'llama2' },
  github: { name: 'GitHub Models', baseUrl: 'https://models.inference.ai.azure.com', requiresAuth: true },
  groq: { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', requiresAuth: true },
  gemini: { name: 'Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1', requiresAuth: true },
  huggingface: { name: 'HuggingFace', baseUrl: 'https://api-inference.huggingface.co', requiresAuth: true },
  openrouter: { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', requiresAuth: true },
  cerebras: { name: 'Cerebras', baseUrl: 'https://api.cerebras.ai/v1', requiresAuth: true },
  sambanova: { name: 'SambaNova', baseUrl: 'https://api.sambanova.ai/v1', requiresAuth: true },
  together: { name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', requiresAuth: true },
  deepinfra: { name: 'DeepInfra', baseUrl: 'https://api.deepinfra.com/v1', requiresAuth: true },
  fireworks: { name: 'Fireworks', baseUrl: 'https://api.fireworks.ai/v1', requiresAuth: true },
  mistral: { name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', requiresAuth: true },
  cohere: { name: 'Cohere', baseUrl: 'https://api.cohere.ai/v1', requiresAuth: true },
  ai21: { name: 'AI21 Labs', baseUrl: 'https://api.ai21.com/v1', requiresAuth: true },
  perplexity: { name: 'Perplexity', baseUrl: 'https://api.perplexity.ai', requiresAuth: true },
};

const freeModels: ModelConfig[] = [
  { id: 'ollama-llama2', name: 'Llama 2 (Local)', provider: 'ollama', description: 'Free local model via Ollama' },
  { id: 'ollama-mistral', name: 'Mistral (Local)', provider: 'ollama', description: 'Free local Mistral model' },
  { id: 'ollama-codellama', name: 'CodeLlama (Local)', provider: 'ollama', description: 'Free local code model' },
  { id: 'github-gpt-4o', name: 'GPT-4o (GitHub)', provider: 'github', description: 'Free tier available', requiresAuth: true },
  { id: 'github-phi-3', name: 'Phi-3 (GitHub)', provider: 'github', description: 'Microsoft Phi-3 model', requiresAuth: true },
  { id: 'groq-llama3', name: 'Llama 3 (Groq)', provider: 'groq', description: 'Fast inference', requiresAuth: true },
  { id: 'groq-mixtral', name: 'Mixtral (Groq)', provider: 'groq', description: 'Mixtral 8x7B', requiresAuth: true },
  { id: 'gemini-pro', name: 'Gemini Pro', provider: 'gemini', description: 'Google Gemini Pro', requiresAuth: true },
  { id: 'gemini-flash', name: 'Gemini Flash', provider: 'gemini', description: 'Fast Gemini model', requiresAuth: true },
  { id: 'hf-mistral', name: 'Mistral (HF)', provider: 'huggingface', description: 'HuggingFace Inference API', requiresAuth: true },
  { id: 'openrouter-claude', name: 'Claude (OpenRouter)', provider: 'openrouter', description: 'Anthropic Claude', requiresAuth: true },
  { id: 'openrouter-gpt4', name: 'GPT-4 (OpenRouter)', provider: 'openrouter', description: 'OpenAI GPT-4', requiresAuth: true },
  { id: 'cerebras-llama3', name: 'Llama 3 (Cerebras)', provider: 'cerebras', description: 'Fast inference', requiresAuth: true },
  { id: 'sambanova-llama3', name: 'Llama 3 (SambaNova)', provider: 'sambanova', description: 'Enterprise inference', requiresAuth: true },
  { id: 'together-llama3', name: 'Llama 3 (Together)', provider: 'together', description: 'Together AI inference', requiresAuth: true },
  { id: 'deepinfra-llama3', name: 'Llama 3 (DeepInfra)', provider: 'deepinfra', description: 'DeepInfra hosting', requiresAuth: true },
  { id: 'fireworks-llama3', name: 'Llama 3 (Fireworks)', provider: 'fireworks', description: 'Fireworks AI', requiresAuth: true },
  { id: 'mistral-small', name: 'Mistral Small', provider: 'mistral', description: 'Mistral AI model', requiresAuth: true },
  { id: 'cohere-command', name: 'Command (Cohere)', provider: 'cohere', description: 'Cohere command model', requiresAuth: true },
  { id: 'ai21-jurassic', name: 'Jurassic (AI21)', provider: 'ai21', description: 'AI21 Labs model', requiresAuth: true },
  { id: 'perplexity-sonar', name: 'Sonar (Perplexity)', provider: 'perplexity', description: 'Perplexity model', requiresAuth: true },
];

export class ModelRouter {
  private apiKeys: Map<string, string> = new Map();
  private preferredProvider: string = 'ollama';

  constructor() { this.loadApiKeys(); }

  private loadApiKeys(): void {
    Object.keys(providers).forEach(provider => {
      const envKey = process.env[`${provider.toUpperCase()}_API_KEY`];
      if (envKey) this.apiKeys.set(provider, envKey);
    });
  }

  setApiKey(provider: string, apiKey: string): void { this.apiKeys.set(provider, apiKey); }
  setPreferredProvider(provider: string): void { this.preferredProvider = provider; }
  getProviders(): ProviderConfig[] { return Object.values(providers); }
  getModels(): ModelConfig[] { return freeModels; }

  getAvailableModels(): ModelConfig[] {
    return freeModels.filter(model => {
      if (!model.requiresAuth) return true;
      return this.apiKeys.has(model.provider);
    });
  }

  async route(prompt: string, systemPrompt?: string, modelId?: string): Promise<string> {
    const model = modelId ? freeModels.find(m => m.id === modelId) : this.getAvailableModels()[0];
    if (!model) throw new Error('No available models found');
    const provider = providers[model.provider];
    if (!provider) throw new Error(`Unknown provider: ${model.provider}`);
    if (model.requiresAuth && !this.apiKeys.has(model.provider)) throw new Error(`API key required for ${provider.name}`);
    return this.callProvider(provider, model, prompt, systemPrompt);
  }

  private async callProvider(provider: ProviderConfig, model: ModelConfig, prompt: string, systemPrompt?: string): Promise<string> {
    const apiKey = this.apiKeys.get(model.provider);
    switch (model.provider) {
      case 'ollama': return this.callOllama(prompt, systemPrompt);
      case 'groq': return this.callGroq(apiKey!, model, prompt, systemPrompt);
      case 'gemini': return this.callGemini(apiKey!, model, prompt, systemPrompt);
      case 'openrouter': return this.callOpenRouter(apiKey!, model, prompt, systemPrompt);
      case 'anthropic': return this.callAnthropic(apiKey!, model, prompt, systemPrompt);
      default: throw new Error(`Provider ${model.provider} not yet implemented`);
    }
  }

  private async callOllama(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const response = await axios.post(`${providers.ollama.baseUrl}/api/generate`, {
        model: 'llama2', prompt, system: systemPrompt, stream: false,
      });
      return response.data.response;
    } catch (error) { throw new Error(`Ollama call failed: ${error}`); }
  }

  private async callGroq(apiKey: string, model: ModelConfig, prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const response = await axios.post(`${providers.groq.baseUrl}/chat/completions`, {
        model: model.id.replace('groq-', ''), messages: [{ role: 'system', content: systemPrompt || 'You are a helpful assistant.' }, { role: 'user', content: prompt }],
      }, { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' } });
      return response.data.choices[0].message.content;
    } catch (error) { throw new Error(`Groq call failed: ${error}`); }
  }

  private async callGemini(apiKey: string, model: ModelConfig, prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const response = await axios.post(`${providers.gemini.baseUrl}/models/gemini-pro:generateContent?key=${apiKey}`, {
        contents: [{ parts: [{ text: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt }] }],
      });
      return response.data.candidates[0].content.parts[0].text;
    } catch (error) { throw new Error(`Gemini call failed: ${error}`); }
  }

  private async callOpenRouter(apiKey: string, model: ModelConfig, prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const response = await axios.post(`${providers.openrouter.baseUrl}/chat/completions`, {
        model: model.id.replace('openrouter-', ''),
        messages: [
          { role: 'system', content: systemPrompt || 'You are a helpful assistant.' },
          { role: 'user', content: prompt }
        ],
      }, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://github.com/gravityclaw',
          'X-Title': 'ZeroZeroGravityClaw'
        }
      });
      return response.data.choices[0].message.content;
    } catch (error) { throw new Error(`OpenRouter call failed: ${error}`); }
  }

  private async callAnthropic(apiKey: string, model: ModelConfig, prompt: string, systemPrompt?: string): Promise<string> {
    // Anthropic usually routes via OpenRouter in this project or direct
    // For now, let's proxy to OpenRouter if that's the only key we have, or implement direct
    return this.callOpenRouter(apiKey, model, prompt, systemPrompt);
  }
}
