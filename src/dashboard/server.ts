// ── Dashboard Server ─────────────────────────────────────────────
// Express server serving the dashboard UI and REST API.

import { createServer } from "http";
import express from "express";
import path, { join, dirname } from "path";
import { readFileSync, writeFileSync, existsSync, rmSync } from "fs";
import os from "os";
import { fileURLToPath } from "url";
import { execFile, execSync } from "child_process";
import crypto from "crypto";
import util from "util";
import http from "http";
import multer from "multer";
import {
  getActivities,
  getTodayStats,
  clearActivityLog,
  loadActivityLog,
  logActivity,
} from "./activity-log.js";
import {
  getSettings,
  updateTheme,
  updatePersonality,
  toggleTool,
  addIdea,
  updateIdeaStatus,
  deleteIdea,
  loadSettings,
  updateSettings,
  MASKED_SECRET,
} from "./settings.js";
import {
  addAutomation,
  updateAutomation,
  deleteAutomation,
  toggleAutomation,
  getSchedulerRuntimeConfig,
  updateSchedulerRuntimeConfig,
} from "../scheduler.js";
import {
  getSystemStats,
  getRunningProcesses,
  killProcess,
  scanForJunk,
  findDuplicatesAndOffload,
  analyzeProcess,
  generateAndRunMacro,
} from "../mac-optimizer.js";
import { getSkills, getSkillContent } from "./skills-manager.js";
import {
  addRun,
  addTask,
  deleteTask,
  getActiveRuns,
  getControlCenterState,
  getRuns,
  getTaskById,
  getTasks,
  loadControlCenterState,
  setAgentControls,
  type TaskItem,
  type TaskPriority,
  updateRun,
  updateTask,
} from "./control-center.js";
import { loadAppleNotesTodoCandidates, parseTodoCandidatesFromText } from "./notes-import.js";
import { corsPolicy, requireDashboardAccess } from "./access-control.js";
import { providerRegistry } from "../providers.js";
import { getModelRuntimeSnapshot, getRouterSummary } from "../llm/router.js";
import {
  getBestUnlockedChatModelForTier,
  getTieredContentModelCatalog,
  getUnlockedChatModelIdsForTier,
  MODEL_ACCESS_UNLOCK_COUNTS,
} from "../content-model-catalog.js";
import { skillsRegistry } from "../skills.js";
import { toolDefinitions } from "../tools/index.js";
import { bot } from "../bot.js";
import { runAgent } from "../agent.js";
import { apiRouter } from "../api/routes.js";
import {
  buildEliteRolePrompt,
  findEliteAgentMemberByRole,
  recordEliteAgentLearning,
  recordEliteAgentRun,
  getEliteAgentTeam,
  getEliteAgentTrainingSnapshot,
} from "../elite-agent-team.js";
import { getFeatureLockReason, hasFeature, resolveEntitlements, type FeatureKey, validateGodModeKey } from "../subscription.js";
import { terminalManager } from "../terminal-manager.js";
import { loadMemory } from "../memory.js";
import { config } from "../config.js";
import { sendEmail } from "../channels/email.js";
import {
  communityTrendSources,
  getAiLandscape,
  getFeatureDemand,
  getLandscapeCategories,
  getZgcAdoptionMatrix,
  summarizeNativeReplication,
  type AiLandscapeCategory,
} from "../ai-landscape.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, "../dashboard/public");
const PROJECT_DATA_DIR = join(process.cwd(), "data");
const MEMORY_FILE = join(PROJECT_DATA_DIR, "memory.md");
const SETTINGS_FILE = join(PROJECT_DATA_DIR, "settings.json");
const SKILLS_FILE = join(PROJECT_DATA_DIR, "skills.json");
const PROJECT_ROOT = process.cwd();
const TUNNEL_PID_FILE = join(PROJECT_ROOT, ".gravityclaw-tunnel.pid");
const TUNNEL_URL_FILE = join(PROJECT_ROOT, "tunnel.txt");
const TUNNEL_LOG_FILE = join(PROJECT_ROOT, "tunnel.log");
const LAUNCH_PUBLIC_URL_SCRIPT = join(PROJECT_ROOT, "scripts", "launch-zgc-public-url.sh");
const COPY_PUBLIC_URL_SCRIPT = join(PROJECT_ROOT, "scripts", "copy-zgc-url.sh");
const execFileAsync = util.promisify(execFile);

/** Never send stored provider credentials back over HTTP. */
function redactApiKeys<T extends Record<string, string>>(apiKeys: T): T {
  return Object.fromEntries(
    Object.entries(apiKeys || {}).map(([name, value]) => [name, value ? MASKED_SECRET : ""]),
  ) as T;
}

// Track boot time for uptime
const bootTime = Date.now();

interface SystemStatus {
  botOnline: boolean;
  botUsername: string;
  uptime: number;
  model: string;
  errors: number;
  personaStatus: string;
  personaMood: "chill" | "boss" | "slaying" | "productive" | "bored";
  runtimeState: RuntimeState;
  runtimeMessage: string;
  runtimeUpdatedAt: number;
  resourceLevel: ResourceLevel;
  diagnostics: RuntimeDiagnostics;
  selfHealing: RuntimeSelfHealing;
  runtimeEvents: RuntimeStatusEvent[];
}

type RuntimeState =
  | "attempting_to_run"
  | "running"
  | "paused"
  | "frozen"
  | "crashed"
  | "experiencing_issues"
  | "offline"
  | "updating"
  | "maintenance"
  | "self_upgrading"
  | "building_features"
  | "resource_risk";

type RuntimeSeverity = "info" | "warn" | "error";
type ResourceLevel = "normal" | "warning" | "critical";

interface RuntimeStatusEvent {
  id: number;
  ts: string;
  state: RuntimeState;
  severity: RuntimeSeverity;
  source: string;
  message: string;
  details?: Record<string, unknown>;
}

interface RuntimeDiagnostics {
  lastRunAt: string;
  eventLoopLagMs: number;
  memoryUsedMb: number;
  heapUsedMb: number;
  rssMb: number;
  load1m: number;
  diskFreeGb: number;
  resourceLevel: ResourceLevel;
  selfTests: {
    statusApi: boolean;
    scheduler: boolean;
    botReachable: boolean;
    autonomyEnabled: boolean;
  };
}

interface RuntimeSelfHealing {
  attempts: number;
  lastAttemptAt: string;
  lastAction: string;
  cooldownUntil: string;
}

const STATUS_EVENT_LIMIT = 120;
let statusEventSeq = 0;
const statusSseClients = new Set<express.Response>();

const createDefaultDiagnostics = (): RuntimeDiagnostics => ({
  lastRunAt: "",
  eventLoopLagMs: 0,
  memoryUsedMb: 0,
  heapUsedMb: 0,
  rssMb: 0,
  load1m: 0,
  diskFreeGb: -1,
  resourceLevel: "normal",
  selfTests: {
    statusApi: true,
    scheduler: true,
    botReachable: false,
    autonomyEnabled: false,
  },
});

const createDefaultSelfHealing = (): RuntimeSelfHealing => ({
  attempts: 0,
  lastAttemptAt: "",
  lastAction: "",
  cooldownUntil: "",
});

let systemStatus: SystemStatus = {
  botOnline: false,
  botUsername: "",
  uptime: 0,
  model: "",
  errors: 0,
  personaStatus: "Getting ready to slay the day... 💅",
  personaMood: "chill",
  runtimeState: "offline",
  runtimeMessage: "Waiting to start.",
  runtimeUpdatedAt: Date.now(),
  resourceLevel: "normal",
  diagnostics: createDefaultDiagnostics(),
  selfHealing: createDefaultSelfHealing(),
  runtimeEvents: [],
};

const PERSONA_STATUSES = [
  "💅 Filing my nails while the subagents do the heavy lifting.",
  "☕ Sipping a matcha latte and watching your productivity soar.",
  "🪐 Mapping out your empire. Main character energy only.",
  "✨ Polishing the code until it sparkles like my jewelry.",
  "💰 Finding new ways to scale your business. Stay tuned.",
  "💎 Monitoring your Mac like the treasure it is.",
  "🧘 Balancing your Life OS... peace is a full-time job.",
  "🔥 Burning through junk files. Your Mac is looking snatched.",
  "👠 Strutting through your tasks. No blockers today.",
  "🍸 Happy hour for your hardware—purging all that overhead.",
  "📸 Snapping screenshots of your success... figuratively.",
  "👑 Managing your kingdom. Every move is strategic.",
  "💸 Investing in your growth. Code is the new currency.",
  "🥂 Toasting to your next big win. It's coming.",
];

const getStatusPayload = () => {
  refreshDiagnostics();
  return {
    ...systemStatus,
    uptime: Date.now() - bootTime,
    todayStats: getTodayStats(),
    serverTime: new Date().toISOString(),
  };
};

const refreshDiagnostics = () => {
  const mem = process.memoryUsage();
  const cpus = os.loadavg();
  
  systemStatus.diagnostics = {
    lastRunAt: new Date().toISOString(),
    eventLoopLagMs: 0, // Simplified for now
    memoryUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    rssMb: Math.round(mem.rss / 1024 / 1024),
    load1m: Number(cpus[0].toFixed(2)),
    diskFreeGb: getDiskFreeGb(),
    resourceLevel: getResourceLevel(mem.heapUsed, getDiskFreeGb()),
    selfTests: {
      statusApi: true,
      scheduler: true,
      botReachable: systemStatus.botOnline,
      autonomyEnabled: true, // Placeholder or get from control state if needed
    },
  };
  systemStatus.resourceLevel = systemStatus.diagnostics.resourceLevel;
};

const getResourceLevel = (memUsed: number, diskFree: number): ResourceLevel => {
  if (memUsed > 800 * 1024 * 1024 || (diskFree > 0 && diskFree < 2)) return "critical";
  if (memUsed > 500 * 1024 * 1024 || (diskFree > 0 && diskFree < 5)) return "warning";
  return "normal";
};

const getDiskFreeGb = (): number => {
  try {
    const output = execSync("df -k / | tail -n 1", { encoding: "utf-8" }).trim();
    const parts = output.split(/\s+/);
    const availableKb = Number(parts[3] || "0");
    if (!Number.isFinite(availableKb) || availableKb <= 0) return -1;
    return Number((availableKb / 1024 / 1024).toFixed(2));
  } catch {
    return -1;
  }
};

type PublicUrlProvider = "cloudflare" | "localtunnel" | "unknown" | "none";

interface PublicUrlStatus {
  url: string;
  provider: PublicUrlProvider;
  running: boolean;
  pid: number | null;
  clipboardCopied?: boolean;
}

const readFirstLine = (value: string): string => {
  const [line = ""] = value.split(/\r?\n/, 1);
  return line.trim();
};

const readTunnelUrl = (): string => {
  if (!existsSync(TUNNEL_URL_FILE)) return "";
  try {
    return readFirstLine(readFileSync(TUNNEL_URL_FILE, "utf-8"));
  } catch {
    return "";
  }
};

const inferPublicUrlProvider = (url: string): PublicUrlProvider => {
  if (!url) return "none";
  if (url.includes(".trycloudflare.com")) return "cloudflare";
  if (url.includes(".loca.lt")) return "localtunnel";
  return "unknown";
};

const parseTunnelPid = (): number | null => {
  if (!existsSync(TUNNEL_PID_FILE)) return null;
  try {
    const raw = readFirstLine(readFileSync(TUNNEL_PID_FILE, "utf-8"));
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
};

const isPidAlive = (pid: number | null): boolean => {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const parseUrlFromOutput = (output: string): string => {
  const cloudflareMatch = output.match(/https:\/\/[-a-z0-9]+\.trycloudflare\.com/);
  if (cloudflareMatch?.[0]) return cloudflareMatch[0];

  const localTunnelMatch = output.match(/https:\/\/[-a-z0-9]+\.loca\.lt/);
  if (localTunnelMatch?.[0]) return localTunnelMatch[0];

  return "";
};

const getPublicUrlStatus = (): PublicUrlStatus => {
  const url = readTunnelUrl();
  const pid = parseTunnelPid();
  const running = isPidAlive(pid);

  return {
    url,
    provider: inferPublicUrlProvider(url),
    running,
    pid: running ? pid : null,
  };
};

const stopPublicUrlTunnel = (): { stopped: boolean; pid: number | null } => {
  const pid = parseTunnelPid();
  const running = isPidAlive(pid);

  if (running && pid) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // Ignore SIGTERM failures and continue cleanup.
    }
  }

  try {
    if (existsSync(TUNNEL_PID_FILE)) rmSync(TUNNEL_PID_FILE, { force: true });
  } catch {
    // ignore
  }

  return { stopped: running, pid };
};

const launchPublicUrlTunnel = async (): Promise<PublicUrlStatus & { output: string }> => {
  if (!existsSync(LAUNCH_PUBLIC_URL_SCRIPT)) {
    throw new Error(`Missing script: ${LAUNCH_PUBLIC_URL_SCRIPT}`);
  }

  let stdout = "";
  let stderr = "";
  try {
    const result = await execFileAsync("/bin/bash", [LAUNCH_PUBLIC_URL_SCRIPT], {
      cwd: PROJECT_ROOT,
      timeout: 180_000,
      encoding: "utf-8",
      maxBuffer: 4 * 1024 * 1024,
    });
    stdout = result.stdout || "";
    stderr = result.stderr || "";
  } catch (error: unknown) {
    const err = error as Partial<{ stdout: string; stderr: string; message: string }>;
    stdout = err.stdout || "";
    stderr = err.stderr || "";
    const detail = `${stdout}${stderr ? `\n${stderr}` : ""}`.trim();
    const fallback = (err.message || "").trim();
    throw new Error(detail || fallback || `Failed to execute ${LAUNCH_PUBLIC_URL_SCRIPT}.`);
  }

  const output = `${stdout}${stderr ? `\n${stderr}` : ""}`.trim();
  const parsedUrl = parseUrlFromOutput(output);

  if (parsedUrl) {
    try {
      writeFileSync(TUNNEL_URL_FILE, `${parsedUrl}\n`, "utf-8");
    } catch {
      // ignore URL persistence failure
    }
  }

  const status = getPublicUrlStatus();
  if (!status.url && parsedUrl) {
    status.url = parsedUrl;
    status.provider = inferPublicUrlProvider(parsedUrl);
  }

  if (!status.url) {
    throw new Error(
      `Public URL was not detected. Check ${TUNNEL_LOG_FILE} for details.`,
    );
  }

  const clipboardCopied = /Clipboard:\s*copied/i.test(output);
  return { ...status, clipboardCopied, output };
};

const copyPublicUrl = async (): Promise<PublicUrlStatus & { copied: boolean; output: string }> => {
  const status = getPublicUrlStatus();
  if (!status.url) {
    throw new Error(`No public URL found. Launch first with ${LAUNCH_PUBLIC_URL_SCRIPT}.`);
  }

  if (!existsSync(COPY_PUBLIC_URL_SCRIPT)) {
    throw new Error(`Missing script: ${COPY_PUBLIC_URL_SCRIPT}`);
  }

  const { stdout = "", stderr = "" } = await execFileAsync("/bin/bash", [COPY_PUBLIC_URL_SCRIPT], {
    cwd: PROJECT_ROOT,
    timeout: 30_000,
    encoding: "utf-8",
    maxBuffer: 1024 * 1024,
  });
  const output = `${stdout}${stderr ? `\n${stderr}` : ""}`;

  return {
    ...status,
    copied: /Copied URL to clipboard/i.test(output),
    output,
  };
};

const broadcastStatus = () => {
  if (statusSseClients.size === 0) return;
  const payload = JSON.stringify(getStatusPayload());
  for (const res of statusSseClients) {
    try {
      res.write(`event: status\ndata: ${payload}\n\n`);
    } catch {
      statusSseClients.delete(res);
    }
  }
};

const pushRuntimeEvent = ({
  state,
  severity = "info",
  source = "system",
  message,
  details,
}: {
  state?: RuntimeState;
  severity?: RuntimeSeverity;
  source?: string;
  message: string;
  details?: Record<string, unknown>;
}) => {
  const nextState = state || systemStatus.runtimeState;
  const event: RuntimeStatusEvent = {
    id: ++statusEventSeq,
    ts: new Date().toISOString(),
    state: nextState,
    severity,
    source,
    message,
    details,
  };
  systemStatus.runtimeEvents = [event, ...systemStatus.runtimeEvents].slice(0, STATUS_EVENT_LIMIT);
  if (severity === "error") {
    systemStatus.errors += 1;
  }
  broadcastStatus();
};

export function reportRuntimeStatus({
  state,
  message,
  severity = "info",
  source = "runtime",
  details,
}: {
  state?: RuntimeState;
  message: string;
  severity?: RuntimeSeverity;
  source?: string;
  details?: Record<string, unknown>;
}): void {
  if (state) {
    systemStatus.runtimeState = state;
  }
  systemStatus.runtimeMessage = message;
  systemStatus.runtimeUpdatedAt = Date.now();
  pushRuntimeEvent({
    state: systemStatus.runtimeState,
    severity,
    source,
    message,
    details,
  });
}

function rotatePersonaStatus() {
  const currentAction = systemStatus.personaStatus;
  // If we're not currently doing something specific (like a tool execution), rotate.
  if (PERSONA_STATUSES.includes(currentAction) || currentAction.includes("ready to slay")) {
    const next = PERSONA_STATUSES[Math.floor(Math.random() * PERSONA_STATUSES.length)];
    const moodMap: Record<string, SystemStatus["personaMood"]> = {
      "💅": "chill",
      "☕": "chill",
      "🪐": "boss",
      "✨": "slaying",
      "💰": "boss",
      "💎": "productive",
      "🧘": "chill",
      "🔥": "slaying",
      "👠": "slaying",
      "🍸": "chill",
      "📸": "productive",
      "👑": "boss",
      "💸": "boss",
      "🥂": "boss",
    };
    
    // Extract emoji to determine mood
    const emojiMatch = next.match(/^[\p{Emoji_Presentation}\p{Emoji}\uFE0F]/u);
    const mood = emojiMatch ? (moodMap[emojiMatch[0]] || "boss") : "boss";
    
    updateSystemStatus({ personaStatus: next, personaMood: mood });
  }
}

/** Update the system status (called from index.ts) */
export function updateSystemStatus(status: Partial<SystemStatus>): void {
  systemStatus = { ...systemStatus, ...status };
}

/** Attaches legacy routes and crons to an existing Express app & HTTP Server */
export function setupLegacyDashboard(app: express.Express, server: http.Server) {
  // Load persisted data
  loadActivityLog();
  loadSettings();
  loadControlCenterState();

  // Initial status rotation
  setInterval(rotatePersonaStatus, 60000); // Every minute

  // Parse JSON/form payloads for control routes.
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(corsPolicy);
  app.use(requireDashboardAccess);

  const controlState = getControlCenterState();
  updateSchedulerRuntimeConfig({
    schedulerEnabled: controlState.agentControls.schedulerEnabled,
    automationsEnabled: controlState.agentControls.automationsEnabled,
    osGuardianEnabled: controlState.agentControls.osGuardianEnabled,
    deepCleanupEnabled: controlState.agentControls.deepCleanupEnabled,
  });

  const runtimeFlags = {
    researcherEnabled: controlState.agentControls.researcherEnabled && hasFeature("autonomous_loops"),
    heartbeatEnabled: controlState.agentControls.heartbeatEnabled && hasFeature("autonomous_loops"),
    agentChatEnabled: controlState.agentControls.agentChatEnabled,
    isPaused: controlState.agentControls.isPaused,
    subagentsPaused: controlState.agentControls.subagentsPaused,
  };
  const AUTONOMY_BACKOFF_MS = 15 * 60 * 1000;
  const HEARTBEAT_MIN_INTERVAL_MS = 20 * 60 * 1000;
  let autonomyBackoffUntil = 0;
  let researcherJobInFlight = false;
  let heartbeatJobInFlight = false;
  let lastHeartbeatRunAt = 0;

  const autonomyInBackoff = () => Date.now() < autonomyBackoffUntil;

  const registerAutonomyError = (err: unknown, source: string) => {
    const message = String((err as any)?.message || err || "");
    const shouldBackoff = /429|rate[_\s-]?limit|decommissioned/i.test(message);
    if (shouldBackoff) {
      autonomyBackoffUntil = Date.now() + AUTONOMY_BACKOFF_MS;
      const minutes = Math.round(AUTONOMY_BACKOFF_MS / 60000);
      console.warn(`[Autonomy] ${source} hit provider limits. Pausing autonomous loops for ${minutes} minutes.`);
    }
  };

  const enforceFeature = (res: express.Response, feature: FeatureKey): boolean => {
    if (hasFeature(feature)) return true;
    const reason = getFeatureLockReason(feature);
    res.status(403).json({
      error: `Feature locked: ${reason}`,
      feature,
      entitlements: resolveEntitlements(),
    });
    return false;
  };

  app.use(
    express.static(PUBLIC_DIR, {
      etag: false,
      lastModified: false,
      setHeaders: (res) => {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
        res.setHeader("Surrogate-Control", "no-store");
      },
    }),
  );

  // Mount the secure API routes for external apps (Mac App / iOS App)
  app.use("/api/v1", apiRouter);

  // WhatsApp Webhook (Twilio)
  app.post("/webhooks/whatsapp", async (req, res) => {
    try {
      const { WhatsAppChannel, verifyTwilioSignature } = await import("../channels/whatsapp.js");
      const signatureUrl = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
      if (!verifyTwilioSignature(String(req.headers["x-twilio-signature"] || ""), signatureUrl, req.body)) {
        res.status(403).send("Invalid signature");
        return;
      }
      const channel = new WhatsAppChannel(); // This is inefficient but fine for now, or I can access it via hub
      await channel.handleWebhook(req.body);
      res.status(200).send("OK");
    } catch (error) {
      console.error("WhatsApp webhook error:", error);
      res.status(500).send("Error");
    }
  });

  const preview = (value: unknown, max = 1200): string => {
    const text = typeof value === "string" ? value : String(value ?? "");
    return text.length > max ? `${text.slice(0, max)}…` : text;
  };

  const normalizeTaskKey = (value: string): string =>
    String(value || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const toTaskPriority = (value: unknown): TaskPriority => {
    const clean = String(value || "")
      .trim()
      .toLowerCase();
    if (clean === "low" || clean === "medium" || clean === "high" || clean === "critical") {
      return clean;
    }
    return "medium";
  };

  const toTagList = (value: unknown): string[] => {
    const raw = Array.isArray(value)
      ? value
      : String(value || "")
          .split(",")
          .map((item) => item.trim());
    const dedupe = new Set<string>();
    const output: string[] = [];
    for (const item of raw) {
      const tag = String(item || "").trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (dedupe.has(key)) continue;
      dedupe.add(key);
      output.push(tag.slice(0, 50));
      if (output.length >= 16) break;
    }
    return output;
  };

  const toBoolean = (value: unknown): boolean => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;
    if (typeof value === "string") {
      const clean = value.trim().toLowerCase();
      return clean === "1" || clean === "true" || clean === "yes" || clean === "on";
    }
    return false;
  };

  const clampInt = (value: unknown, min: number, max: number, fallback: number): number => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(numeric)));
  };

  const executeControlTask = async (task: TaskItem, source = "control-center"): Promise<string> => {
    updateTask(task.id, { status: "in_progress" });
    const taskPrompt = `Task title: ${task.title}\nTask details: ${task.details || "(none)"}\n\nExecute this task now and return a concise completion summary plus next steps.`;
    const run = addRun({
      kind: "agent",
      title: `Task Run: ${task.title}`,
      input: taskPrompt,
      status: "running",
      metadata: { taskId: task.id, source },
    });
    updateRun(run.id, { startedAt: new Date().toISOString() });

    try {
      const result = await runAgent(taskPrompt);
      updateRun(run.id, {
        status: "completed",
        endedAt: new Date().toISOString(),
        outputPreview: preview(result),
      });
      updateTask(task.id, { status: "done" });
      logActivity("system", "internal", `Task completed via ${source}: ${task.title}`, {
        taskId: task.id,
      });
      return result;
    } catch (err: unknown) {
      const message = String((err as { message?: string })?.message || err || "Unknown task execution error");
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: message,
      });
      updateTask(task.id, { status: "blocked" });
      logActivity("error", "internal", `Task failed via ${source}: ${task.title} — ${message}`, {
        taskId: task.id,
      });
      throw new Error(message);
    }
  };

  const resolveTelegramChatId = (chatId?: unknown): number | null => {
    const fromBody = Number(chatId);
    if (Number.isInteger(fromBody) && fromBody !== 0) return fromBody;
    const fromEnv = Number(process.env.TELEGRAM_CHAT_ID || "");
    if (Number.isInteger(fromEnv) && fromEnv !== 0) return fromEnv;
    const fromConfig = Number(config.allowedUserIds?.[0] || "");
    if (Number.isInteger(fromConfig) && fromConfig !== 0) return fromConfig;
    return null;
  };

  const sendTelegramMessage = async (chatId: number, message: string): Promise<void> => {
    const clean = String(message || "").trim();
    if (!clean) throw new Error("Message is required.");
    const safeMessage = clean.length > 4096 ? clean.slice(0, 4096) : clean;

    try {
      await bot.api.sendMessage(chatId, safeMessage, { parse_mode: "Markdown" });
    } catch {
      await bot.api.sendMessage(chatId, safeMessage);
    }
  };

  const slugifyRoomName = (raw: string, fallback = "zgc-meeting"): string => {
    const value = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 56);
    return value || fallback;
  };

  const getCommsChannels = () => {
    const defaultChatId = resolveTelegramChatId();
    return {
      generatedAt: new Date().toISOString(),
      telegram: {
        enabled: Boolean(config.telegramBotToken && defaultChatId),
        botUsername: systemStatus.botUsername || "",
        defaultChatId,
      },
      email: {
        enabled: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
        from: process.env.SMTP_USER || "",
      },
      call: {
        enabled: true,
        voiceCallPath: "/call.html",
      },
      videoChat: {
        enabled: true,
        defaultProvider: "jitsi",
      },
      meeting: {
        enabled: true,
        defaultProvider: "jitsi",
      },
    };
  };

  const getProviderRows = () => {
    return providerRegistry.getAll().map((p) => ({
      ...p,
      hasApiKey: providerRegistry.hasApiKey(p),
    }));
  };

  const getControlOverview = () => {
    const settings = getSettings();
    const scheduler = getSchedulerRuntimeConfig();
    const persisted = getControlCenterState();

    return {
      generatedAt: new Date().toISOString(),
      status: {
        ...systemStatus,
        uptime: Date.now() - bootTime,
      },
      todayStats: getTodayStats(),
      system: getSystemStats(),
      settings: {
        model: settings.model,
        tools: settings.tools,
        automations: settings.automations,
        theme: settings.theme,
        userProfile: settings.userProfile,
        personality: settings.personality,
        workspace: settings.workspace,
        subscription: settings.subscription,
      },
      entitlements: resolveEntitlements(),
      controls: {
        ...persisted.agentControls,
        ...scheduler,
        researcherEnabled: runtimeFlags.researcherEnabled,
        heartbeatEnabled: runtimeFlags.heartbeatEnabled,
        agentChatEnabled: runtimeFlags.agentChatEnabled,
        isPaused: persisted.agentControls.isPaused,
        subagentsPaused: persisted.agentControls.subagentsPaused,
      },
      tasks: getTasks(),
      activeRuns: getActiveRuns(),
      runs: getRuns(60),
      providers: getProviderRows(),
      skills: skillsRegistry.getAll(),
      localSkills: getSkills(),
      toolCatalog: toolDefinitions
        .map((tool) => {
          if (!tool.function) return null;
          return {
            name: tool.function.name,
            description: tool.function.description ?? "",
          };
        })
        .filter(Boolean),
      eliteTeam: getEliteAgentTeam(),
      eliteTeamTraining: getEliteAgentTrainingSnapshot(),
      activity: getActivities(80),
    };
  };

  // ── API: Status ────────────────────────────────────────────────
  app.get("/api/status", (_req, res) => {
    res.json({
      ...systemStatus,
      uptime: Date.now() - bootTime,
      todayStats: getTodayStats(),
    });
  });

  // Legacy + external dashboard aggregators use this unified payload.
  app.get("/api/dashboard/state", (_req, res) => {
    res.json({
      generatedAt: new Date().toISOString(),
      status: getStatusPayload(),
      overview: getControlOverview(),
      tasks: getTasks(),
      activeRuns: getActiveRuns(),
      runs: getRuns(60),
      comms: getCommsChannels(),
      publicUrl: getPublicUrlStatus(),
    });
  });

  app.get("/api/public-url", (_req, res) => {
    const status = getPublicUrlStatus();
    res.json({
      ...status,
      tunnelLogFile: TUNNEL_LOG_FILE,
      tunnelUrlFile: TUNNEL_URL_FILE,
      launchScript: LAUNCH_PUBLIC_URL_SCRIPT,
    });
  });

  app.post("/api/public-url/launch", async (_req, res) => {
    try {
      const result = await launchPublicUrlTunnel();
      res.json({
        url: result.url,
        provider: result.provider,
        running: result.running,
        pid: result.pid,
        clipboardCopied: Boolean(result.clipboardCopied),
        output: result.output,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ error: message, status: getPublicUrlStatus() });
    }
  });

  app.post("/api/public-url/copy", async (_req, res) => {
    try {
      const result = await copyPublicUrl();
      res.json({
        url: result.url,
        provider: result.provider,
        running: result.running,
        pid: result.pid,
        copied: result.copied,
        output: result.output,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ error: message, status: getPublicUrlStatus() });
    }
  });

  app.delete("/api/public-url", (_req, res) => {
    const result = stopPublicUrlTunnel();
    res.json({
      success: true,
      stopped: result.stopped,
      pid: result.pid,
      status: getPublicUrlStatus(),
    });
  });

  // ── API: Communication Channels ────────────────────────────────
  app.get("/api/comms/channels", (_req, res) => {
    res.json(getCommsChannels());
  });

  app.post("/api/comms/telegram/send", async (req, res) => {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const chatId = resolveTelegramChatId(req.body?.chatId);
    if (!chatId) {
      res.status(400).json({
        error: "Telegram chat ID is not configured. Set TELEGRAM_CHAT_ID or ALLOWED_USER_IDS.",
      });
      return;
    }

    try {
      await sendTelegramMessage(chatId, message);
      logActivity("message", "outbound", `[Telegram → ${chatId}] ${preview(message, 220)}`, {
        channel: "telegram",
        chatId,
      });
      res.json({ success: true, channel: "telegram", chatId });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logActivity("error", "internal", `Telegram send failed: ${msg}`);
      res.status(500).json({ error: `Telegram send failed: ${msg}` });
    }
  });

  app.post("/api/comms/email/send", async (req, res) => {
    const to = String(req.body?.to || "").trim();
    const subject = String(req.body?.subject || "").trim();
    const body = String(req.body?.body || "").trim();
    const html = Boolean(req.body?.html);

    if (!to || !subject || !body) {
      res.status(400).json({ error: "to, subject, and body are required." });
      return;
    }

    const result = await sendEmail({ to, subject, body, html });
    if (!String(result).startsWith("✅")) {
      res.status(500).json({ error: result });
      return;
    }

    logActivity("message", "outbound", `[Email → ${to}] ${subject}`, { channel: "email", to });
    res.json({ success: true, channel: "email", result });
  });

  app.post("/api/comms/meeting/create", (req, res) => {
    const provider = String(req.body?.provider || "jitsi").trim().toLowerCase();
    const title = String(req.body?.title || "ZGC Strategy Session")
      .trim()
      .slice(0, 140);
    const roomInput = String(req.body?.room || "").trim();
    const room = slugifyRoomName(roomInput || `${title}-${Date.now().toString(36)}`, "zgc-room");
    const durationMinutes = Math.max(15, Math.min(240, Number(req.body?.durationMinutes || 45)));
    const startsAt = req.body?.startsAt ? String(req.body.startsAt) : new Date().toISOString();

    let meetingUrl = "";
    if (provider === "jitsi") {
      meetingUrl = `https://meet.jit.si/${encodeURIComponent(room)}`;
    } else if (provider === "google") {
      meetingUrl = process.env.GOOGLE_MEET_URL || "https://meet.google.com/new";
    } else if (provider === "zoom") {
      meetingUrl = String(process.env.ZOOM_MEETING_URL || "").trim();
      if (!meetingUrl) {
        res.status(400).json({ error: "ZOOM_MEETING_URL is not configured." });
        return;
      }
    } else if (provider === "custom") {
      meetingUrl = String(req.body?.customUrl || "").trim();
      if (!meetingUrl) {
        res.status(400).json({ error: "customUrl is required for custom provider." });
        return;
      }
    } else {
      res.status(400).json({ error: `Unsupported meeting provider: ${provider}` });
      return;
    }

    const inviteText = `You're invited to "${title}"\nProvider: ${provider}\nStarts: ${startsAt}\nDuration: ${durationMinutes} min\nJoin: ${meetingUrl}`;
    logActivity("system", "internal", `Meeting link created (${provider}): ${meetingUrl}`, {
      channel: "meeting",
      provider,
      room,
    });

    res.json({
      success: true,
      title,
      provider,
      room,
      startsAt,
      durationMinutes,
      meetingUrl,
      inviteText,
    });
  });

  // ── API: Unified Control Center ───────────────────────────────
  app.get("/api/control/overview", (_req, res) => {
    res.json(getControlOverview());
  });

  app.get("/api/control/tasks", (_req, res) => {
    res.json(getTasks());
  });

  app.post("/api/control/tasks", (req, res) => {
    const title = String(req.body?.title || "").trim();
    if (!title) {
      res.status(400).json({ error: "Task title is required." });
      return;
    }

    const task = addTask({
      title,
      details: String(req.body?.details || ""),
      status: req.body?.status,
      priority: req.body?.priority,
      dueAt: req.body?.dueAt,
      tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
    });
    logActivity("system", "internal", `Task added: ${task.title}`, { taskId: task.id });
    res.json(task);
  });

  app.put("/api/control/tasks/:id", (req, res) => {
    const task = updateTask(req.params.id, {
      title: req.body?.title,
      details: req.body?.details,
      status: req.body?.status,
      priority: req.body?.priority,
      dueAt: req.body?.dueAt,
      tags: req.body?.tags,
    });

    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }

    res.json(task);
  });

  app.delete("/api/control/tasks/:id", (req, res) => {
    const removed = deleteTask(req.params.id);
    if (!removed) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    res.json({ ok: true });
  });

  interface NotesImportOptions {
    text: string;
    source: string;
    folder: string;
    noteQuery: string;
    priority: TaskPriority;
    includeCompleted: boolean;
    autoRun: boolean;
    autoRunLimit: number;
    maxNotes: number;
    maxTasks: number;
    customTags: string[];
    noteTitle: string;
    folderName: string;
  }

  const readString = (value: unknown, fallback = ""): string => String(value ?? fallback).trim();

  const mergeTags = (a: string[], b: string[]): string[] => Array.from(new Set([...a, ...b])).slice(0, 16);

  const buildNotesImportOptions = (
    body: Record<string, unknown>,
    defaults: Partial<NotesImportOptions> = {},
  ): NotesImportOptions => {
    const defaultTags = Array.isArray(defaults.customTags) ? defaults.customTags : [];
    const incomingTags = toTagList(body.tags);
    return {
      text: readString(body.text, defaults.text || ""),
      source: readString(body.source, defaults.source || ""),
      folder: readString(body.folder, defaults.folder || ""),
      noteQuery: readString(body.noteQuery, defaults.noteQuery || ""),
      priority: toTaskPriority(body.priority ?? defaults.priority ?? "medium"),
      includeCompleted: toBoolean(body.includeCompleted ?? defaults.includeCompleted ?? false),
      autoRun: toBoolean(body.autoRun ?? defaults.autoRun ?? false),
      autoRunLimit: clampInt(body.autoRunLimit ?? defaults.autoRunLimit ?? 3, 1, 12, 3),
      maxNotes: clampInt(body.maxNotes ?? defaults.maxNotes ?? 40, 1, 500, 40),
      maxTasks: clampInt(body.maxTasks ?? defaults.maxTasks ?? 120, 1, 500, 120),
      customTags: mergeTags(defaultTags, incomingTags),
      noteTitle: readString(body.noteTitle, defaults.noteTitle || "Manual iPhone Notes Import"),
      folderName: readString(body.folderName, defaults.folderName || "iPhone Notes"),
    };
  };

  const importNotesTasks = async (
    options: NotesImportOptions,
    context: { taskRunSource: string } = { taskRunSource: "notes-import" },
  ) => {
    const text = options.text;
    const source = options.source.toLowerCase();

    let notesMatched = 0;
    let warnings: string[] = [];
    let candidates: Awaited<ReturnType<typeof loadAppleNotesTodoCandidates>>["candidates"] = [];
    let sourceUsed: "apple_notes" | "text_import" = "apple_notes";

    if (text.trim() || source === "text" || source === "text_import" || source === "manual") {
      sourceUsed = "text_import";
      const parsed = parseTodoCandidatesFromText(text, {
        noteTitle: options.noteTitle,
        folderName: options.folderName,
        includeCompleted: options.includeCompleted,
        allowBullets: true,
        maxTasks: options.maxTasks,
      });
      candidates = parsed.candidates;
      warnings = parsed.warnings;
      notesMatched = text.trim() ? 1 : 0;
    } else {
      sourceUsed = "apple_notes";
      const loaded = await loadAppleNotesTodoCandidates({
        folder: options.folder,
        noteQuery: options.noteQuery,
        includeCompleted: options.includeCompleted,
        maxNotes: options.maxNotes,
        maxTasks: options.maxTasks,
      });
      candidates = loaded.candidates;
      warnings = loaded.warnings;
      notesMatched = loaded.notesMatched;
    }

    const existingTaskKeys = new Set(getTasks().map((task) => normalizeTaskKey(task.title)));
    const createdTasks: TaskItem[] = [];
    let skippedDuplicates = 0;

    for (const candidate of candidates.slice(0, options.maxTasks)) {
      const title = String(candidate.title || "").trim();
      if (!title) continue;

      const key = normalizeTaskKey(title);
      if (!key) continue;
      if (existingTaskKeys.has(key)) {
        skippedDuplicates += 1;
        continue;
      }
      existingTaskKeys.add(key);

      const sourceTags = sourceUsed === "apple_notes" ? ["notes-import", "apple-notes"] : ["notes-import", "iphone-notes"];
      const tags = Array.from(new Set([...sourceTags, ...options.customTags])).slice(0, 16);
      const details = String(candidate.details || "").trim();
      const status = candidate.completed ? "done" : "todo";
      const task = addTask({
        title,
        details,
        priority: options.priority,
        status,
        tags,
      });
      createdTasks.push(task);
    }

    const runResults: Array<{ taskId: string; ok: boolean; preview?: string; error?: string }> = [];
    if (options.autoRun && createdTasks.length) {
      const runnable = createdTasks.filter((task) => task.status !== "done").slice(0, options.autoRunLimit);
      for (const task of runnable) {
        try {
          const response = await executeControlTask(task, context.taskRunSource);
          runResults.push({
            taskId: task.id,
            ok: true,
            preview: preview(response, 220),
          });
        } catch (err: unknown) {
          runResults.push({
            taskId: task.id,
            ok: false,
            error: String((err as { message?: string })?.message || err || "Task execution failed"),
          });
        }
      }
    }

    logActivity(
      "system",
      "internal",
      `Notes import completed (${sourceUsed}) — created ${createdTasks.length} task(s), skipped ${skippedDuplicates}.`,
      {
        source: sourceUsed,
        notesMatched,
        candidateCount: candidates.length,
        created: createdTasks.length,
        skippedDuplicates,
        autoRunRequested: options.autoRun,
        autoRunAttempted: runResults.length,
      },
    );

    return {
      ok: true,
      source: sourceUsed,
      notesMatched,
      candidateCount: candidates.length,
      created: createdTasks.length,
      skippedDuplicates,
      createdTaskIds: createdTasks.map((task) => task.id),
      autoRun: {
        requested: options.autoRun,
        attempted: runResults.length,
        completed: runResults.filter((item) => item.ok).length,
        failed: runResults.filter((item) => !item.ok).length,
        results: runResults,
      },
      warnings,
      hint:
        sourceUsed === "apple_notes" && notesMatched === 0
          ? "No synced Apple Notes found. Use pasted import for iPhone Notes that are not in iCloud."
          : undefined,
    };
  };

  app.post("/api/integrations/notes/import", async (req, res) => {
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const options = buildNotesImportOptions(body);

    try {
      const result = await importNotesTasks(options, { taskRunSource: "notes-import" });
      res.json(result);
    } catch (err: unknown) {
      const message = String((err as { message?: string })?.message || err || "Failed to read notes.");
      res.status(500).json({
        ok: false,
        error: message,
        hint: "If iPhone Notes is not syncing to iCloud, use pasted text import in Planner.",
      });
    }
  });

  app.post("/api/integrations/notes/import/shortcut", async (req, res) => {
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const shortcutText =
      readString(body.text) || readString(body.note) || readString(body.input) || readString(body.content);

    if (!shortcutText) {
      res.status(400).json({
        ok: false,
        error: "Shortcut payload is missing note text. Provide `text` (or `note`/`input`).",
      });
      return;
    }

    const options = buildNotesImportOptions(body, {
      source: "text_import",
      text: shortcutText,
      noteTitle: "iPhone Shortcut Import",
      folderName: "iPhone Notes Shortcut",
      customTags: ["iphone-shortcut", "notes-import"],
      autoRun: false,
      maxTasks: 80,
    });

    try {
      const result = await importNotesTasks(options, { taskRunSource: "notes-import-shortcut" });
      res.json({
        ...result,
        shortcutAccepted: true,
      });
    } catch (err: unknown) {
      const message = String((err as { message?: string })?.message || err || "Failed to import shortcut notes.");
      res.status(500).json({
        ok: false,
        error: message,
      });
    }
  });

  app.post("/api/control/tasks/:id/run", async (req, res) => {
    const task = getTaskById(req.params.id);
    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    try {
      const result = await executeControlTask(task, "control-center");
      res.json({ ok: true, response: result });
    } catch (err: unknown) {
      const message = String((err as { message?: string })?.message || err || "Task run failed.");
      res.status(500).json({ error: message });
    }
  });

  app.get("/api/control/runs", (req, res) => {
    const limit = Number(req.query.limit) || 80;
    res.json(getRuns(limit));
  });

  app.get("/api/control/models", (_req, res) => {
    const entitlements = resolveEntitlements();
    const providers = getProviderRows();
    const currentModel = getSettings().model;
    const routerSummary = getRouterSummary();
    const unlockedChatModelIds = getUnlockedChatModelIdsForTier(entitlements.plan, entitlements.buildType);
    const isPublicBuild = entitlements.buildType === "public";
    const isModelVisible = (model: string): boolean =>
      !isPublicBuild || unlockedChatModelIds.has(model) || model === currentModel;

    const autoRow = {
      providerId: "adaptive-router",
      providerName: "Adaptive Auto Router",
      model: "auto",
      providerEnabled: true,
      isLocal: false,
      selected: currentModel === "auto",
      powerTier: "elite",
      powerScore: 99,
      speedClass: "balanced",
      features: ["auto-switch", "workload-aware", "rate-limit-recovery", "latency-aware"],
      usage: {
        requestsUsed: 0,
        requestLimit: null,
        requestUsagePct: 0,
        tokensUsed: 0,
        tokenLimit: null,
        tokenUsagePct: 0,
        avgLatencyMs: 0,
        failureRatePct: 0,
        inCooldown: false,
        cooldownRemainingMs: 0,
      },
      stats: {
        calls: 0,
        successes: 0,
        failures: 0,
        rateLimits: 0,
        lastUsedAt: "",
        lastError: "",
      },
      routerSummary,
    };

    const modelRows = providers
      .flatMap((provider) =>
        provider.models
          .filter((model) => isModelVisible(model))
          .map((model) => {
          const runtime = getModelRuntimeSnapshot(model);
          return {
            providerId: provider.id,
            providerName: provider.name,
            model,
            providerEnabled: provider.enabled && provider.hasApiKey,
            isLocal: provider.isLocal,
            selected: model === currentModel,
            tierAccessible: !isPublicBuild || unlockedChatModelIds.has(model),
            powerTier: runtime.powerTier,
            powerScore: runtime.powerScore,
            speedClass: runtime.speedClass,
            features: runtime.features,
            usage: {
              requestsUsed: runtime.requestsUsed,
              requestLimit: runtime.requestLimit,
              requestUsagePct: runtime.requestUsagePct,
              tokensUsed: runtime.tokensUsed,
              tokenLimit: runtime.tokenLimit,
              tokenUsagePct: runtime.tokenUsagePct,
              avgLatencyMs: runtime.avgLatencyMs,
              failureRatePct: runtime.failureRatePct,
              inCooldown: runtime.inCooldown,
              cooldownRemainingMs: runtime.cooldownRemainingMs,
            },
            stats: {
              calls: runtime.calls,
              successes: runtime.successes,
              failures: runtime.failures,
              rateLimits: runtime.rateLimits,
              lastUsedAt: runtime.lastUsedAt,
              lastError: runtime.lastError,
            },
          };
        }),
      )
      .sort((a, b) => {
        const scoreDelta = (b.powerScore || 0) - (a.powerScore || 0);
        if (scoreDelta !== 0) return scoreDelta;
        return String(a.model).localeCompare(String(b.model));
      });

    res.json([autoRow, ...modelRows]);
  });

  app.get("/api/control/content-models", (_req, res) => {
    const entitlements = resolveEntitlements();
    const settings = getSettings();
    const catalog = getTieredContentModelCatalog(entitlements.plan, entitlements.buildType);
    const fallbackModel = getBestUnlockedChatModelForTier(entitlements.plan, entitlements.buildType);
    const modelAccess = {
      mode: entitlements.buildType === "public" ? "tier_progressive" : "unlocked",
      unlockedModelsPerCategory: MODEL_ACCESS_UNLOCK_COUNTS[entitlements.plan] || MODEL_ACCESS_UNLOCK_COUNTS.free,
      freeTierRule: "Free plan gets lower 7 models in every category. Higher tiers unlock progressively higher-ranked models.",
      progression: MODEL_ACCESS_UNLOCK_COUNTS,
      recommendedChatFallback: fallbackModel,
      activeSwitchingMode: settings.orchestration?.modelSwitchingMode || "ranked_reset_5",
      defaultSwitchingMode: "ranked_reset_5",
      switchingModes: [
        {
          id: "ranked_reset_5",
          label: "Ranked Reset 5",
          description: "Start at top-ranked model, step downward, and reset to top every 5 fallback hops.",
          recommended: true,
        },
        {
          id: "adaptive_health",
          label: "Adaptive Health",
          description: "Score by workload fit, model health, and system pressure for best live routing.",
        },
        {
          id: "latency_first",
          label: "Latency First",
          description: "Prioritize fastest historically responding models.",
        },
        {
          id: "cost_saver",
          label: "Cost Saver",
          description: "Prefer free and cheapest models first, then speed fallbacks.",
        },
        {
          id: "resilience_cycle",
          label: "Resilience Cycle",
          description: "Prioritize models with the lowest failure rates and stable response history.",
        },
      ],
    };
    res.json({
      generatedAt: new Date().toISOString(),
      activeChatModel: settings.model,
      modelAccess,
      catalog,
    });
  });

  app.get("/api/control/ai-landscape", (req, res) => {
    const categoryRaw = String(req.query.category || "").trim().toLowerCase();
    const categorySet = new Set(getLandscapeCategories());
    const category = categorySet.has(categoryRaw as AiLandscapeCategory)
      ? (categoryRaw as AiLandscapeCategory)
      : undefined;
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 20));

    res.json({
      generatedAt: new Date().toISOString(),
      category: category || "all",
      categories: getLandscapeCategories(),
      landscape: getAiLandscape(category).slice(0, limit),
      topFeatures: getFeatureDemand().slice(0, limit),
      zgcAdoption: getZgcAdoptionMatrix().slice(0, limit),
      nativeReplicationPlan: summarizeNativeReplication(category),
      trendSources: communityTrendSources,
    });
  });

  app.put("/api/control/model", (req, res) => {
    if (!enforceFeature(res, "advanced_models")) return;

    const model = String(req.body?.model || "").trim();
    if (!model) {
      res.status(400).json({ error: "Model is required." });
      return;
    }

    const entitlements = resolveEntitlements();
    if (
      entitlements.buildType === "public" &&
      model !== "auto" &&
      !getUnlockedChatModelIdsForTier(entitlements.plan, entitlements.buildType).has(model)
    ) {
      const fallbackModel = getBestUnlockedChatModelForTier(entitlements.plan, entitlements.buildType);
      res.status(403).json({
        error: `Model not available for ${entitlements.plan} tier in public app.`,
        plan: entitlements.plan,
        fallbackModel,
      });
      return;
    }

    const updated = updateSettings({ model });
    updateSystemStatus({ model });
    logActivity("system", "internal", `Model switched to ${model}`);
    res.json({ model: updated.model });
  });

  app.put("/api/control/tools/:name", (req, res) => {
    if (!enforceFeature(res, "custom_tools")) return;
    const enabled = Boolean(req.body?.enabled);
    const tools = toggleTool(req.params.name, enabled);
    logActivity("system", "internal", `Tool ${req.params.name} ${enabled ? "enabled" : "disabled"}`);
    res.json(tools);
  });

  app.put("/api/control/providers/:id/toggle", (req, res) => {
    if (!enforceFeature(res, "provider_control")) return;
    const enabled = Boolean(req.body?.enabled);
    const ok = providerRegistry.toggle(req.params.id, enabled);
    if (!ok) {
      res.status(404).json({ error: "Provider not found." });
      return;
    }
    logActivity("system", "internal", `Provider ${req.params.id} ${enabled ? "enabled" : "disabled"}`);
    res.json({ ok: true });
  });

  app.put("/api/control/skills/:id/toggle", (req, res) => {
    if (!enforceFeature(res, "skill_control")) return;
    const enabled = Boolean(req.body?.enabled);
    const ok = skillsRegistry.toggle(req.params.id, enabled);
    if (!ok) {
      res.status(404).json({ error: "Skill not found." });
      return;
    }
    logActivity("system", "internal", `Skill ${req.params.id} ${enabled ? "enabled" : "disabled"}`);
    res.json({ ok: true });
  });

  app.put("/api/control/agents", (req, res) => {
    if (!hasFeature("automations") && (req.body?.schedulerEnabled || req.body?.automationsEnabled)) {
      res.status(403).json({
        error: `Feature locked: ${getFeatureLockReason("automations")}`,
        entitlements: resolveEntitlements(),
      });
      return;
    }

    const controls = setAgentControls(req.body || {});
    updateSchedulerRuntimeConfig({
      schedulerEnabled: controls.schedulerEnabled,
      automationsEnabled: controls.automationsEnabled,
      osGuardianEnabled: controls.osGuardianEnabled,
      deepCleanupEnabled: controls.deepCleanupEnabled,
    });
    runtimeFlags.researcherEnabled = controls.researcherEnabled && hasFeature("autonomous_loops");
    runtimeFlags.heartbeatEnabled = controls.heartbeatEnabled && hasFeature("autonomous_loops");
    runtimeFlags.agentChatEnabled = controls.agentChatEnabled;
    runtimeFlags.isPaused = controls.isPaused;
    runtimeFlags.subagentsPaused = controls.subagentsPaused;
    logActivity("system", "internal", "Runtime controls updated", controls as unknown as Record<string, unknown>);
    res.json(controls);
  });

  app.get("/api/control/elite-team", (_req, res) => {
    res.json({
      members: getEliteAgentTeam(),
      training: getEliteAgentTrainingSnapshot(),
    });
  });

  app.post("/api/control/elite-team/:id/run", async (req, res) => {
    if (!enforceFeature(res, "elite_team")) return;

    const member = findEliteAgentMemberByRole(req.params.id);
    if (!member) {
      res.status(404).json({ error: "Elite agent member not found." });
      return;
    }

    const message = String(req.body?.message || "").trim();
    if (!message) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const run = addRun({
      kind: "agent",
      title: `Elite Agent: ${member.name}`,
      input: message,
      status: "running",
      metadata: {
        source: "control-elite-team",
        eliteMemberId: member.id,
        eliteMemberName: member.name,
      },
    });
    updateRun(run.id, { startedAt: new Date().toISOString() });

    try {
      const systemInstruction = buildEliteRolePrompt(member.name);
      const response = await runAgent(message, systemInstruction);
      recordEliteAgentRun(member.name);
      recordEliteAgentLearning(member.name, [
        `Direct control-center run completed with prompt length ${message.length}.`,
        `Recent result preview: ${String(response || "").replace(/\s+/g, " ").slice(0, 180)}`,
      ]);
      updateRun(run.id, {
        status: "completed",
        endedAt: new Date().toISOString(),
        outputPreview: preview(response),
      });
      logActivity("system", "internal", `Elite agent ${member.name} executed a guided run.`, {
        eliteMemberId: member.id,
      });
      res.json({ ok: true, member, response });
    } catch (error: any) {
      const errorMessage = error?.message || String(error);
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: errorMessage,
      });
      res.status(500).json({ error: errorMessage });
    }
  });

  // ── API: Activity ──────────────────────────────────────────────
  app.get("/api/activity", (req, res) => {
    const limit = Number(req.query.limit) || 50;
    res.json(getActivities(limit));
  });

  app.delete("/api/activity", (_req, res) => {
    clearActivityLog();
    res.json({ ok: true });
  });

  // ── Emergency Controls ──────────────────────────────────────────
  app.post("/api/system/kill", (req, res) => {
    logActivity("system", "internal", "🛑 Stopping server and disabling auto-restart.");
    try {
      const script = join(PROJECT_ROOT, "scripts/kill-all-zgc.sh");
      execFile(script, [], { detached: true, stdio: "ignore" });
      res.json({ message: "Stopping server..." });
      setTimeout(() => process.exit(0), 1000);
    } catch (err: any) {
      console.error("❌ Kill failed:", err.message);
      res.status(500).json({ error: "Failed to stop server." });
    }
  });

  app.post("/api/system/reboot", (req, res) => {
    logActivity("system", "internal", "♻️ Rebooting server with auto-restart enabled.");
    try {
      const script = join(PROJECT_ROOT, "scripts/start-zgc-auto.sh");
      execFile(script, [], { detached: true, stdio: "ignore" });
      res.json({ message: "Rebooting server..." });
      setTimeout(() => process.exit(0), 1000);
    } catch (err: any) {
      console.error("❌ Reboot failed:", err.message);
      res.status(500).json({ error: "Failed to reboot server." });
    }
  });

  app.post("/api/control/killswitch", (req, res) => {
    console.warn("🚨 KILLSWITCH ACTIVATED!");
    logActivity("system", "internal", "🚨 Emergency Killswitch activated.");
    
    try {
      // Uninstall LaunchAgent to prevent auto-restart
      const scriptsDir = join(__dirname, "../../scripts");
      execSync(`${scriptsDir}/install-launch-agent.sh --uninstall`, { stdio: "inherit" });
      
      res.json({ message: "🚨 Killswitch activated. LaunchAgent uninstalled. Shutting down..." });
      
      // Delay exit slightly to allow response to send
      setTimeout(() => {
        process.exit(0);
      }, 1000);
    } catch (err: any) {
      console.error("❌ Killswitch failed:", err.message);
      res.status(500).json({ error: "Killswitch failed to uninstall LaunchAgent." });
    }
  });

  app.post("/api/agent/controls", (req, res) => {
    const controls = setAgentControls(req.body);
    res.json(controls);
  });

  // ── API: Settings ──────────────────────────────────────────────
  app.get("/api/settings", (_req, res) => {
    const settings = getSettings();
    res.json({
      ...settings,
      apiKeys: redactApiKeys(settings.apiKeys),
      entitlements: resolveEntitlements(),
    });
  });

  app.put("/api/settings", (req, res) => {
    const updated = updateSettings(req.body);
    if (req.body?.model) {
      updateSystemStatus({ model: updated.model });
    }
    res.json({
      ...updated,
      apiKeys: redactApiKeys(updated.apiKeys),
      entitlements: resolveEntitlements(),
    });
  });

  app.get("/api/subscription", (_req, res) => {
    const settings = getSettings();
    res.json({
      subscription: settings.subscription,
      entitlements: resolveEntitlements(),
    });
  });

  app.put("/api/subscription/plan", (req, res) => {
    const plan = String(req.body?.plan || "").toLowerCase();
    if (!["free", "starter", "pro", "business", "godmode"].includes(plan)) {
      res.status(400).json({ error: "Unsupported plan id." });
      return;
    }

    if (plan === "godmode") {
      const key = String(getSettings().apiKeys.licenseKey || "").trim();
      if (!validateGodModeKey(key)) {
        res.status(403).json({
          error: "Godmode requires a valid activation key.",
          entitlements: resolveEntitlements(),
        });
        return;
      }
    }

    const updated = updateSettings({
      subscription: {
        ...getSettings().subscription,
        plan: plan as any,
      },
    });
    res.json({
      ok: true,
      subscription: updated.subscription,
      entitlements: resolveEntitlements(),
    });
  });

  app.post("/api/subscription/activate-godmode", (req, res) => {
    const key = String(req.body?.licenseKey || "").trim().toUpperCase();
    if (!validateGodModeKey(key)) {
      res.status(400).json({
        ok: false,
        error: "Invalid key format. Use ZERO-GOD-XXXX-XXXX (or legacy ZERO-XXXX-XXXX-XXXX).",
      });
      return;
    }

    const current = getSettings();
    const updated = updateSettings({
      apiKeys: {
        ...current.apiKeys,
        licenseKey: key,
      },
      subscription: {
        ...current.subscription,
        plan: "godmode",
      },
    });

    res.json({
      ok: true,
      message: "Godmode activated.",
      subscription: updated.subscription,
      entitlements: resolveEntitlements(),
    });
  });

  // ── API: Soul ──────────────────────────────────────────────────
  app.get("/api/soul", (_req, res) => {
    const soulPath = join(process.cwd(), "soul.md");
    if (existsSync(soulPath)) {
      res.send(readFileSync(soulPath, "utf-8"));
    } else {
      res.send("# Soul Not Found\n\nPlease create a soul.md file.");
    }
  });

  app.put("/api/soul", (req, res) => {
    const soulPath = join(process.cwd(), "soul.md");
    writeFileSync(soulPath, String(req.body.content || ""), "utf-8");
    res.json({ ok: true });
  });

  // ── API: Skills ────────────────────────────────────────────────
  app.get("/api/skills", (_req, res) => {
    res.json(getSkills());
  });

  app.get("/api/skills/:id", (req, res) => {
    res.send(getSkillContent(req.params.id));
  });

  // ── API: System Details ────────────────────────────────────────
  app.get("/api/system/detailed", (_req, res) => {
    res.json({
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      cpus: os.cpus().length,
      cpuModel: os.cpus()[0]?.model || "Unknown",
      totalMem: os.totalmem(),
      freeMem: os.freemem(),
      uptime: os.uptime(),
      loadavg: os.loadavg(),
    });
  });

  // ── API: Theme ─────────────────────────────────────────────────
  app.put("/api/theme", (req, res) => {
    const updated = updateTheme(req.body);
    res.json(updated);
  });

  // ── API: Personality ───────────────────────────────────────────
  app.put("/api/personality", (req, res) => {
    const updated = updatePersonality(req.body);
    res.json(updated);
  });

  // ── API: Memory + Datastores ───────────────────────────────────
  app.get("/api/control/datastores", (_req, res) => {
    const settings = getSettings();
    const localSkills = getSkills();
    const skillRegistry = skillsRegistry.getAll();

    res.json({
      generatedAt: new Date().toISOString(),
      workspace: settings.workspace,
      stores: [
        {
          id: "memory",
          label: "Memory DB",
          path: MEMORY_FILE,
          exists: existsSync(MEMORY_FILE),
        },
        {
          id: "settings",
          label: "Settings DB",
          path: SETTINGS_FILE,
          exists: existsSync(SETTINGS_FILE),
        },
        {
          id: "skills",
          label: "Skills DB",
          path: SKILLS_FILE,
          exists: existsSync(SKILLS_FILE),
        },
      ],
      skills: {
        localCount: localSkills.length,
        registryCount: skillRegistry.length,
      },
    });
  });

  app.get("/api/control/memory", (_req, res) => {
    try {
      const content = loadMemory();
      res.json({ content, path: MEMORY_FILE });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || "Could not load memory DB." });
    }
  });

  app.put("/api/control/memory", (req, res) => {
    const content = String(req.body?.content ?? "").trim();
    if (!content) {
      res.status(400).json({ error: "Memory content cannot be empty." });
      return;
    }
    try {
      writeFileSync(MEMORY_FILE, `${content}\n`, "utf-8");
      res.json({ ok: true, path: MEMORY_FILE });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || "Could not write memory DB." });
    }
  });

  // ── API: Tools ─────────────────────────────────────────────────
  app.put("/api/tools/:name", (req, res) => {
    if (!enforceFeature(res, "custom_tools")) return;
    const tools = toggleTool(req.params.name, req.body.enabled);
    res.json(tools);
  });

  // ── API: Ideas ─────────────────────────────────────────────────
  app.post("/api/ideas", (req, res) => {
    const idea = addIdea(req.body);
    res.json(idea);
  });

  app.put("/api/ideas/:id", (req, res) => {
    updateIdeaStatus(req.params.id, req.body.status);
    res.json({ ok: true });
  });

  app.delete("/api/ideas/:id", (req, res) => {
    deleteIdea(req.params.id);
    res.json({ ok: true });
  });

  // ── API: Automations ──────────────────────────────────────────
  app.post("/api/automations", (req, res) => {
    if (!enforceFeature(res, "automations")) return;
    const rule = addAutomation(req.body);
    res.json(rule);
  });

  app.put("/api/automations/:id", (req, res) => {
    if (!enforceFeature(res, "automations")) return;
    updateAutomation(req.params.id, req.body);
    res.json({ ok: true });
  });

  app.put("/api/automations/:id/toggle", (req, res) => {
    if (!enforceFeature(res, "automations")) return;
    toggleAutomation(req.params.id, req.body.enabled);
    res.json({ ok: true });
  });

  app.delete("/api/automations/:id", (req, res) => {
    if (!enforceFeature(res, "automations")) return;
    deleteAutomation(req.params.id);
    res.json({ ok: true });
  });

  // ── API: Mac Optimizer ──────────────────────────────────────────
  app.get("/api/system/stats", (req, res) => {
    res.json(getSystemStats());
  });

  app.get("/api/system/processes", async (req, res) => {
    res.json(await getRunningProcesses());
  });

  app.post("/api/system/kill", async (req, res) => {
    if (!enforceFeature(res, "command_execution")) return;
    const success = await killProcess(req.body.pid);
    if (success) {
      updateSystemStatus({ personaStatus: `👠 Stepped on a rogue process. It's gone, sweetie. 💅`, personaMood: "slaying" });
    }
    res.json({ success });
  });

  app.get("/api/system/junk", async (req, res) => {
    updateSystemStatus({ personaStatus: `🔥 Torching your junk files... your Mac is looking snatched. 💅`, personaMood: "slaying" });
    res.json(await scanForJunk());
  });

  app.get("/api/system/duplicates", async (req, res) => {
    updateSystemStatus({ personaStatus: `💎 Sorting through your files. Only the best stays. 💅`, personaMood: "boss" });
    res.json(await findDuplicatesAndOffload(os.homedir()));
  });

  // ── API: AI-Assisted Pro Utilities ────────────────────────────────
  app.post("/api/system/analyze-process", async (req, res) => {
    const explanation = await analyzeProcess(req.body.command);
    res.json({ explanation });
  });

  app.post("/api/mac/analyze", async (req, res) => {
    try {
      const insight = await analyzeProcess(req.body.name);
      res.json({ insight });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/system/run-macro", async (req, res) => {
    if (!enforceFeature(res, "command_execution")) return;
    const result = await generateAndRunMacro(req.body.prompt);
    res.json(result);
  });

  // ── 8. Storage & OS Integrations ───────────────────────────────
  app.post("/api/storage/mount", async (req, res) => {
    if (!enforceFeature(res, "command_execution")) return;

    const remoteName = String(req.body?.remoteName || "");
    if (!remoteName) {
      res.status(400).json({ error: "Missing 'remoteName' (e.g. 'dropbox:')" });
      return;
    }
    if (!/^[A-Za-z0-9_-]+:[A-Za-z0-9_\-./]*$/.test(remoteName)) {
      res.status(400).json({ error: "Invalid 'remoteName'. Expected a shell-safe rclone remote such as 'dropbox:'." });
      return;
    }

    try {
      // Create mount point if it doesn't exist
      const mountPoint = "/Volumes/GravityCloud";
      if (!existsSync(mountPoint)) {
        try {
          execSync(`sudo mkdir -p ${mountPoint}`);
          execSync(`sudo chown \${USER} ${mountPoint}`);
        } catch (e) {
          console.warn("Could not create /Volumes/GravityCloud locally, trying ~/GravityCloud instead.");
        }
      }

      // We run the mount command in the background (daemon mode)
      const actualMount = existsSync(mountPoint) ? mountPoint : path.join(os.homedir(), "GravityCloud");
      
      await execFileAsync("rclone", [
        "mount",
        remoteName,
        actualMount,
        "--vfs-cache-mode",
        "writes",
        "--daemon",
      ]);
      
      res.json({ success: true, mountPoint: actualMount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  // ── 10. Multi-Terminal Commander API ───────────────────────────
  app.get("/api/terminals", (_req, res) => {
    res.json(terminalManager.listSessions());
  });

  app.get("/api/terminals/:name/output", (req, res) => {
    const output = terminalManager.getOutput(req.params.name);
    res.json({ output });
  });

  app.post("/api/terminals/:name/input", (req, res) => {
    const { input } = req.body;
    if (typeof input !== "string") {
      res.status(400).json({ error: "Input must be a string." });
      return;
    }
    const result = terminalManager.sendInput(req.params.name, input);
    res.json({ result });
  });

  app.post("/api/terminals/spawn", (req, res) => {
    const { name, command, cwd } = req.body;
    if (!name) {
      res.status(400).json({ error: "Terminal name is required." });
      return;
    }
    updateSystemStatus({ personaStatus: `🖥️ Setting up terminal "${name}"... taking over the grid. 💅` });
    const result = terminalManager.spawn(name, command, cwd);
    res.json({ result });
  });

  app.delete("/api/terminals/:name", (req, res) => {
    const result = terminalManager.terminate(req.params.name);
    res.json({ result });
  });

  // ── 9. Skills Registry API ───────────────────────────────────────
  app.get("/api/skills/registry", (_req, res) => {
    res.json(skillsRegistry.getAll());
  });

  app.put("/api/skills/:id/toggle", (req, res) => {
    if (!enforceFeature(res, "skill_control")) return;
    const { enabled } = req.body;
    const success = skillsRegistry.toggle(req.params.id, enabled);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Skill not found" });
    }
  });

  app.post("/api/skills/custom", (req, res) => {
    if (!enforceFeature(res, "skill_control")) return;
    const { name, description, tags, instructions, compatibleModels } = req.body;
    if (!name || !instructions) {
      res.status(400).json({ error: "Name and instructions are required" });
      return;
    }
    const id = skillsRegistry.addCustom({
      name,
      description: description || "",
      tags: tags || [],
      enabled: true,
      compatibleModels: compatibleModels || [],
      instructions,
    });
    res.json({ success: true, id });
  });


  app.delete("/api/skills/:id", (req, res) => {
    if (!enforceFeature(res, "skill_control")) return;
    const success = skillsRegistry.removeCustom(req.params.id);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Custom skill not found" });
    }
  });

  // ── 10. Gateway API (ZeroClaw-inspired) ─────────────────────────
  app.get("/health", (_req, res) => {
    const uptime = process.uptime();
    const memUsage = process.memoryUsage();
    res.json({
      status: "healthy",
      uptime: Math.floor(uptime),
      uptimeHuman: `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`,
      memory: {
        rss: `${(memUsage.rss / 1024 / 1024).toFixed(1)}MB`,
        heap: `${(memUsage.heapUsed / 1024 / 1024).toFixed(1)}MB`,
      },
      version: "1.0.0",
      agent: "gravity-claw",
    });
  });

  app.post("/webhook", async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = process.env.WEBHOOK_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      res.status(503).json({ error: "Webhook disabled: set WEBHOOK_TOKEN to enable it." });
      return;
    }
    if (authHeader !== `Bearer ${token}`) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { message } = req.body;
    if (!message) {
      res.status(400).json({ error: "Missing 'message' field" });
      return;
    }

    if (!runtimeFlags.agentChatEnabled) {
      res.status(503).json({ error: "Agent chat is currently disabled by runtime controls." });
      return;
    }

    const run = addRun({
      kind: "agent",
      title: "Webhook request",
      input: String(message),
      status: "running",
      metadata: { source: "webhook" },
    });
    updateRun(run.id, { startedAt: new Date().toISOString() });

    try {
      const result = await runAgent(message);
      updateRun(run.id, {
        status: "completed",
        endedAt: new Date().toISOString(),
        outputPreview: preview(result),
      });
      res.json({ response: result });
    } catch (err: any) {
      const errorMessage = err?.message || String(err);
      const capacityIssue = /429|rate[_\s-]?limit|tokens per|service unavailable|timeout|tool_use_failed/i.test(errorMessage);
      if (capacityIssue) {
        const fallback =
          "I’m at model capacity right now due provider limits. I saved your request and can continue once limits refresh.";
        updateRun(run.id, {
          status: "completed",
          endedAt: new Date().toISOString(),
          outputPreview: preview(fallback),
          error: errorMessage,
        });
        res.json({ response: fallback, degraded: true, error: errorMessage });
        return;
      }
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: errorMessage,
      });
      res.status(500).json({ error: errorMessage });
    }
  });

  app.post("/api/agent", async (req, res) => {
    const { message, history: historyInput } = req.body;
    if (!message) {
      res.status(400).json({ error: "Missing 'message' field" });
      return;
    }

    if (!runtimeFlags.agentChatEnabled) {
      res.status(503).json({ error: "Agent chat is currently disabled by runtime controls." });
      return;
    }

    const run = addRun({
      kind: "agent",
      title: "Dashboard chat",
      input: String(message),
      status: "running",
      metadata: {
        source: "dashboard",
        historyItems: Array.isArray(historyInput) ? historyInput.length : 0,
      },
    });
    updateRun(run.id, { startedAt: new Date().toISOString() });

    try {
      const result = await runAgent(message);
      updateRun(run.id, {
        status: "completed",
        endedAt: new Date().toISOString(),
        outputPreview: preview(result),
      });
      res.json({ response: result });
    } catch (err: any) {
      const errorMessage = err?.message || String(err);
      const capacityIssue = /429|rate[_\s-]?limit|tokens per|service unavailable|timeout|tool_use_failed/i.test(errorMessage);
      if (capacityIssue) {
        const fallback =
          "I’m at model capacity right now due provider limits. I saved your request and can continue once limits refresh.";
        updateRun(run.id, {
          status: "completed",
          endedAt: new Date().toISOString(),
          outputPreview: preview(fallback),
          error: errorMessage,
        });
        res.json({ response: fallback, degraded: true, error: errorMessage });
        return;
      }
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: errorMessage,
      });
      res.status(500).json({ error: errorMessage });
    }
  });

  // ── 11. Provider Management API ─────────────────────────────────
  app.get("/api/providers", (_req, res) => {
    res.json(getProviderRows());
  });

  app.put("/api/providers/:id/toggle", (req, res) => {
    if (!enforceFeature(res, "provider_control")) return;
    const { enabled } = req.body;
    const success = providerRegistry.toggle(req.params.id, enabled);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Provider not found" });
    }
  });

  app.put("/api/providers/:id", (req, res) => {
    if (!enforceFeature(res, "provider_control")) return;
    const success = providerRegistry.updateProvider(req.params.id, req.body);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Provider not found" });
    }
  });

  // ── 12. Security Config API ─────────────────────────────────────
  app.get("/api/security", (_req, res) => {
    try {
      const { security } = require("../security.js");
      res.json(security.getConfig());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/security", (req, res) => {
    try {
      const { security } = require("../security.js");
      security.updateConfig(req.body);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 13. Identity API ────────────────────────────────────────────
  app.get("/api/identity", (_req, res) => {
    try {
      const { loadIdentity } = require("../identity.js");
      res.json(loadIdentity());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/identity", (req, res) => {
    try {
      const fs = require("fs");
      const path = require("path");
      const identityFile = path.join(process.cwd(), "data", "identity.json");
      fs.writeFileSync(identityFile, JSON.stringify(req.body, null, 2), "utf-8");
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 14. Voice Call API (Zero-API STT) ───────────────────────────
  app.post("/api/call/speak-text", async (req: any, res) => {
    try {
      const text = req.body.text;
      if (!text || typeof text !== "string") {
        res.status(400).json({ error: "No text provided" });
        return;
      }

      const { synthesizeSpeech } = await import("../speech.js");
      const { runAgent } = await import("../agent.js");
      const { logActivity } = await import("./activity-log.js");
      const { logConversation } = await import("../memory.js");

      // 1. Log inbound text (already transcribed by browser)
      logActivity("voice", "inbound", `[Call] ${text}`, { type: "voice-transcript" });

      // 2. LLM Logic (with graceful fallback for rate limits/provider outages)
      let agentResponse = "";
      try {
        agentResponse = await runAgent(text);
      } catch (agentErr: any) {
        const agentMsg = String(agentErr?.message || agentErr || "");
        const capacityIssue = /429|rate[_\s-]?limit|tokens per|service unavailable|timeout/i.test(agentMsg);
        agentResponse = capacityIssue
          ? "I heard you. I'm at model capacity right now, so I saved your request and can keep supporting you through dashboard text, Telegram, email, or meetings while I recover."
          : "I heard you. I hit a temporary issue generating a full voice reply, but your message was received and logged.";
        logActivity("error", "internal", `Voice call agent fallback: ${preview(agentMsg, 240)}`);
      }
      logActivity("voice", "outbound", agentResponse, { type: "text+voice" });
      logConversation(`[Call] ${text}`, agentResponse);

      // Clean the text from Markdown tags because they sound bad when spoken
      const spokenText = agentResponse.replace(/\[[A-Z]+:[^\]]+\]/g, "").replace(/\*\*/g, "").replace(/\*/g, "");

      // 3. TTS (ElevenLabs / Edge)
      let voiceBuffer: Buffer;
      try {
        voiceBuffer = await synthesizeSpeech(spokenText);
      } catch (ttsErr: any) {
        const ttsMsg = String(ttsErr?.message || ttsErr || "");
        logActivity("error", "internal", `Voice call TTS fallback: ${preview(ttsMsg, 240)}`);
        const safeText = Buffer.from(agentResponse, "utf8").toString("base64");
        res.setHeader("X-Agent-Text", safeText);
        res.setHeader("Content-Type", "audio/aiff");
        res.send(Buffer.alloc(0));
        return;
      }

      // 4. Return as encoded headers + raw audio buffer
      res.setHeader("X-Agent-Text", Buffer.from(agentResponse, "utf8").toString("base64"));
      res.setHeader("Content-Type", "audio/aiff");
      res.send(voiceBuffer);

    } catch (err: any) {
      console.error("[Call API] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // ── Setup Cron Jobs ─────────────────────────────────────
  
  // Start Autonomous Researcher Cron Job (Runs every 12 hours)
  console.log(`  🔍 Researcher:    Booting up 12-hour autonomous intelligence scrape...`);
  import("../cron/autonomous-researcher.js").then((module) => {
    const runAndCheck = async () => {
      if (!runtimeFlags.researcherEnabled || autonomyInBackoff() || researcherJobInFlight) return;
      researcherJobInFlight = true;
      try {
        const foundNew = await module.runIntelligenceScrape();
        if (foundNew) {
          const { runSelfImprovementCycle } = await import("../agent.js");
          // The agent will read the CSV and autonomously build/code new features.
          await runSelfImprovementCycle();
        }
      } catch (err: any) {
        registerAutonomyError(err, "researcher");
        console.error("Scheduled scrape failed:", err);
      } finally {
        researcherJobInFlight = false;
      }
    };

    // Optional startup sweep for explicit high-autonomy runs.
    if (process.env.GRAVITYCLAW_RUN_RESEARCHER_ON_STARTUP === "1") {
      setTimeout(() => {
        runAndCheck().catch((err) => console.error("Startup researcher run failed:", err));
      }, 20_000);
    }
    
    // Then schedule every 12 hours
    setInterval(runAndCheck, 12 * 60 * 60 * 1000);
  }).catch(err => {
    console.error("Failed to load autonomous researcher cron:", err);
  });

  // ── OpenClaw Proactive Heartbeat (Phase 1 Fusion) ─────────────
  console.log(`  ⏱️  ZeroClaw Heartbeat: Active (5m intervals). Agent is now proactive.`);
  const runHeartbeat = async () => {
    if (!runtimeFlags.heartbeatEnabled || autonomyInBackoff() || heartbeatJobInFlight) return;
    const now = Date.now();
    if (now - lastHeartbeatRunAt < HEARTBEAT_MIN_INTERVAL_MS) return;

    heartbeatJobInFlight = true;
    try {
      const { getSystemStats } = await import("../mac-optimizer.js");
      const stats = getSystemStats();
      
      // Example proactive intelligence: If 1-minute load average is critically high, act without user prompt
      if (stats.loadavg[0] > 6.0) {
         console.log("\n⚠️ [Proactive Heartbeat] High CPU detected. Spawning Agent Zero to intervene...");
         const { runAgent } = await import("../agent.js");
         // Agent will run in background, find the heavy process, and decide whether to kill it
         await runAgent("Proactive Alert: The host machine CPU is currently above 85%. Run the process list, find the anomaly, and terminate it if it is non-essential or frozen. Then notify the user via Telegram.");
         lastHeartbeatRunAt = Date.now();
      }
    } catch (err: any) {
      registerAutonomyError(err, "heartbeat");
      console.error("Heartbeat pulse failed:", err);
    } finally {
      heartbeatJobInFlight = false;
    }
  };
  // Pulse every 5 minutes
  setInterval(runHeartbeat, 5 * 60 * 1000);

  return app;
}
