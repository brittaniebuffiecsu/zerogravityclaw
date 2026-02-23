// ── Dashboard Server ─────────────────────────────────────────────
// Express server serving the dashboard UI and REST API.

import { createServer } from "http";
import express from "express";
import path, { join, dirname } from "path";
import { readFileSync, writeFileSync, existsSync } from "fs";
import os from "os";
import { fileURLToPath } from "url";
import { execSync } from "child_process";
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
  updateRun,
  updateTask,
} from "./control-center.js";
import { providerRegistry } from "../providers.js";
import { skillsRegistry } from "../skills.js";
import { toolDefinitions } from "../tools/index.js";
import { bot } from "../bot.js";
import { runAgent } from "../agent.js";
import { apiRouter } from "../api/routes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, "../dashboard/public");

// Track boot time for uptime
const bootTime = Date.now();

interface SystemStatus {
  botOnline: boolean;
  botUsername: string;
  uptime: number;
  model: string;
  errors: number;
}

let systemStatus: SystemStatus = {
  botOnline: false,
  botUsername: "",
  uptime: 0,
  model: "",
  errors: 0,
};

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

  const controlState = getControlCenterState();
  updateSchedulerRuntimeConfig({
    schedulerEnabled: controlState.agentControls.schedulerEnabled,
    automationsEnabled: controlState.agentControls.automationsEnabled,
    osGuardianEnabled: controlState.agentControls.osGuardianEnabled,
    deepCleanupEnabled: controlState.agentControls.deepCleanupEnabled,
  });

  const runtimeFlags = {
    researcherEnabled: controlState.agentControls.researcherEnabled,
    heartbeatEnabled: controlState.agentControls.heartbeatEnabled,
    agentChatEnabled: controlState.agentControls.agentChatEnabled,
  };

  app.use(express.static(PUBLIC_DIR));

  // Mount the secure API routes for external apps (Mac App / iOS App)
  app.use("/api/v1", apiRouter);

  const preview = (value: unknown, max = 1200): string => {
    const text = typeof value === "string" ? value : String(value ?? "");
    return text.length > max ? `${text.slice(0, max)}…` : text;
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
      },
      controls: {
        ...persisted.agentControls,
        ...scheduler,
        researcherEnabled: runtimeFlags.researcherEnabled,
        heartbeatEnabled: runtimeFlags.heartbeatEnabled,
        agentChatEnabled: runtimeFlags.agentChatEnabled,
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

  app.post("/api/control/tasks/:id/run", async (req, res) => {
    const task = getTaskById(req.params.id);
    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }

    updateTask(task.id, { status: "in_progress" });
    const taskPrompt = `Task title: ${task.title}\nTask details: ${task.details || "(none)"}\n\nExecute this task now and return a concise completion summary plus next steps.`;
    const run = addRun({
      kind: "agent",
      title: `Task Run: ${task.title}`,
      input: taskPrompt,
      status: "running",
      metadata: { taskId: task.id, source: "control-center" },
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
      logActivity("system", "internal", `Task completed via control center: ${task.title}`, {
        taskId: task.id,
      });
      res.json({ ok: true, response: result });
    } catch (err: any) {
      const message = err?.message || String(err);
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: message,
      });
      updateTask(task.id, { status: "blocked" });
      logActivity("error", "internal", `Task failed via control center: ${task.title} — ${message}`, {
        taskId: task.id,
      });
      res.status(500).json({ error: message });
    }
  });

  app.get("/api/control/runs", (req, res) => {
    const limit = Number(req.query.limit) || 80;
    res.json(getRuns(limit));
  });

  app.get("/api/control/models", (_req, res) => {
    const providers = getProviderRows();
    const currentModel = getSettings().model;
    const modelRows = providers.flatMap((provider) =>
      provider.models.map((model) => ({
        providerId: provider.id,
        providerName: provider.name,
        model,
        providerEnabled: provider.enabled,
        isLocal: provider.isLocal,
        selected: model === currentModel,
      })),
    );
    res.json(modelRows);
  });

  app.put("/api/control/model", (req, res) => {
    const model = String(req.body?.model || "").trim();
    if (!model) {
      res.status(400).json({ error: "Model is required." });
      return;
    }
    const updated = updateSettings({ model });
    updateSystemStatus({ model });
    logActivity("system", "internal", `Model switched to ${model}`);
    res.json({ model: updated.model });
  });

  app.put("/api/control/tools/:name", (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    const tools = toggleTool(req.params.name, enabled);
    logActivity("system", "internal", `Tool ${req.params.name} ${enabled ? "enabled" : "disabled"}`);
    res.json(tools);
  });

  app.put("/api/control/providers/:id/toggle", (req, res) => {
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
    const controls = setAgentControls(req.body || {});
    updateSchedulerRuntimeConfig({
      schedulerEnabled: controls.schedulerEnabled,
      automationsEnabled: controls.automationsEnabled,
      osGuardianEnabled: controls.osGuardianEnabled,
      deepCleanupEnabled: controls.deepCleanupEnabled,
    });
    runtimeFlags.researcherEnabled = controls.researcherEnabled;
    runtimeFlags.heartbeatEnabled = controls.heartbeatEnabled;
    runtimeFlags.agentChatEnabled = controls.agentChatEnabled;
    logActivity("system", "internal", "Runtime controls updated", controls as unknown as Record<string, unknown>);
    res.json(controls);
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

  // ── API: Settings ──────────────────────────────────────────────
  app.get("/api/settings", (_req, res) => {
    res.json(getSettings());
  });

  app.put("/api/settings", (req, res) => {
    const updated = updateSettings(req.body);
    if (req.body?.model) {
      updateSystemStatus({ model: updated.model });
    }
    res.json(updated);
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

  // ── API: Tools ─────────────────────────────────────────────────
  app.put("/api/tools/:name", (req, res) => {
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
    const rule = addAutomation(req.body);
    res.json(rule);
  });

  app.put("/api/automations/:id", (req, res) => {
    updateAutomation(req.params.id, req.body);
    res.json({ ok: true });
  });

  app.put("/api/automations/:id/toggle", (req, res) => {
    toggleAutomation(req.params.id, req.body.enabled);
    res.json({ ok: true });
  });

  app.delete("/api/automations/:id", (req, res) => {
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
    const success = await killProcess(req.body.pid);
    res.json({ success });
  });

  app.get("/api/system/junk", async (req, res) => {
    res.json(await scanForJunk());
  });

  app.get("/api/system/duplicates", async (req, res) => {
    // Defaulting target directory to user's home dir for simulation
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
    const result = await generateAndRunMacro(req.body.prompt);
    res.json(result);
  });

  // ── 8. Storage & OS Integrations ───────────────────────────────
  app.post("/api/storage/mount", async (req, res) => {
    const { remoteName } = req.body;
    if (!remoteName) {
      res.status(400).json({ error: "Missing 'remoteName' (e.g. 'dropbox:')" });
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
      
      const cmd = `rclone mount ${remoteName} ${actualMount} --vfs-cache-mode writes --daemon`;
      execSync(cmd, { encoding: "utf-8" });
      
      res.json({ success: true, mountPoint: actualMount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  // ── 9. Skills Registry API ───────────────────────────────────────
  app.get("/api/skills/registry", (_req, res) => {
    res.json(skillsRegistry.getAll());
  });

  app.put("/api/skills/:id/toggle", (req, res) => {
    const { enabled } = req.body;
    const success = skillsRegistry.toggle(req.params.id, enabled);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Skill not found" });
    }
  });

  app.post("/api/skills/custom", (req, res) => {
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
    if (token && authHeader !== `Bearer ${token}`) {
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
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: err.message,
      });
      res.status(500).json({ error: err.message });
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
      updateRun(run.id, {
        status: "failed",
        endedAt: new Date().toISOString(),
        error: err.message,
      });
      res.status(500).json({ error: err.message });
    }
  });

  // ── 11. Provider Management API ─────────────────────────────────
  app.get("/api/providers", (_req, res) => {
    res.json(getProviderRows());
  });

  app.put("/api/providers/:id/toggle", (req, res) => {
    const { enabled } = req.body;
    const success = providerRegistry.toggle(req.params.id, enabled);
    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Provider not found" });
    }
  });

  app.put("/api/providers/:id", (req, res) => {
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

      // 2. LLM Logic
      const agentResponse = await runAgent(text);
      logActivity("voice", "outbound", agentResponse, { type: "text+voice" });
      logConversation(`[Call] ${text}`, agentResponse);

      // Clean the text from Markdown tags because they sound bad when spoken
      const spokenText = agentResponse.replace(/\[[A-Z]+:[^\]]+\]/g, "").replace(/\*\*/g, "").replace(/\*/g, "");

      // 3. TTS (ElevenLabs / Edge)
      const voiceBuffer = await synthesizeSpeech(spokenText);

      // 4. Return as encoded headers + raw audio buffer
      res.setHeader("X-Agent-Text", btoa(unescape(encodeURIComponent(agentResponse))));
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
      if (!runtimeFlags.researcherEnabled) return;
      try {
        const foundNew = await module.runIntelligenceScrape();
        if (foundNew) {
          const { runSelfImprovementCycle } = await import("../agent.js");
          // The agent will read the CSV and autonomously build/code new features
          runSelfImprovementCycle();
        }
      } catch (err: any) {
        console.error("Scheduled scrape failed:", err);
      }
    };

    // Run once on startup explicitly (non-blocking)
    runAndCheck();
    
    // Then schedule every 12 hours
    setInterval(runAndCheck, 12 * 60 * 60 * 1000);
  }).catch(err => {
    console.error("Failed to load autonomous researcher cron:", err);
  });

  // ── OpenClaw Proactive Heartbeat (Phase 1 Fusion) ─────────────
  console.log(`  ⏱️  ZeroClaw Heartbeat: Active (5m intervals). Agent is now proactive.`);
  const runHeartbeat = async () => {
    if (!runtimeFlags.heartbeatEnabled) return;
    try {
      const { getSystemStats } = await import("../mac-optimizer.js");
      const stats = getSystemStats();
      
      // Example proactive intelligence: If 1-minute load average is critically high, act without user prompt
      if (stats.loadavg[0] > 4.0) {
         console.log("\n⚠️ [Proactive Heartbeat] High CPU detected. Spawning Agent Zero to intervene...");
         const { runAgent } = await import("../agent.js");
         // Agent will run in background, find the heavy process, and decide whether to kill it
         await runAgent("Proactive Alert: The host machine CPU is currently above 85%. Run the process list, find the anomaly, and terminate it if it is non-essential or frozen. Then notify the user via Telegram.");
      }
    } catch (err: any) {
      console.error("Heartbeat pulse failed:", err);
    }
  };
  // Pulse every 5 minutes
  setInterval(runHeartbeat, 5 * 60 * 1000);

  return app;
}
