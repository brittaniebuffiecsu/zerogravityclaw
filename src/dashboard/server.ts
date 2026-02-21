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
import {
  getActivities,
  getTodayStats,
  clearActivityLog,
  loadActivityLog,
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
import { bot } from "../bot.js";
import { runAgent } from "../agent.js";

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

/** Create and configure the Express app */
export function createDashboardServer(port = 3333) {
  // Load persisted data
  loadActivityLog();
  loadSettings();

  const app = express();
  app.use(express.json());
  app.use(express.static(PUBLIC_DIR));

  // ── API: Status ────────────────────────────────────────────────
  app.get("/api/status", (_req, res) => {
    res.json({
      ...systemStatus,
      uptime: Date.now() - bootTime,
      todayStats: getTodayStats(),
    });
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
    try {
      const { skillsRegistry } = require("../skills.js");
      const all = skillsRegistry.getAll();
      res.json(all);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/skills/:id/toggle", (req, res) => {
    try {
      const { skillsRegistry } = require("../skills.js");
      const { enabled } = req.body;
      const success = skillsRegistry.toggle(req.params.id, enabled);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Skill not found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/skills/custom", (req, res) => {
    try {
      const { skillsRegistry } = require("../skills.js");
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
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/skills/:id", (req, res) => {
    try {
      const { skillsRegistry } = require("../skills.js");
      const success = skillsRegistry.removeCustom(req.params.id);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Custom skill not found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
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

    try {
      const result = await runAgent(message);
      res.json({ response: result });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/agent", async (req, res) => {
    const { message, history: historyInput } = req.body;
    if (!message) {
      res.status(400).json({ error: "Missing 'message' field" });
      return;
    }

    try {
      const result = await runAgent(message);
      res.json({ response: result });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── 11. Provider Management API ─────────────────────────────────
  app.get("/api/providers", (_req, res) => {
    try {
      const { providerRegistry } = require("../providers.js");
      const all = providerRegistry.getAll();
      // Mask API keys
      const safe = all.map((p: any) => ({
        ...p,
        hasApiKey: p.isLocal || !!process.env[p.apiKeyEnvVar],
      }));
      res.json(safe);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/providers/:id/toggle", (req, res) => {
    try {
      const { providerRegistry } = require("../providers.js");
      const { enabled } = req.body;
      const success = providerRegistry.toggle(req.params.id, enabled);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Provider not found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put("/api/providers/:id", (req, res) => {
    try {
      const { providerRegistry } = require("../providers.js");
      const success = providerRegistry.updateProvider(req.params.id, req.body);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Provider not found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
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

  // ── Setup HTTP Server ───────────────────────────────────────────────
  const server = createServer(app);
  server.listen(port, "0.0.0.0", () => {
    console.log(`  🎨 Dashboard:     http://localhost:${port}`);
  });

  return app;
}
