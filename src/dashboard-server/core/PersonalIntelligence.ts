import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Agent, Task } from '../types.js';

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

export type ConnectorCategory = 'automation' | 'calendar' | 'email' | 'news' | 'deals';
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
  category: ConnectorCategory;
  description: string;
  capabilities: string[];
  fields: ConnectorTemplateField[];
}

export interface IntegrationConnector {
  id: string;
  name: string;
  type: ConnectorType;
  category: ConnectorCategory;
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

export interface PersonalHubSnapshot {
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

export interface ConnectorMutationInput {
  id?: string;
  name: string;
  type: ConnectorType;
  enabled?: boolean;
  config?: Record<string, string>;
}

export interface SyncContext {
  tasks: Task[];
  agents: Agent[];
}

type ActivityType =
  | 'task_created'
  | 'task_completed'
  | 'task_failed'
  | 'task_cancelled'
  | 'user_message'
  | 'agent_message'
  | 'manual_checkin'
  | 'external_event';

interface ActivityRecord {
  id: string;
  type: ActivityType;
  timestamp: string;
  content: string;
  sentiment: number;
  productivityDelta: number;
}

interface ExternalEvent {
  id: string;
  timestamp: string;
  connectorId: string;
  eventType: string;
  payload: Record<string, unknown>;
}

interface PersistedState {
  connectors: IntegrationConnector[];
  activity: ActivityRecord[];
  externalEvents: ExternalEvent[];
  macApps: MacAppProfile[];
  lastSnapshot?: PersonalHubSnapshot;
}

interface FeedItem {
  title: string;
  link: string;
  summary: string;
  publishedAt?: string;
  source: string;
}

const ACTIVITY_LIMIT = 1200;
const EXTERNAL_EVENT_LIMIT = 500;

const STOP_WORDS = new Set<string>([
  'the', 'and', 'for', 'with', 'that', 'from', 'your', 'into', 'have', 'this', 'will', 'about', 'were', 'been',
  'when', 'where', 'what', 'need', 'should', 'could', 'would', 'they', 'them', 'their', 'there', 'here', 'then',
  'than', 'just', 'also', 'only', 'very', 'more', 'most', 'some', 'such', 'over', 'under', 'after', 'before',
  'while', 'each', 'every', 'because', 'across', 'agent', 'task', 'tasks', 'project', 'projects', 'review'
]);

const CATALOG: ConnectorTemplate[] = [
  {
    type: 'zapier_webhook',
    label: 'Zapier Bridge',
    category: 'automation',
    description: 'Receive and send events through Zapier webhooks to unlock thousands of app integrations.',
    capabilities: ['inbound events', 'outbound triggers', 'email/calendar sync', 'CRM and marketing automation'],
    fields: [
      { key: 'webhookToken', label: 'Inbound Token', type: 'text', required: true, placeholder: 'auto-generated secret token' },
      { key: 'outboundWebhookUrl', label: 'Outbound Webhook URL', type: 'url', placeholder: 'https://hooks.zapier.com/hooks/catch/...' }
    ]
  },
  {
    type: 'make_webhook',
    label: 'Make.com Bridge',
    category: 'automation',
    description: 'Connect Make scenarios for orchestration, enrichment, and data routing.',
    capabilities: ['inbound events', 'outbound triggers', 'scenario orchestration'],
    fields: [
      { key: 'webhookToken', label: 'Inbound Token', type: 'text', required: true, placeholder: 'auto-generated secret token' },
      { key: 'outboundWebhookUrl', label: 'Outbound Webhook URL', type: 'url', placeholder: 'https://hook.us1.make.com/...' }
    ]
  },
  {
    type: 'n8n_webhook',
    label: 'n8n Bridge',
    category: 'automation',
    description: 'Run local or cloud n8n flows from ZGC events and push updates back.',
    capabilities: ['local workflows', 'self-hosted automation', 'event callbacks'],
    fields: [
      { key: 'webhookToken', label: 'Inbound Token', type: 'text', required: true, placeholder: 'auto-generated secret token' },
      { key: 'outboundWebhookUrl', label: 'Outbound Webhook URL', type: 'url', placeholder: 'https://your-n8n/webhook/...' }
    ]
  },
  {
    type: 'albert_launcher',
    label: 'Albert/Alfred Launcher',
    category: 'automation',
    description: 'Connect desktop launcher commands to ZGC webhooks for one-key automations.',
    capabilities: ['launcher command trigger', 'quick capture', 'focus-mode toggles'],
    fields: [
      { key: 'webhookToken', label: 'Inbound Token', type: 'text', required: true, placeholder: 'auto-generated secret token' },
      { key: 'keyword', label: 'Launcher Keyword', type: 'text', placeholder: 'zgc' }
    ]
  },
  {
    type: 'notion_api',
    label: 'Notion API',
    category: 'automation',
    description: 'Sync task summaries and daily digests into Notion databases/pages.',
    capabilities: ['notion page create', 'daily digest sync', 'project archival'],
    fields: [
      { key: 'notionToken', label: 'Notion Integration Token', type: 'password', required: true, placeholder: 'secret_...' },
      { key: 'databaseId', label: 'Database ID', type: 'text', required: true, placeholder: 'notion database id' }
    ]
  },
  {
    type: 'apple_notes',
    label: 'Apple Notes',
    category: 'automation',
    description: 'Write mission summaries and focus plans into Apple Notes.',
    capabilities: ['daily note export', 'meeting recap', 'local note archive'],
    fields: [
      { key: 'defaultFolder', label: 'Notes Folder (Optional)', type: 'text', placeholder: 'ZeroGravityClaw' }
    ]
  },
  {
    type: 'calendar_ics',
    label: 'ICS Calendar',
    category: 'calendar',
    description: 'Read upcoming calendar events from an ICS feed URL.',
    capabilities: ['upcoming events', 'agenda extraction', 'meeting visibility'],
    fields: [
      { key: 'icsUrl', label: 'ICS URL', type: 'url', required: true, placeholder: 'https://calendar.google.com/calendar/ical/.../basic.ics' }
    ]
  },
  {
    type: 'email_feed',
    label: 'Email Priority Feed',
    category: 'email',
    description: 'Parse Atom/RSS email feed and rank messages that require review.',
    capabilities: ['priority inbox scoring', 'triage suggestions', 'review queue'],
    fields: [
      { key: 'feedUrl', label: 'Atom/RSS URL', type: 'url', required: true, placeholder: 'https://mail.google.com/mail/feed/atom' },
      { key: 'username', label: 'Username (Optional)', type: 'text', placeholder: 'your-email@example.com' },
      { key: 'password', label: 'Password/App Password (Optional)', type: 'password', placeholder: 'app-password' }
    ]
  },
  {
    type: 'news_feed',
    label: 'News Feed',
    category: 'news',
    description: 'Ingest RSS/Atom news feeds and rank by your current priorities.',
    capabilities: ['topic relevance scoring', 'personalized digest', 'trend monitoring'],
    fields: [
      { key: 'feedUrls', label: 'Feed URLs (comma-separated)', type: 'textarea', required: true, placeholder: 'https://hnrss.org/frontpage,https://www.theverge.com/rss/index.xml' }
    ]
  },
  {
    type: 'deals_feed',
    label: 'Freebies/Deals Feed',
    category: 'deals',
    description: 'Track free tools, credits, promos, and cost-saving opportunities.',
    capabilities: ['promo aggregation', 'free tools tracking', 'savings recommendations'],
    fields: [
      { key: 'feedUrls', label: 'Feed URLs (comma-separated)', type: 'textarea', required: true, placeholder: 'https://www.producthunt.com/feed,https://www.reddit.com/r/freebies/.rss' }
    ]
  }
];

const DEFAULT_NEWS_URLS = ['https://hnrss.org/frontpage', 'https://www.theverge.com/rss/index.xml'];
const DEFAULT_FREEBIE_URLS = ['https://www.producthunt.com/feed', 'https://www.reddit.com/r/freebies/.rss'];

const POSITIVE_TERMS = ['great', 'done', 'completed', 'success', 'win', 'good', 'progress', 'excited', 'ready', 'focus'];
const NEGATIVE_TERMS = ['stuck', 'blocked', 'failed', 'urgent', 'stress', 'tired', 'overwhelmed', 'late', 'issue', 'problem'];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function parseDelimitedList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean);
}

function sanitizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function normalizeIso(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const deduped: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push(item);
  }
  return deduped;
}

function extractTagValue(block: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(regex);
  if (!match) return '';
  return sanitizeText(
    match[1]
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
  );
}

function extractLink(block: string): string {
  const direct = extractTagValue(block, 'link');
  if (direct.startsWith('http://') || direct.startsWith('https://')) return direct;
  const hrefMatch = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
  return hrefMatch ? hrefMatch[1] : '';
}

function parseFeedItems(xml: string, source: string): FeedItem[] {
  const blocks = [
    ...(xml.match(/<item[\s\S]*?<\/item>/gi) || []),
    ...(xml.match(/<entry[\s\S]*?<\/entry>/gi) || [])
  ];

  const parsed: FeedItem[] = blocks.map(block => {
    const title = extractTagValue(block, 'title') || 'Untitled';
    const link = extractLink(block);
    const summary = extractTagValue(block, 'description') || extractTagValue(block, 'summary') || extractTagValue(block, 'content');
    const publishedAt = normalizeIso(
      extractTagValue(block, 'pubDate') ||
      extractTagValue(block, 'published') ||
      extractTagValue(block, 'updated')
    );
    return { title, link, summary, publishedAt, source };
  });

  return parsed.filter(item => item.link && item.title);
}

function unfoldIcs(ics: string): string[] {
  const rawLines = ics.split(/\r?\n/);
  const lines: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.trimStart();
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function parseIcsDate(value: string): string | undefined {
  const cleaned = value.trim();
  if (!cleaned) return undefined;
  if (/^\d{8}$/.test(cleaned)) {
    const year = cleaned.slice(0, 4);
    const month = cleaned.slice(4, 6);
    const day = cleaned.slice(6, 8);
    return new Date(`${year}-${month}-${day}T00:00:00`).toISOString();
  }
  if (/^\d{8}T\d{6}Z$/.test(cleaned)) {
    const year = cleaned.slice(0, 4);
    const month = cleaned.slice(4, 6);
    const day = cleaned.slice(6, 8);
    const hour = cleaned.slice(9, 11);
    const minute = cleaned.slice(11, 13);
    const second = cleaned.slice(13, 15);
    return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`).toISOString();
  }
  if (/^\d{8}T\d{6}$/.test(cleaned)) {
    const year = cleaned.slice(0, 4);
    const month = cleaned.slice(4, 6);
    const day = cleaned.slice(6, 8);
    const hour = cleaned.slice(9, 11);
    const minute = cleaned.slice(11, 13);
    const second = cleaned.slice(13, 15);
    return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}`).toISOString();
  }
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function parseIcsEvents(ics: string, source: string): CalendarEvent[] {
  const lines = unfoldIcs(ics);
  const events: CalendarEvent[] = [];
  let current: Record<string, string> | null = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      if (!current) continue;
      const startsAt = parseIcsDate(current.DTSTART);
      if (startsAt) {
        const uid = current.UID || `${source}-${startsAt}-${current.SUMMARY || 'event'}`;
        events.push({
          id: uid,
          title: current.SUMMARY || 'Untitled Event',
          startsAt,
          endsAt: parseIcsDate(current.DTEND),
          location: current.LOCATION,
          source,
          confidence: 'synced'
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;

    const separator = line.indexOf(':');
    if (separator === -1) continue;
    const rawKey = line.slice(0, separator);
    const value = line.slice(separator + 1);
    const key = rawKey.includes(';') ? rawKey.split(';')[0] : rawKey;
    if (key) current[key] = sanitizeText(value);
  }

  return events;
}

function calcSentiment(content: string): number {
  const normalized = content.toLowerCase();
  let score = 0;
  for (const term of POSITIVE_TERMS) {
    if (normalized.includes(term)) score += 0.14;
  }
  for (const term of NEGATIVE_TERMS) {
    if (normalized.includes(term)) score -= 0.16;
  }
  return clamp(score, -1, 1);
}

function deriveActivityImpact(type: ActivityType): number {
  if (type === 'task_completed') return 12;
  if (type === 'task_created') return 6;
  if (type === 'task_failed') return -14;
  if (type === 'task_cancelled') return -6;
  if (type === 'manual_checkin') return 2;
  return 0;
}

export class PersonalIntelligence {
  private dataDir: string;
  private dataFile: string;
  private connectors: Map<string, IntegrationConnector> = new Map();
  private activity: ActivityRecord[] = [];
  private externalEvents: ExternalEvent[] = [];
  private macApps: Map<string, MacAppProfile> = new Map();
  private lastSnapshot: PersonalHubSnapshot | undefined;

  constructor(dataDir: string = './data') {
    this.dataDir = dataDir;
    this.dataFile = path.join(this.dataDir, 'personal-hub.json');
    this.ensureDataDir();
    this.loadState();
    this.ensureDefaultConnectors();
  }

  getConnectorCatalog(): ConnectorTemplate[] {
    return CATALOG;
  }

  getConnectors(): IntegrationConnector[] {
    return Array.from(this.connectors.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  getConnector(connectorId: string): IntegrationConnector | undefined {
    return this.connectors.get(connectorId);
  }

  getConnectorByType(type: ConnectorType): IntegrationConnector | undefined {
    return this.getConnectors().find(connector => connector.type === type);
  }

  updateInstalledApps(installedApps: string[]): void {
    const now = new Date().toISOString();
    const nextMap = new Map<string, MacAppProfile>();

    for (const appName of installedApps) {
      const normalizedName = appName.trim();
      if (!normalizedName) continue;
      const id = normalizedName.toLowerCase();
      const existing = this.macApps.get(id);
      const workflows = this.getWorkflowsForApp(normalizedName);
      nextMap.set(id, {
        id,
        name: normalizedName,
        connected: Boolean(existing?.connected),
        detectedAt: existing?.detectedAt || now,
        workflows
      });
    }

    this.macApps = nextMap;
    this.saveState();
  }

  markAppConnected(appId: string, connected: boolean): MacAppProfile | undefined {
    const app = this.macApps.get(appId);
    if (!app) return undefined;
    app.connected = connected;
    this.macApps.set(appId, app);
    this.saveState();
    return app;
  }

  getMacApps(): MacAppProfile[] {
    return Array.from(this.macApps.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  upsertConnector(input: ConnectorMutationInput): IntegrationConnector {
    const template = CATALOG.find(item => item.type === input.type);
    if (!template) throw new Error(`Unsupported connector type: ${input.type}`);

    const now = new Date().toISOString();
    const existing = input.id ? this.connectors.get(input.id) : undefined;
    const connector: IntegrationConnector = existing
      ? {
          ...existing,
          name: input.name || existing.name,
          enabled: input.enabled ?? existing.enabled,
          config: { ...existing.config, ...(input.config || {}) },
          updatedAt: now
        }
      : {
          id: input.id || randomUUID(),
          name: input.name,
          type: input.type,
          category: template.category,
          enabled: input.enabled ?? true,
          status: 'needs_config',
          description: template.description,
          capabilities: template.capabilities,
          config: { ...(input.config || {}) },
          createdAt: now,
          updatedAt: now
        };

    if (
      template.type === 'zapier_webhook' ||
      template.type === 'make_webhook' ||
      template.type === 'n8n_webhook' ||
      template.type === 'albert_launcher'
    ) {
      if (!connector.config.webhookToken) connector.config.webhookToken = randomUUID();
    }

    connector.status = this.evaluateConnectorStatus(connector);
    this.connectors.set(connector.id, connector);
    this.saveState();
    return connector;
  }

  toggleConnector(connectorId: string, enabled: boolean): IntegrationConnector | undefined {
    const connector = this.connectors.get(connectorId);
    if (!connector) return undefined;
    connector.enabled = enabled;
    connector.updatedAt = new Date().toISOString();
    connector.status = this.evaluateConnectorStatus(connector);
    this.connectors.set(connector.id, connector);
    this.saveState();
    return connector;
  }

  deleteConnector(connectorId: string): boolean {
    const deleted = this.connectors.delete(connectorId);
    if (deleted) this.saveState();
    return deleted;
  }

  recordTaskCreated(task: Task): void {
    this.appendActivity('task_created', task.description);
  }

  recordTaskCompleted(task: Task): void {
    this.appendActivity('task_completed', task.description);
  }

  recordTaskFailed(task: Task): void {
    this.appendActivity('task_failed', task.description);
  }

  recordTaskCancelled(task: Task): void {
    this.appendActivity('task_cancelled', task.description);
  }

  recordUserMessage(content: string): void {
    this.appendActivity('user_message', content);
  }

  recordAgentMessage(content: string): void {
    this.appendActivity('agent_message', content);
  }

  recordMoodCheckIn(score: number, note?: string): void {
    const normalizedScore = clamp(Math.round(score), 0, 100);
    const content = note ? `Mood check-in ${normalizedScore}: ${note}` : `Mood check-in ${normalizedScore}`;
    const sentiment = (normalizedScore - 50) / 50;
    this.activity.push({
      id: randomUUID(),
      type: 'manual_checkin',
      timestamp: new Date().toISOString(),
      content,
      sentiment,
      productivityDelta: deriveActivityImpact('manual_checkin')
    });
    this.trimActivity();
    this.saveState();
  }

  async sync(context: SyncContext, baseUrl: string): Promise<PersonalHubSnapshot> {
    const connectors = this.getConnectors();
    const interests = this.extractInterests(context);

    const calendarEvents = await this.collectCalendarEvents(connectors);
    const reviewEmails = await this.collectReviewEmails(connectors, interests);
    const news = await this.collectNews(connectors, interests);
    const freebies = await this.collectPromos(connectors, interests);

    const fromExternal = this.collectFromExternalEvents();
    const mergedCalendar = this.sortCalendar(dedupeById([...calendarEvents, ...fromExternal.calendarEvents])).slice(0, 12);
    const mergedEmails = dedupeById([...reviewEmails, ...fromExternal.reviewEmails]).sort((a, b) => b.importance - a.importance).slice(0, 10);
    const mergedNews = dedupeById([...news, ...fromExternal.news]).sort((a, b) => b.relevance - a.relevance).slice(0, 10);
    const mergedFreebies = dedupeById([...freebies, ...fromExternal.freebies]).sort((a, b) => b.score - a.score).slice(0, 10);

    const mood = this.buildMoodInsight();
    const productivity = this.buildProductivityInsight(context.tasks);
    const recommendations = this.buildRecommendations({
      mood,
      productivity,
      reviewEmails: mergedEmails,
      calendarEvents: mergedCalendar,
      news: mergedNews,
      freebies: mergedFreebies
    });

    const integrationHealth = this.buildIntegrationHealth(connectors);
    const webhookEndpoints = this.buildWebhookEndpoints(baseUrl, connectors);
    const macApps = this.getMacApps();
    const appRecommendations = this.buildAppRecommendations(macApps);

    const snapshot: PersonalHubSnapshot = {
      generatedAt: new Date().toISOString(),
      connectors,
      connectorCatalog: this.getConnectorCatalog(),
      calendarEvents: mergedCalendar,
      reviewEmails: mergedEmails,
      news: mergedNews,
      freebies: mergedFreebies,
      mood,
      productivity,
      recommendations,
      integrationHealth,
      webhookEndpoints,
      macApps,
      appRecommendations
    };

    this.lastSnapshot = snapshot;
    this.saveState();
    return snapshot;
  }

  getLastSnapshot(baseUrl: string): PersonalHubSnapshot {
    if (this.lastSnapshot) return this.lastSnapshot;
    const connectors = this.getConnectors();
    return {
      generatedAt: new Date().toISOString(),
      connectors,
      connectorCatalog: this.getConnectorCatalog(),
      calendarEvents: [],
      reviewEmails: [],
      news: [],
      freebies: [],
      mood: {
        score: 55,
        trend: 'steady',
        label: 'steady',
        signals: ['Not enough activity yet to establish a baseline'],
        recommendedApproach: 'Start with one high-impact task and run a quick sync.'
      },
      productivity: {
        score: 50,
        trend: 'steady',
        focusMinutes: 0,
        completedTasks: 0,
        pendingTasks: 0,
        recommendations: ['Create your first task and complete one action to establish baseline metrics.']
      },
      recommendations: ['Run a full sync to populate your personal command center.'],
      integrationHealth: this.buildIntegrationHealth(connectors),
      webhookEndpoints: this.buildWebhookEndpoints(baseUrl, connectors),
      macApps: this.getMacApps(),
      appRecommendations: this.buildAppRecommendations(this.getMacApps())
    };
  }

  ingestWebhook(connectorId: string, token: string, rawPayload: unknown): { ok: boolean; message: string } {
    const connector = this.connectors.get(connectorId);
    if (!connector) return { ok: false, message: 'Connector not found' };

    const expectedToken = connector.config.webhookToken;
    if (!expectedToken || token !== expectedToken) {
      return { ok: false, message: 'Invalid webhook token' };
    }

    const payload = (rawPayload && typeof rawPayload === 'object') ? (rawPayload as Record<string, unknown>) : {};
    const eventType = asString(payload.eventType) || asString(payload.type) || 'external_event';
    const data = payload.data && typeof payload.data === 'object' ? (payload.data as Record<string, unknown>) : payload;

    this.externalEvents.push({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      connectorId,
      eventType,
      payload: data
    });

    if (this.externalEvents.length > EXTERNAL_EVENT_LIMIT) {
      this.externalEvents = this.externalEvents.slice(-EXTERNAL_EVENT_LIMIT);
    }

    this.appendActivity('external_event', `Received ${eventType} from ${connector.name}`);
    connector.lastSyncAt = new Date().toISOString();
    connector.lastError = undefined;
    connector.status = this.evaluateConnectorStatus(connector);
    this.connectors.set(connector.id, connector);
    this.saveState();

    return { ok: true, message: `Accepted ${eventType}` };
  }

  triggerOutboundWebhooks(eventType: string, payload: Record<string, unknown>): void {
    const bridges = this.getConnectors().filter(connector =>
      connector.enabled &&
      (connector.type === 'zapier_webhook' || connector.type === 'make_webhook' || connector.type === 'n8n_webhook')
    );

    for (const connector of bridges) {
      const url = connector.config.outboundWebhookUrl;
      if (!url) continue;
      void this.postOutbound(connector, url, { eventType, payload });
    }
  }

  private async postOutbound(
    connector: IntegrationConnector,
    url: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        connector.lastError = `Outbound webhook failed: HTTP ${response.status}`;
        connector.status = 'error';
      } else {
        connector.lastError = undefined;
        connector.lastSyncAt = new Date().toISOString();
        connector.status = this.evaluateConnectorStatus(connector);
      }
    } catch (error) {
      connector.lastError = (error as Error).message;
      connector.status = 'error';
    } finally {
      connector.updatedAt = new Date().toISOString();
      this.connectors.set(connector.id, connector);
      this.saveState();
    }
  }

  private ensureDataDir(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  private loadState(): void {
    if (!fs.existsSync(this.dataFile)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.dataFile, 'utf-8')) as PersistedState;
      const connectors = Array.isArray(parsed.connectors) ? parsed.connectors : [];
      this.connectors = new Map(connectors.map(connector => [connector.id, connector]));
      this.activity = Array.isArray(parsed.activity) ? parsed.activity : [];
      this.externalEvents = Array.isArray(parsed.externalEvents) ? parsed.externalEvents : [];
      const macApps = Array.isArray(parsed.macApps) ? parsed.macApps : [];
      this.macApps = new Map(macApps.map(app => [app.id, app]));
      this.lastSnapshot = parsed.lastSnapshot;
    } catch {
      this.connectors = new Map();
      this.activity = [];
      this.externalEvents = [];
      this.macApps = new Map();
      this.lastSnapshot = undefined;
    }
  }

  private saveState(): void {
    const persisted: PersistedState = {
      connectors: this.getConnectors(),
      activity: this.activity.slice(-ACTIVITY_LIMIT),
      externalEvents: this.externalEvents.slice(-EXTERNAL_EVENT_LIMIT),
      macApps: this.getMacApps(),
      lastSnapshot: this.lastSnapshot
    };
    fs.writeFileSync(this.dataFile, JSON.stringify(persisted, null, 2));
  }

  private ensureDefaultConnectors(): void {
    const defaults: ConnectorMutationInput[] = [
      { name: 'Zapier Primary Bridge', type: 'zapier_webhook', enabled: true },
      { name: 'Make Automation Bridge', type: 'make_webhook', enabled: false },
      { name: 'n8n Automation Bridge', type: 'n8n_webhook', enabled: false },
      { name: 'Albert Launcher Bridge', type: 'albert_launcher', enabled: false, config: { keyword: 'zgc' } },
      { name: 'Notion Mission Sync', type: 'notion_api', enabled: false, config: { notionToken: '', databaseId: '' } },
      { name: 'Apple Notes Sync', type: 'apple_notes', enabled: false, config: { defaultFolder: 'ZeroGravityClaw' } },
      { name: 'Personal Calendar (ICS)', type: 'calendar_ics', enabled: false, config: { icsUrl: '' } },
      { name: 'Priority Email Feed', type: 'email_feed', enabled: false, config: { feedUrl: '', username: '', password: '' } },
      { name: 'Personalized News Feed', type: 'news_feed', enabled: true, config: { feedUrls: DEFAULT_NEWS_URLS.join(',') } },
      { name: 'Freebies and Deals Feed', type: 'deals_feed', enabled: true, config: { feedUrls: DEFAULT_FREEBIE_URLS.join(',') } }
    ];

    const existingNames = new Set(this.getConnectors().map(connector => connector.name));

    for (const connector of defaults) {
      if (existingNames.has(connector.name)) continue;
      this.upsertConnector(connector);
    }
  }

  private evaluateConnectorStatus(connector: IntegrationConnector): ConnectorStatus {
    if (!connector.enabled) return 'disabled';
    if (connector.lastError) return 'error';
    const template = CATALOG.find(item => item.type === connector.type);
    if (!template) return 'error';
    for (const field of template.fields) {
      if (!field.required) continue;
      if (!asString(connector.config[field.key])) return 'needs_config';
    }
    return 'connected';
  }

  private appendActivity(type: ActivityType, content: string): void {
    const item: ActivityRecord = {
      id: randomUUID(),
      type,
      timestamp: new Date().toISOString(),
      content: sanitizeText(content),
      sentiment: calcSentiment(content),
      productivityDelta: deriveActivityImpact(type)
    };
    this.activity.push(item);
    this.trimActivity();
    this.saveState();
  }

  private trimActivity(): void {
    if (this.activity.length > ACTIVITY_LIMIT) {
      this.activity = this.activity.slice(-ACTIVITY_LIMIT);
    }
  }

  private extractInterests(context: SyncContext): string[] {
    const frequencies = new Map<string, number>();
    const sourceText = [
      ...context.tasks.map(task => task.description),
      ...this.activity.slice(-300).map(item => item.content)
    ].join(' ');

    for (const token of sourceText.toLowerCase().split(/[^a-z0-9]+/)) {
      if (!token || token.length < 4 || STOP_WORDS.has(token)) continue;
      frequencies.set(token, (frequencies.get(token) || 0) + 1);
    }

    return Array.from(frequencies.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([term]) => term);
  }

  private async collectCalendarEvents(connectors: IntegrationConnector[]): Promise<CalendarEvent[]> {
    const events: CalendarEvent[] = [];
    const calendarConnectors = connectors.filter(connector => connector.enabled && connector.type === 'calendar_ics');

    for (const connector of calendarConnectors) {
      const icsUrl = asString(connector.config.icsUrl);
      if (!icsUrl) continue;

      try {
        const response = await fetch(icsUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        const parsed = parseIcsEvents(text, connector.name);
        events.push(...parsed);
        connector.lastSyncAt = new Date().toISOString();
        connector.lastError = undefined;
      } catch (error) {
        connector.lastError = `Calendar sync failed: ${(error as Error).message}`;
      }
      connector.updatedAt = new Date().toISOString();
      connector.status = this.evaluateConnectorStatus(connector);
      this.connectors.set(connector.id, connector);
    }

    const now = Date.now();
    const twoWeeks = now + (14 * 24 * 60 * 60 * 1000);
    return events.filter(event => {
      const start = new Date(event.startsAt).getTime();
      return !Number.isNaN(start) && start >= now - (6 * 60 * 60 * 1000) && start <= twoWeeks;
    });
  }

  private async collectReviewEmails(connectors: IntegrationConnector[], interests: string[]): Promise<ReviewEmail[]> {
    const reviews: ReviewEmail[] = [];
    const emailConnectors = connectors.filter(connector => connector.enabled && connector.type === 'email_feed');

    for (const connector of emailConnectors) {
      const feedUrl = asString(connector.config.feedUrl);
      if (!feedUrl) continue;

      try {
        const items = await this.fetchFeed(connector, feedUrl, connector.config.username, connector.config.password);
        for (const item of items.slice(0, 20)) {
          const combined = `${item.title} ${item.summary}`.toLowerCase();
          const intentKeywords = ['invoice', 'payment', 'meeting', 'contract', 'deadline', 'approval', 'urgent', 'client'];
          const intentHits = intentKeywords.filter(keyword => combined.includes(keyword)).length;
          const interestHits = interests.filter(keyword => combined.includes(keyword)).length;
          const importance = clamp(2 + intentHits + Math.ceil(interestHits * 0.8), 1, 5);
          reviews.push({
            id: `email-${connector.id}-${item.link}`,
            from: item.source,
            subject: item.title,
            receivedAt: item.publishedAt || new Date().toISOString(),
            reason: intentHits > 0 ? 'Contains urgency/business intent signals' : 'Aligned with active interests and projects',
            importance,
            action: importance >= 4 ? 'Review now and draft response' : 'Batch into next inbox review block',
            source: connector.name
          });
        }
        connector.lastSyncAt = new Date().toISOString();
        connector.lastError = undefined;
      } catch (error) {
        connector.lastError = `Email sync failed: ${(error as Error).message}`;
      }

      connector.updatedAt = new Date().toISOString();
      connector.status = this.evaluateConnectorStatus(connector);
      this.connectors.set(connector.id, connector);
    }

    return reviews;
  }

  private async collectNews(connectors: IntegrationConnector[], interests: string[]): Promise<NewsItem[]> {
    const news: NewsItem[] = [];
    const newsConnectors = connectors.filter(connector => connector.enabled && connector.type === 'news_feed');

    for (const connector of newsConnectors) {
      const urls = parseDelimitedList(connector.config.feedUrls);
      for (const url of urls.slice(0, 8)) {
        try {
          const items = await this.fetchFeed(connector, url);
          for (const item of items.slice(0, 18)) {
            const text = `${item.title} ${item.summary}`.toLowerCase();
            const interestHits = interests.filter(keyword => text.includes(keyword)).length;
            const relevance = clamp(40 + (interestHits * 15), 25, 100);
            news.push({
              id: `news-${connector.id}-${item.link}`,
              title: item.title,
              url: item.link,
              source: item.source,
              summary: item.summary.slice(0, 220) || 'No summary provided.',
              publishedAt: item.publishedAt,
              relevance,
              tags: interests.filter(keyword => text.includes(keyword)).slice(0, 4)
            });
          }
          connector.lastSyncAt = new Date().toISOString();
          connector.lastError = undefined;
        } catch (error) {
          connector.lastError = `News sync failed: ${(error as Error).message}`;
        }
      }
      connector.updatedAt = new Date().toISOString();
      connector.status = this.evaluateConnectorStatus(connector);
      this.connectors.set(connector.id, connector);
    }

    return news;
  }

  private async collectPromos(connectors: IntegrationConnector[], interests: string[]): Promise<PromoItem[]> {
    const promos: PromoItem[] = [];
    const dealConnectors = connectors.filter(connector => connector.enabled && connector.type === 'deals_feed');

    for (const connector of dealConnectors) {
      const urls = parseDelimitedList(connector.config.feedUrls);
      for (const url of urls.slice(0, 8)) {
        try {
          const items = await this.fetchFeed(connector, url);
          for (const item of items.slice(0, 20)) {
            const text = `${item.title} ${item.summary}`.toLowerCase();
            const dealSignals = ['free', 'discount', 'promo', 'coupon', 'credit', 'trial', 'deal', 'offer'];
            const signalHits = dealSignals.filter(keyword => text.includes(keyword)).length;
            const interestHits = interests.filter(keyword => text.includes(keyword)).length;
            const score = clamp(35 + (signalHits * 14) + (interestHits * 8), 20, 100);
            promos.push({
              id: `promo-${connector.id}-${item.link}`,
              title: item.title,
              url: item.link,
              provider: item.source,
              description: item.summary.slice(0, 220) || 'No description available.',
              category: signalHits > 0 ? 'promo' : 'resource',
              score,
              expiresAt: item.publishedAt
            });
          }
          connector.lastSyncAt = new Date().toISOString();
          connector.lastError = undefined;
        } catch (error) {
          connector.lastError = `Deals sync failed: ${(error as Error).message}`;
        }
      }
      connector.updatedAt = new Date().toISOString();
      connector.status = this.evaluateConnectorStatus(connector);
      this.connectors.set(connector.id, connector);
    }

    return promos;
  }

  private async fetchFeed(
    connector: IntegrationConnector,
    url: string,
    username?: string,
    password?: string
  ): Promise<FeedItem[]> {
    const headers: Record<string, string> = { 'accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8' };
    if (username && password) {
      headers.authorization = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(url, { headers, signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      const source = (() => {
        try {
          return new URL(url).hostname;
        } catch {
          return connector.name;
        }
      })();
      return parseFeedItems(xml, source);
    } finally {
      clearTimeout(timeout);
    }
  }

  private collectFromExternalEvents(): {
    calendarEvents: CalendarEvent[];
    reviewEmails: ReviewEmail[];
    news: NewsItem[];
    freebies: PromoItem[];
  } {
    const calendarEvents: CalendarEvent[] = [];
    const reviewEmails: ReviewEmail[] = [];
    const news: NewsItem[] = [];
    const freebies: PromoItem[] = [];

    for (const event of this.externalEvents.slice(-200)) {
      const payload = event.payload;
      if (event.eventType === 'calendar_event') {
        const startsAt = normalizeIso(asString(payload.startsAt) || asString(payload.start) || asString(payload.startTime));
        if (!startsAt) continue;
        calendarEvents.push({
          id: `ext-cal-${event.id}`,
          title: asString(payload.title) || 'External calendar event',
          startsAt,
          endsAt: normalizeIso(asString(payload.endsAt) || asString(payload.end) || asString(payload.endTime)),
          location: asString(payload.location),
          source: asString(payload.source) || 'External integration',
          confidence: 'synced'
        });
      } else if (event.eventType === 'email_candidate') {
        reviewEmails.push({
          id: `ext-email-${event.id}`,
          from: asString(payload.from) || asString(payload.sender) || 'Unknown sender',
          subject: asString(payload.subject) || 'No subject',
          receivedAt: normalizeIso(asString(payload.receivedAt)) || event.timestamp,
          reason: asString(payload.reason) || 'Flagged by external automation',
          importance: clamp(Number(payload.importance) || 3, 1, 5),
          action: asString(payload.action) || 'Review and decide next step',
          source: asString(payload.source) || 'External integration'
        });
      } else if (event.eventType === 'news_item') {
        news.push({
          id: `ext-news-${event.id}`,
          title: asString(payload.title) || 'External news item',
          url: asString(payload.url) || '#',
          source: asString(payload.source) || 'External integration',
          summary: asString(payload.summary) || '',
          publishedAt: normalizeIso(asString(payload.publishedAt)),
          relevance: clamp(Number(payload.relevance) || 60, 1, 100),
          tags: parseDelimitedList(asString(payload.tags))
        });
      } else if (event.eventType === 'promo_item') {
        freebies.push({
          id: `ext-promo-${event.id}`,
          title: asString(payload.title) || 'External promo',
          url: asString(payload.url) || '#',
          provider: asString(payload.provider) || asString(payload.source) || 'External integration',
          description: asString(payload.description) || '',
          category: asString(payload.category) || 'promo',
          score: clamp(Number(payload.score) || 60, 1, 100),
          expiresAt: normalizeIso(asString(payload.expiresAt))
        });
      }
    }

    return { calendarEvents, reviewEmails, news, freebies };
  }

  private sortCalendar(events: CalendarEvent[]): CalendarEvent[] {
    return events.sort((a, b) => {
      const aTs = new Date(a.startsAt).getTime();
      const bTs = new Date(b.startsAt).getTime();
      return aTs - bTs;
    });
  }

  private buildMoodInsight(): MoodInsight {
    const now = Date.now();
    const recent = this.activity.filter(item => now - new Date(item.timestamp).getTime() <= 72 * 60 * 60 * 1000);
    const older = this.activity.filter(item => {
      const diff = now - new Date(item.timestamp).getTime();
      return diff > 72 * 60 * 60 * 1000 && diff <= 7 * 24 * 60 * 60 * 1000;
    });

    const recentSentiment = recent.length > 0 ? recent.reduce((sum, item) => sum + item.sentiment, 0) / recent.length : 0;
    const olderSentiment = older.length > 0 ? older.reduce((sum, item) => sum + item.sentiment, 0) / older.length : recentSentiment;
    const score = clamp(Math.round(58 + (recentSentiment * 28)), 0, 100);

    const trendDelta = recentSentiment - olderSentiment;
    const trend: MoodInsight['trend'] = trendDelta > 0.08 ? 'up' : trendDelta < -0.08 ? 'down' : 'steady';
    const label: MoodInsight['label'] = score >= 68 ? 'energized' : score <= 40 ? 'drained' : 'steady';

    const signals: string[] = [];
    const completed = recent.filter(item => item.type === 'task_completed').length;
    const failed = recent.filter(item => item.type === 'task_failed').length;
    const negativeText = recent.filter(item => item.sentiment < -0.25).length;
    if (completed > 0) signals.push(`${completed} tasks completed in the last 72h`);
    if (failed > 0) signals.push(`${failed} task failures detected`);
    if (negativeText > 0) signals.push(`${negativeText} stress-like communication signals`);
    if (signals.length === 0) signals.push('Baseline established from current task/message activity');

    const recommendedApproach =
      score < 45
        ? 'Lower cognitive load: prioritize one clear win, reduce notification noise, and run shorter focus sprints.'
        : score > 72
        ? 'Momentum mode: batch deep work and push top-priority outcomes while energy is high.'
        : 'Balanced mode: maintain steady cadence with scheduled review checkpoints.';

    return { score, trend, label, signals, recommendedApproach };
  }

  private buildProductivityInsight(tasks: Task[]): ProductivityInsight {
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const pendingTasks = tasks.filter(task => task.status === 'pending' || task.status === 'running').length;
    const total = tasks.length || 1;
    const completionRatio = completedTasks / total;

    const recentActivity = this.activity.filter(item => Date.now() - new Date(item.timestamp).getTime() <= 72 * 60 * 60 * 1000);
    const olderActivity = this.activity.filter(item => {
      const diff = Date.now() - new Date(item.timestamp).getTime();
      return diff > 72 * 60 * 60 * 1000 && diff <= 7 * 24 * 60 * 60 * 1000;
    });

    const recentScore = recentActivity.reduce((sum, item) => sum + item.productivityDelta, 0);
    const olderScore = olderActivity.reduce((sum, item) => sum + item.productivityDelta, 0);
    const trendDelta = recentScore - olderScore;
    const trend: ProductivityInsight['trend'] = trendDelta > 8 ? 'up' : trendDelta < -8 ? 'down' : 'steady';

    const focusMinutes = clamp((completedTasks * 25) + (recentActivity.length * 3), 0, 720);
    const score = clamp(Math.round(42 + (completionRatio * 40) + (recentScore * 0.8)), 0, 100);

    const recommendations: string[] = [];
    if (pendingTasks > completedTasks + 2) recommendations.push('Reduce WIP: close at least two running/pending tasks before creating new ones.');
    if (score < 55) recommendations.push('Run a 25-minute focus sprint on the highest-value pending task.');
    if (score >= 55 && score < 80) recommendations.push('Keep cadence: schedule two protected focus blocks today.');
    if (score >= 80) recommendations.push('High throughput detected: capture repeatable steps into automation workflows.');

    return { score, trend, focusMinutes, completedTasks, pendingTasks, recommendations };
  }

  private buildRecommendations(input: {
    mood: MoodInsight;
    productivity: ProductivityInsight;
    reviewEmails: ReviewEmail[];
    calendarEvents: CalendarEvent[];
    news: NewsItem[];
    freebies: PromoItem[];
  }): string[] {
    const recommendations: string[] = [];

    const urgentEmails = input.reviewEmails.filter(email => email.importance >= 4).length;
    if (urgentEmails > 0) recommendations.push(`Review ${urgentEmails} high-priority emails before the next focus block.`);

    const upcomingMeetings = input.calendarEvents.filter(event => {
      const startsAt = new Date(event.startsAt).getTime();
      return startsAt > Date.now() && startsAt <= Date.now() + (8 * 60 * 60 * 1000);
    }).length;
    if (upcomingMeetings > 0) recommendations.push(`${upcomingMeetings} meetings are upcoming in the next 8 hours; prepare briefs now.`);

    if (input.freebies.length > 0) {
      recommendations.push(`Top savings opportunity: ${input.freebies[0].title}`);
    }

    if (input.news.length > 0) {
      recommendations.push(`Trending intel to review: ${input.news[0].title}`);
    }

    if (input.mood.label === 'drained') {
      recommendations.push('Switch ZGC into low-friction mode: shorter updates, stronger prioritization, fewer interruptions.');
    }
    if (input.productivity.score < 50) {
      recommendations.push('Auto-prioritize one revenue-impact task and complete it before adding new work.');
    }
    if (input.productivity.score > 78) {
      recommendations.push('Productivity is high: route repetitive work to automation workflows while momentum is strong.');
    }

    if (recommendations.length === 0) {
      recommendations.push('System is stable; keep current strategy and run another sync after your next work block.');
    }

    return recommendations.slice(0, 8);
  }

  private buildIntegrationHealth(connectors: IntegrationConnector[]): IntegrationHealth {
    const connected = connectors.filter(connector => connector.enabled).length;
    const healthy = connectors.filter(connector => connector.status === 'connected').length;
    const lastSyncAt = connectors
      .map(connector => connector.lastSyncAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .pop();

    return {
      total: connectors.length,
      connected,
      healthy,
      lastSyncAt
    };
  }

  private buildWebhookEndpoints(
    baseUrl: string,
    connectors: IntegrationConnector[]
  ): { connectorId: string; name: string; url: string }[] {
    const sanitizedBase = baseUrl.replace(/\/+$/, '');
    return connectors
      .filter(connector =>
        (
          connector.type === 'zapier_webhook' ||
          connector.type === 'make_webhook' ||
          connector.type === 'n8n_webhook' ||
          connector.type === 'albert_launcher'
        ) &&
        Boolean(connector.config.webhookToken)
      )
      .map(connector => ({
        connectorId: connector.id,
        name: connector.name,
        url: `${sanitizedBase}/api/integrations/webhook/${connector.id}/${connector.config.webhookToken}`
      }));
  }

  private getWorkflowsForApp(appName: string): string[] {
    const lower = appName.toLowerCase();
    if (lower.includes('notion')) {
      return ['Auto-capture completed tasks to Notion database', 'Publish daily mission digest to Notion page'];
    }
    if (lower.includes('notes')) {
      return ['Push daily summary into Apple Notes', 'Create meeting notes from calendar events'];
    }
    if (lower.includes('albert') || lower.includes('alfred')) {
      return ['Trigger ZGC quick commands from launcher hotkeys', 'Launch focus workflow from command palette'];
    }
    if (lower.includes('mail') || lower.includes('outlook') || lower.includes('spark')) {
      return ['Rank inbox items and flag reply queue', 'Create tasks from starred emails'];
    }
    if (lower.includes('calendar')) {
      return ['Mirror upcoming meetings into mission brief', 'Auto-create prep tasks for high-priority events'];
    }
    if (lower.includes('slack') || lower.includes('discord') || lower.includes('teams')) {
      return ['Post status digest to communication channels', 'Escalate blocked tasks to team chat'];
    }
    return ['Track usage context and suggest automations'];
  }

  private buildAppRecommendations(apps: MacAppProfile[]): AppRecommendation[] {
    const recs: AppRecommendation[] = [];

    const hasNotion = apps.some(app => app.name.toLowerCase().includes('notion'));
    const hasNotes = apps.some(app => app.name.toLowerCase().includes('notes'));
    const hasAlbert = apps.some(app => app.name.toLowerCase().includes('albert') || app.name.toLowerCase().includes('alfred'));
    const hasCalendar = apps.some(app => app.name.toLowerCase().includes('calendar'));
    const hasMail = apps.some(app => app.name.toLowerCase().includes('mail') || app.name.toLowerCase().includes('outlook'));

    if (hasNotion) {
      recs.push({
        appName: 'Notion',
        reason: 'Installed and ideal for project memory + SOP capture.',
        suggestedWorkflow: 'Auto-log completed tasks, decisions, and daily summaries into a Notion workspace.',
        priority: 'high'
      });
    }
    if (hasNotes) {
      recs.push({
        appName: 'Apple Notes',
        reason: 'Fast personal capture channel is available.',
        suggestedWorkflow: 'Generate a morning brief + evening recap note each day.',
        priority: 'medium'
      });
    }
    if (hasAlbert) {
      recs.push({
        appName: 'Albert/Alfred',
        reason: 'Launcher can become command center entry point.',
        suggestedWorkflow: 'Bind launcher keyword commands to ZGC webhook actions and focus-mode toggles.',
        priority: 'high'
      });
    }
    if (hasCalendar) {
      recs.push({
        appName: 'Calendar',
        reason: 'Schedule visibility unlocks proactive planning.',
        suggestedWorkflow: 'Build pre-meeting prep tasks and post-meeting action extraction.',
        priority: 'high'
      });
    }
    if (hasMail) {
      recs.push({
        appName: 'Mail',
        reason: 'Inbox can feed task prioritization and revenue follow-ups.',
        suggestedWorkflow: 'Detect high-priority emails and generate response drafts + reminders.',
        priority: 'high'
      });
    }

    if (!hasNotion) {
      recs.push({
        appName: 'Notion (Recommended)',
        reason: 'Best free/low-cost option for structured knowledge + automation workflows.',
        suggestedWorkflow: 'Install and connect for project database, KPI dashboard, and SOP tracking.',
        priority: 'medium'
      });
    }
    if (!hasAlbert) {
      recs.push({
        appName: 'Raycast or Alfred (Recommended)',
        reason: 'Launcher shortcuts dramatically improve execution speed.',
        suggestedWorkflow: 'Add one-command triggers for sync, task capture, and focus mode.',
        priority: 'medium'
      });
    }

    return recs.slice(0, 12);
  }
}
