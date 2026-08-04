// ── Settings Manager ─────────────────────────────────────────────
// Persistent settings for dashboard configuration, theme, and personality.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../../data");
const SETTINGS_FILE = join(DATA_DIR, "settings.json");

export interface ThemeSettings {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  cardColor: string;
  fontFamily: string;
  dashboardName: string;
  avatarEmoji: string;
}

export interface VoiceSettings {
  enabled: boolean;
  speed: number;    // 0.5 to 2.0
  pitch: number;    // -100 to 100
  style: string;    // tone or persona description
  elevenLabsVoiceId?: string; // Optional custom voice clone via ElevenLabs
}

export interface UserProfile {
  name: string;
  context: string; // Biography, background info
  instructions: string; // Global behavioral rules and preferences for how the agent should act
}

export interface PersonalitySettings {
  systemPrompt: string;
  verbosity: number;     // 1-10
  formality: number;     // 1-10
  humor: number;         // 1-10
  creativity: number;    // 1-10
  voice: VoiceSettings;
}

export interface WorkspaceSettings {
  contentOutputPath: string;
  businessContentPath: string;
  mediaLibraryPath: string;
  exportsPath: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  schedule: string;     // cron-like description
  prompt: string;       // what to tell the agent
  enabled: boolean;
}

export interface ToolConfig {
  name: string;
  enabled: boolean;
  description: string;
}

export type ModelSwitchingMode =
  | "ranked_reset_5"
  | "adaptive_health"
  | "latency_first"
  | "cost_saver"
  | "resilience_cycle";

export interface OrchestrationSettings {
  adaptiveScaling: boolean;
  cloudPreference: "auto" | "cloud-first" | "balanced" | "local-first";
  modelSwitchingMode: ModelSwitchingMode;
  minAgents: number;
  maxAgentsLocal: number;
  maxAgentsCloud: number;
  allowSubteams: boolean;
  maxSubteamSizeLocal: number;
  maxSubteamSizeCloud: number;
  maxTotalWorkersLocal: number;
  maxTotalWorkersCloud: number;
}

export interface SubscriptionSettings {
  plan: "free" | "starter" | "pro" | "business" | "godmode";
  appStoreCompliant: boolean;
  godModePurchaseUrl: string;
  godModeDownloadUrl: string;
}

export interface IdeaEntry {
  id: string;
  title: string;
  description: string;
  category: "tool" | "feature" | "automation" | "use-case";
  status: "idea" | "in-progress" | "done";
  createdAt: string;
}

export interface Settings {
  onboardingComplete: boolean;
  model: string;
  theme: ThemeSettings;
  userProfile: UserProfile;
  personality: PersonalitySettings;
  workspace: WorkspaceSettings;
  orchestration: OrchestrationSettings;
  subscription: SubscriptionSettings;
  tools: ToolConfig[];
  automations: AutomationRule[];
  ideas: IdeaEntry[];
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
}

const DEFAULT_SETTINGS: Settings = {
  onboardingComplete: false,
  model: "llama-3.1-8b-instant",
  theme: {
    primaryColor: "#ff69b4",
    accentColor: "#ff1493",
    backgroundColor: "#0d0d1a",
    cardColor: "rgba(255, 105, 180, 0.08)",
    fontFamily: "'Inter', sans-serif",
    dashboardName: "ZeroZeroGravityClaw",
    avatarEmoji: "🪐",
  },
  userProfile: {
    name: "Master",
    context: "I built ZeroZeroGravityClaw to be my ultimate autonomous system.",
    instructions: "Always offer proactive ideas, be concise but incredibly smart. Prioritize my requests over generic protocols.",
  },
  personality: {
    systemPrompt: "",
    verbosity: 5,
    formality: 4,
    humor: 6,
    creativity: 7,
    voice: {
      enabled: true,
      speed: 1.0,
      pitch: 0,
      style: "Warm and conversational",
      elevenLabsVoiceId: "6aDn1KB0hjpdcocrUkmq",
    },
  },
  workspace: {
    contentOutputPath: "./output/content",
    businessContentPath: "./business",
    mediaLibraryPath: "./output/media",
    exportsPath: "./output/exports",
  },
  orchestration: {
    adaptiveScaling: true,
    cloudPreference: "auto",
    modelSwitchingMode: "ranked_reset_5",
    minAgents: 5,
    maxAgentsLocal: 8,
    maxAgentsCloud: 16,
    allowSubteams: true,
    maxSubteamSizeLocal: 2,
    maxSubteamSizeCloud: 5,
    maxTotalWorkersLocal: 28,
    maxTotalWorkersCloud: 80,
  },
  subscription: {
    plan: "free",
    appStoreCompliant: process.env.BUILD_TYPE === "public",
    godModePurchaseUrl: "https://zerogravityclaw.com/godmode",
    godModeDownloadUrl: "https://zerogravityclaw.com/downloads/godmode",
  },
  tools: [
    { name: "get_current_time", enabled: true, description: "Returns the current date and time" },
    { name: "web_search", enabled: true, description: "Fetch and read any web page" },
    { name: "web_scrape", enabled: true, description: "Extract data from web pages via CSS selectors" },
    { name: "read_file", enabled: true, description: "Read files on the local machine" },
    { name: "write_file", enabled: true, description: "Create or edit files" },
    { name: "list_directory", enabled: true, description: "List files in a directory" },
    { name: "run_command", enabled: true, description: "Execute shell commands" },
    { name: "save_memory", enabled: true, description: "Save facts to persistent memory" },
    { name: "ai_landscape", enabled: true, description: "Ranked AI ecosystem intelligence and native replication plans" },
    { name: "inbox_premium", enabled: true, description: "Premium inbox cleaner controls (screener, rules, unsubscribe, read later)" },
  ],
  automations: [],
  ideas: [
    {
      id: "idea-1",
      title: "Calendar Integration",
      description: "Connect to Google Calendar to check and create events",
      category: "tool",
      status: "idea",
      createdAt: new Date().toISOString(),
    },
    {
      id: "idea-2",
      title: "Daily Briefing",
      description: "Send a morning summary with weather, calendar, and tasks",
      category: "automation",
      status: "idea",
      createdAt: new Date().toISOString(),
    },
    {
      id: "idea-3",
      title: "Web Browsing",
      description: "Fetch, read, and scrape any web page",
      category: "tool",
      status: "done",
      createdAt: new Date().toISOString(),
    },
    {
      id: "idea-4",
      title: "Smart Reminders",
      description: "Set reminders that get sent to Telegram at the right time",
      category: "feature",
      status: "idea",
      createdAt: new Date().toISOString(),
    },
    {
      id: "idea-5",
      title: "Mac Access",
      description: "Read, create, and organize files + run commands",
      category: "tool",
      status: "done",
      createdAt: new Date().toISOString(),
    },
  ],
  apiKeys: {
    groq: "",
    telegram: "",
    openRouter: "",
    openai: "",
    anthropic: "",
    gemini: "",
    perplexity: "",
    huggingFace: "",
    moonshot: "",
    github: "",
    elevenLabs: "",
    licenseKey: "",
  },
};

function mergeToolsWithDefaults(rawTools: unknown): ToolConfig[] {
  const defaults = DEFAULT_SETTINGS.tools.map((tool) => ({ ...tool }));
  if (!Array.isArray(rawTools)) return defaults;

  const byName = new Map<string, ToolConfig>();
  for (const tool of defaults) {
    byName.set(tool.name, { ...tool });
  }

  for (const row of rawTools) {
    if (!row || typeof row !== "object") continue;
    const input = row as Partial<ToolConfig>;
    const name = String(input.name || "").trim();
    if (!name) continue;
    const existing = byName.get(name);
    if (existing) {
      byName.set(name, {
        ...existing,
        enabled: typeof input.enabled === "boolean" ? input.enabled : existing.enabled,
        description: String(input.description || existing.description || "").trim() || existing.description,
      });
      continue;
    }
    byName.set(name, {
      name,
      enabled: typeof input.enabled === "boolean" ? input.enabled : true,
      description: String(input.description || "").trim() || "Custom tool",
    });
  }

  return Array.from(byName.values());
}

let settings: Settings = structuredClone(DEFAULT_SETTINGS);

/** Load settings from disk */
export function loadSettings(): void {
  mkdirSync(DATA_DIR, { recursive: true });
  if (existsSync(SETTINGS_FILE)) {
    try {
      const raw = JSON.parse(readFileSync(SETTINGS_FILE, "utf-8"));
      settings = {
        ...DEFAULT_SETTINGS,
        ...raw,
        theme: { ...DEFAULT_SETTINGS.theme, ...(raw.theme || {}) },
        userProfile: { ...DEFAULT_SETTINGS.userProfile, ...(raw.userProfile || {}) },
        personality: {
          ...DEFAULT_SETTINGS.personality,
          ...(raw.personality || {}),
          voice: {
            ...DEFAULT_SETTINGS.personality.voice,
            ...((raw.personality && raw.personality.voice) || {}),
          },
        },
        workspace: { ...DEFAULT_SETTINGS.workspace, ...(raw.workspace || {}) },
        orchestration: { ...DEFAULT_SETTINGS.orchestration, ...(raw.orchestration || {}) },
        subscription: { ...DEFAULT_SETTINGS.subscription, ...(raw.subscription || {}) },
        apiKeys: { ...DEFAULT_SETTINGS.apiKeys, ...(raw.apiKeys || {}) },
        tools: mergeToolsWithDefaults(raw.tools),
      };
    } catch {
      settings = structuredClone(DEFAULT_SETTINGS);
    }
  }
}

/** Save settings to disk */
function saveSettings(): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
}

/** Placeholder sent to clients instead of a stored credential. */
export const MASKED_SECRET = "••••••••";

/** Drops masked placeholders so a UI round-trip cannot overwrite real keys. */
function mergeApiKeys(
  current: Settings["apiKeys"],
  incoming: Partial<Settings["apiKeys"]> = {},
): Settings["apiKeys"] {
  const merged = { ...current };
  for (const [name, value] of Object.entries(incoming)) {
    if (value === MASKED_SECRET) continue;
    (merged as Record<string, string>)[name] = String(value ?? "");
  }
  return merged;
}

/** Get all settings */
export function getSettings(): Settings {
  return settings;
}

/** Update a section of settings */
export function updateSettings(partial: Partial<Settings>): Settings {
  settings = {
    ...settings,
    ...partial,
    theme: { ...settings.theme, ...(partial.theme || {}) },
    userProfile: { ...settings.userProfile, ...(partial.userProfile || {}) },
    personality: {
      ...settings.personality,
      ...(partial.personality || {}),
      voice: {
        ...settings.personality.voice,
        ...((partial.personality && partial.personality.voice) || {}),
      },
    },
    workspace: { ...settings.workspace, ...(partial.workspace || {}) },
    orchestration: { ...settings.orchestration, ...(partial.orchestration || {}) },
    subscription: { ...settings.subscription, ...(partial.subscription || {}) },
    apiKeys: mergeApiKeys(settings.apiKeys, partial.apiKeys),
  };
  saveSettings();
  return settings;
}

/** Update theme settings */
export function updateTheme(theme: Partial<ThemeSettings>): ThemeSettings {
  settings.theme = { ...settings.theme, ...theme };
  saveSettings();
  return settings.theme;
}

/** Update personality settings */
export function updatePersonality(personality: Partial<PersonalitySettings>): PersonalitySettings {
  settings.personality = {
    ...settings.personality,
    ...personality,
    voice: {
      ...settings.personality.voice,
      ...((personality && personality.voice) || {}),
    },
  };
  saveSettings();
  return settings.personality;
}

/** Toggle a tool on/off */
export function toggleTool(toolName: string, enabled: boolean): ToolConfig[] {
  const tool = settings.tools.find((t) => t.name === toolName);
  if (tool) {
    tool.enabled = enabled;
    saveSettings();
  }
  return settings.tools;
}

/** Add a new idea */
export function addIdea(idea: Omit<IdeaEntry, "id" | "createdAt">): IdeaEntry {
  const entry: IdeaEntry = {
    ...idea,
    id: `idea-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  settings.ideas.push(entry);
  saveSettings();
  return entry;
}

/** Update idea status */
export function updateIdeaStatus(id: string, status: IdeaEntry["status"]): void {
  const idea = settings.ideas.find((i) => i.id === id);
  if (idea) {
    idea.status = status;
    saveSettings();
  }
}

/** Delete an idea */
export function deleteIdea(id: string): void {
  settings.ideas = settings.ideas.filter((i) => i.id !== id);
  saveSettings();
}
