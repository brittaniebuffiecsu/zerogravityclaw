export interface Agent {
  id: string;
  name: string;
  type: string;
  status: 'idle' | 'active' | 'busy' | 'offline';
  systemPrompt?: string;
  createdAt: Date;
  lastActive?: Date;
  tasksCompleted: number;
  uptime: string;
}

export interface Task {
  id: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  priority: number;
  agentId?: string;
  result?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface Message {
  id: string;
  role: 'user' | 'agent' | 'system';
  content: string;
  timestamp: Date;
  agentId?: string;
  agentName?: string;
}

export interface Voice {
  id: string;
  name: string;
  voiceId: string;
  provider: string;
  description?: string;
  category?: string;
  gender?: string;
  isDefault?: boolean;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  category: 'native' | 'developer' | 'community' | 'system';
  enabled: boolean;
  version?: string;
  author?: string;
  config?: Record<string, unknown>;
}

export interface Automation {
  id: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
  lastRun?: Date;
  nextRun?: Date;
  config?: Record<string, unknown>;
}

export interface SystemMetrics {
  cpu: number;
  memory: number;
  disk: number;
  network: string;
  freeSpace: string;
  uptime: string;
  timestamp: Date;
}

export interface MoneyStats {
  totalSaved: number;
  opportunitiesFound: number;
  freeAlternativesUsed: number;
  automationHours: number;
  lastUpdated: Date;
}

export interface VoiceSettings {
  enabled: boolean;
  speed: number;
  pitch: number;
  style: string;
  elevenLabsVoiceId?: string;
}

export interface Settings {
  onboardingComplete: boolean;
  model: string;
  apiKeys: {
    groq: string;
    telegram: string;
    openRouter: string;
    openai: string;
    anthropic: string;
    gemini: string;
    perplexity: string;
    huggingFace: string;
    moonshot: string;
    github: string;
    elevenLabs: string;
    licenseKey: string;
  };
  personality: {
    voice: VoiceSettings;
  };
}

export interface WebSocketMessage {
  type: string;
  data?: unknown;
  timestamp?: Date;
}

export interface ModelConfig {
  id: string;
  name: string;
  provider: string;
  description?: string;
  maxTokens?: number;
  requiresAuth?: boolean;
}
