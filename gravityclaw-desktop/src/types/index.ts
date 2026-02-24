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

export type ConnectorType =
  | 'zapier_webhook'
  | 'make_webhook'
  | 'n8n_webhook'
  | 'albert_launcher'
  | 'notion_api'
  | 'apple_notes'
  | 'calendar_ics'
  | 'email_feed'
  | 'news_feed'
  | 'deals_feed';

export type ConnectorStatus = 'connected' | 'disabled' | 'needs_config' | 'error';

export interface ConnectorTemplateField {
  key: string;
  label: string;
  type: 'text' | 'url' | 'password' | 'textarea';
  required?: boolean;
  placeholder?: string;
}

export interface ConnectorTemplate {
  type: ConnectorType;
  label: string;
  category: 'automation' | 'calendar' | 'email' | 'news' | 'deals';
  description: string;
  capabilities: string[];
  fields: ConnectorTemplateField[];
}

export interface IntegrationConnector {
  id: string;
  name: string;
  type: ConnectorType;
  category: 'automation' | 'calendar' | 'email' | 'news' | 'deals';
  enabled: boolean;
  status: ConnectorStatus;
  description: string;
  capabilities: string[];
  config: Record<string, string>;
  lastSyncAt?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  location?: string;
  source: string;
  confidence: 'synced' | 'inferred';
}

export interface ReviewEmail {
  id: string;
  from: string;
  subject: string;
  receivedAt: string;
  reason: string;
  importance: number;
  action: string;
  source: string;
}

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  publishedAt?: string;
  relevance: number;
  tags: string[];
}

export interface PromoItem {
  id: string;
  title: string;
  url: string;
  provider: string;
  description: string;
  category: string;
  score: number;
  expiresAt?: string;
}

export interface MoodInsight {
  score: number;
  trend: 'up' | 'down' | 'steady';
  label: 'drained' | 'steady' | 'energized';
  signals: string[];
  recommendedApproach: string;
}

export interface ProductivityInsight {
  score: number;
  trend: 'up' | 'down' | 'steady';
  focusMinutes: number;
  completedTasks: number;
  pendingTasks: number;
  recommendations: string[];
}

export interface IntegrationHealth {
  total: number;
  connected: number;
  healthy: number;
  lastSyncAt?: string;
}

export interface MacAppProfile {
  id: string;
  name: string;
  connected: boolean;
  detectedAt: string;
  workflows: string[];
}

export interface AppRecommendation {
  appName: string;
  reason: string;
  suggestedWorkflow: string;
  priority: 'high' | 'medium' | 'low';
}

export interface PersonalHub {
  generatedAt: string;
  connectors: IntegrationConnector[];
  connectorCatalog: ConnectorTemplate[];
  calendarEvents: CalendarEvent[];
  reviewEmails: ReviewEmail[];
  news: NewsItem[];
  freebies: PromoItem[];
  mood: MoodInsight;
  productivity: ProductivityInsight;
  recommendations: string[];
  integrationHealth: IntegrationHealth;
  webhookEndpoints: { connectorId: string; name: string; url: string }[];
  macApps: MacAppProfile[];
  appRecommendations: AppRecommendation[];
}

export type PublicUrlProvider = 'cloudflare' | 'localtunnel' | 'unknown' | 'none';

export interface PublicUrlState {
  url: string;
  provider: PublicUrlProvider;
  running: boolean;
  pid: number | null;
  clipboardCopied?: boolean;
  output?: string;
}

export interface VoiceSettings {
  enabled: boolean;
  speed: number;
  pitch: number;
  style: string;
  elevenLabsVoiceId?: string;
}

export type PlanId = 'free' | 'starter' | 'pro' | 'business' | 'godmode';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  audience: string;
  summary: string;
  monthlyUsd?: number;
  yearlyUsd?: number;
  oneTimeUsd?: number;
  features: string[];
}

export interface SubscriptionSettings {
  plan: PlanId;
  appStoreCompliant: boolean;
  godModePurchaseUrl: string;
  godModeDownloadUrl: string;
}

export interface LockedFeature {
  feature: string;
  reason: string;
  requiredPlan?: PlanId;
}

export interface EntitlementSnapshot {
  buildType: 'personal' | 'public';
  isPublicBuild: boolean;
  plan: PlanId;
  planName: string;
  isGodMode: boolean;
  appStoreCompliant: boolean;
  godModeKeyValid: boolean;
  featureFlags: Record<string, boolean>;
  lockedFeatures: LockedFeature[];
  appStoreBlockedFeatures: string[];
  purchase: {
    godModePurchaseUrl: string;
    godModeDownloadUrl: string;
    plans: PlanDefinition[];
  };
}

export interface Settings {
  onboardingComplete: boolean;
  model: string;
  subscription?: SubscriptionSettings;
  entitlements?: EntitlementSnapshot;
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
