// ── Proactive Scheduler ──────────────────────────────────────────
// Runs scheduled tasks via node-cron and pushes results to Telegram.

import cron from "node-cron";
import { Bot } from "grammy";
import { runSoloAgent } from "./agent.js";
import { logActivity } from "./dashboard/activity-log.js";
import { getSettings, updateSettings, type AutomationRule } from "./dashboard/settings.js";
import { addRun, updateRun } from "./dashboard/control-center.js";
import { runAutonomousGuardian, scanAndOffloadPhotos, generateHealthReport, notifyUser, runFullOptimization } from "./mac-optimizer.js";
import { proactiveDaemonTick } from "./tools/core-scheduler.js";
import { runUserIntelligenceUpdate } from "./tools/user-intelligence.js";
import { reportRuntimeStatus } from "./dashboard/server.js";
import { CORE_IDLE_SUBAGENT_NAMES } from "./elite-agent-team.js";
import { runEliteGuardAudit } from "./codebase-guardian.js";
import { proposalRegistry } from "./proposals.js";
import { sendProposalNotification, sendAdminNotification } from "./bot.js";
import { getRouterPressure } from "./llm/router.js";

import { TaskManager } from "./dashboard-server/core/TaskManager.js";

let botInstance: Bot | null = null;
let ownerId: number | null = null;
let taskManagerInstance: TaskManager | null = null;
const activeJobs: Map<string, cron.ScheduledTask> = new Map();
let lastPressureGuardNoticeAt = 0;

export interface SchedulerRuntimeConfig {
  schedulerEnabled: boolean;
  automationsEnabled: boolean;
  osGuardianEnabled: boolean;
  deepCleanupEnabled: boolean;
}

const runtimeConfig: SchedulerRuntimeConfig = {
  schedulerEnabled: true,
  automationsEnabled: true,
  osGuardianEnabled: true,
  deepCleanupEnabled: true,
};
const IDLE_AUTONOMY_SYSTEM_PROMPT = [
  "You are Tiffanie (ZGC) running an autonomous idle-cycle check because no tasks are currently listed.",
  "Stay proactive and helpful, and keep recommendations concrete.",
  `If delegation is required, restrict idle-cycle delegation to these four core subagents only: ${CORE_IDLE_SUBAGENT_NAMES.join(", ")}.`,
].join(" ");

function shouldPauseLlmAutonomy(scope: string): boolean {
  const pressure = getRouterPressure();
  if (!pressure.rateLimitEmergency) return false;

  const now = Date.now();
  if (now - lastPressureGuardNoticeAt > 60_000) {
    lastPressureGuardNoticeAt = now;
    const waitSeconds = Math.max(15, Math.ceil(pressure.suggestedPauseMs / 1000));
    reportRuntimeStatus({
      state: "resource_risk",
      severity: "warn",
      source: "scheduler",
      message: `Paused ${scope} while model providers recover from rate limits.`,
      details: {
        waitSeconds,
        cooldownModels: pressure.cooldownModels,
      },
    });
    logActivity("system", "internal", `Scheduler paused ${scope} due model rate limits.`, {
      waitSeconds,
      cooldownModels: pressure.cooldownModels,
    });
  }

  return true;
}

function refreshAutomationJobs(): void {
  for (const job of activeJobs.values()) {
    job.stop();
  }
  activeJobs.clear();

  if (!runtimeConfig.schedulerEnabled || !runtimeConfig.automationsEnabled) {
    return;
  }

  const settings = getSettings();
  for (const rule of settings.automations) {
    if (rule.enabled) {
      startJob(rule);
    }
  }
}

export function getSchedulerRuntimeConfig(): SchedulerRuntimeConfig {
  return { ...runtimeConfig };
}

export function updateSchedulerRuntimeConfig(partial: Partial<SchedulerRuntimeConfig>): SchedulerRuntimeConfig {
  const prev = { ...runtimeConfig };
  Object.assign(runtimeConfig, partial);

  if (
    prev.schedulerEnabled !== runtimeConfig.schedulerEnabled ||
    prev.automationsEnabled !== runtimeConfig.automationsEnabled
  ) {
    refreshAutomationJobs();
  }

  return getSchedulerRuntimeConfig();
}

/**
 * Initialize the scheduler with the bot instance, owner ID, and task manager.
 */
export function initScheduler(bot: Bot, userId: number, taskManager?: TaskManager): void {
  botInstance = bot;
  ownerId = userId;
  taskManagerInstance = taskManager || null;
  
  reportRuntimeStatus({
    state: "running",
    message: "Scheduler initialized and background daemons started."
  });

  // Load and start any existing automations
  refreshAutomationJobs();

  // Start the background OS Guardian (every 30 minutes, Sentinel covers high-freq)
  cron.schedule("*/30 * * * *", async () => {
    if (!runtimeConfig.schedulerEnabled || !runtimeConfig.osGuardianEnabled) return;
    try {
      console.log("⏰ [Scheduler] Proposing OS Guardian performance check...");
      proposalRegistry.propose({
        type: "maintenance",
        category: "system",
        description: "Execute OS Guardian performance optimization.",
        impact: "Analyzes system load and rogue processes, optimizes performance.",
        action: {
          type: "callback",
          target: "runAutonomousGuardian"
        }
      });
    } catch (err: any) {
      console.error("  ❌ OS Guardian proposal failed:", err.message);
    }
  });

  // Start the Deep Disk Cleanup Guardian (every day at midnight)
  cron.schedule("0 0 * * *", async () => {
    if (!runtimeConfig.schedulerEnabled || !runtimeConfig.deepCleanupEnabled) return;
    try {
      await scanAndOffloadPhotos();
    } catch (err: any) {
      console.error("  ❌ Deep Cleanup failed:", err.message);
    }
  });

  // Start the Full Mac Optimization Sweep (Weekly Proactive Maintenance)
  cron.schedule("0 3 * * 0", async () => {
    if (!runtimeConfig.schedulerEnabled) return;
    try {
      console.log("⏰ Sunday 3 AM: Proposing Weekly Mac Optimization Sweep...");
      proposalRegistry.propose({
        type: "maintenance",
        category: "system",
        description: "Execute Sunday Full Mac Optimization Sweep.",
        impact: "Deep cleanup of system junk, memory purge, and photo/screenshot offloading.",
        action: {
          type: "callback",
          target: "runFullOptimization"
        }
      });
    } catch (err: any) {
      console.error("  ❌ Weekly Optimization proposal failed:", err.message);
    }
  });

  // Start the Core Scheduler Proactive Daemon (every hour)
  cron.schedule("0 * * * *", async () => {
    if (!runtimeConfig.schedulerEnabled) return;
    if (shouldPauseLlmAutonomy("proactive-daemon")) return;
    try {
      await proactiveDaemonTick(botInstance!, ownerId!);
    } catch (err: any) {
      console.error("  ❌ Proactive Daemon failed:", err.message);
    }
  });

  // Start the Daily Health Report (every day at 9 AM)
  cron.schedule("0 9 * * *", async () => {
    if (!runtimeConfig.schedulerEnabled) return;
    try {
      const report = generateHealthReport();
      await notifyUser(botInstance!, ownerId!, report, "report");
    } catch (err: any) {
      console.error("  ❌ Health Report failed:", err.message);
    }
  });

  // Start the User Intelligence Learning Scan (every day at 3 AM)
  cron.schedule("0 3 * * *", async () => {
    if (!runtimeConfig.schedulerEnabled) return;
    if (shouldPauseLlmAutonomy("user-intelligence-scan")) return;
    try {
      await runUserIntelligenceUpdate();
    } catch (err: any) {
      console.error("  ❌ User Intelligence scan failed:", err.message);
    }
  });

  // Start the Elite Guard Daily Audit (4 AM, 12 PM, 8 PM)
  cron.schedule("0 4,12,20 * * *", async () => {
    if (!runtimeConfig.schedulerEnabled) return;
    if (shouldPauseLlmAutonomy("elite-guard-audit")) return;
    try {
      await runEliteGuardAudit();
    } catch (err: any) {
      console.error("  ❌ Elite Guard Audit failed:", err.message);
    }
  });

  // ── Autonomous Idle Loop (Phase 28/Tiffanie Fusion) ────────────────
  // Runs every 5 minutes. If no tasks are pending/running, triggers a proactive action.
  cron.schedule("*/5 * * * *", async () => {
    if (!runtimeConfig.schedulerEnabled || !botInstance || !ownerId) return;
    
    // Check if agent is paused
    const { getControlCenterState } = await import("./dashboard/control-center.js");
    if (getControlCenterState().agentControls.isPaused) return;

    const pending = taskManagerInstance?.getPendingTasks().length || 0;
    const running = taskManagerInstance?.getRunningTasks().length || 0;
    const pendingProposals = proposalRegistry.getPending().length;

    if (pending === 0 && running === 0) {
      if (pendingProposals >= 5) {
        return;
      }
      console.log("  🪐 System Idle: Generating proactive proposal...");
      try {
        const proactivePrompts = [
          "Perform a quick system health check and optimize memory if needed.",
          "Research the latest AI agent trends and summarize any breakthroughs.",
          "Check recent conversation logs and suggest a way I can better assist you.",
          "Brainstorm a new skill or tool that would improve our current workflow.",
          "Scan local files for any redundant data and propose a cleanup plan."
        ];
        const randomPrompt = proactivePrompts[Math.floor(Math.random() * proactivePrompts.length)]!;
        
        const proposal = proposalRegistry.propose({
          type: "proactive_action",
          category: "content",
          description: `Proactive Exploration: ${randomPrompt}`,
          impact: "Enhances system intelligence and optimizes local environment.",
          action: {
            type: "callback",
            target: "runSoloAgent",
            params: { 
              prompt: randomPrompt,
              systemPrompt: IDLE_AUTONOMY_SYSTEM_PROMPT
            }
          }
        });
        
        await sendProposalNotification(proposal.id, `🌙 **Autonomous Idle Proposal**\nI've generated a proactive task:\n_${randomPrompt}_\n\nAuthorize?`);
        logActivity("system", "internal", "Autonomous Idle Loop created proactive proposal.", { prompt: randomPrompt });
      } catch (err: any) {
        console.error("  ❌ Autonomous Idle Loop failed to propose:", err.message);
      }
    }
  });

  // ── System Progress Pulse (HITL Stabilization) ──────────────────
  // Runs every 12 hours. Summarizes health and pending actions.
  cron.schedule("0 */12 * * *", async () => {
    if (!botInstance || !ownerId) return;
    try {
      const pending = proposalRegistry.getPending().length;
      const report = generateHealthReport();
      const pulseMsg = `📊 **ZGC Progress Pulse**\n\n**System Health:**\n${report}\n\n**Human-in-the-Loop:**\nThere are ${pending} pending proposals awaiting your review. Use the dashboard or reply to notifications to authorize.`;
      
      await sendAdminNotification(pulseMsg);
      logActivity("system", "internal", "System Progress Pulse sent to admin.");
    } catch (err: any) {
      console.error("  ❌ Progress Pulse failed:", err.message);
    }
  });

  const settings = getSettings();
  console.log(`  ⏰ Scheduler:     ${settings.automations.filter((r) => r.enabled).length} active user automation(s) & background daemons running.`);
}

/**
 * Start a cron job for an automation rule.
 */
function startJob(rule: AutomationRule): void {
  // Stop existing job if any
  stopJob(rule.id);

  if (!runtimeConfig.schedulerEnabled || !runtimeConfig.automationsEnabled) {
    return;
  }

  if (!cron.validate(rule.schedule)) {
    console.warn(`  ⚠️  Invalid cron schedule for "${rule.name}": ${rule.schedule}`);
    return;
  }

  const job = cron.schedule(rule.schedule, async () => {
    await executeAutomation(rule);
  });

  activeJobs.set(rule.id, job);
  console.log(`  ⏰ Started: "${rule.name}" (${rule.schedule})`);
}

/**
 * Stop a cron job.
 */
function stopJob(id: string): void {
  const existing = activeJobs.get(id);
  if (existing) {
    existing.stop();
    activeJobs.delete(id);
  }
}

/**
 * Execute a scheduled automation and push results to Telegram.
 */
async function executeAutomation(rule: AutomationRule): Promise<void> {
  if (!runtimeConfig.schedulerEnabled || !runtimeConfig.automationsEnabled) return;
  if (!botInstance || !ownerId) return;
  if (shouldPauseLlmAutonomy(`automation:${rule.name}`)) return;

  console.log(`\n  ⏰ Running automation: "${rule.name}"`);
  logActivity("system", "internal", `Scheduler running: ${rule.name}`, { automation: rule.name });
  const run = addRun({
    kind: "automation",
    title: `Automation: ${rule.name}`,
    input: rule.prompt,
    status: "running",
    metadata: { schedule: rule.schedule, automationId: rule.id },
  });
  updateRun(run.id, { startedAt: new Date().toISOString() });

  try {
    // Run the agent with the automation's prompt
    const response = await runSoloAgent(rule.prompt);

    // Send the result to the user on Telegram
    const header = `⏰ **Scheduled: ${rule.name}**\n\n`;
    const message = header + response;

    if (message.length <= 4096) {
      await botInstance.api.sendMessage(ownerId, message, { parse_mode: "Markdown" }).catch(async () => {
        await botInstance!.api.sendMessage(ownerId!, message);
      });
    } else {
      await botInstance.api.sendMessage(ownerId, message.slice(0, 4096), { parse_mode: "Markdown" }).catch(async () => {
        await botInstance!.api.sendMessage(ownerId!, message.slice(0, 4096));
      });
    }

    logActivity("message", "outbound", `[Scheduled: ${rule.name}] ${response.slice(0, 200)}`, {
      automation: rule.name,
      type: "scheduled",
    });
    updateRun(run.id, {
      status: "completed",
      endedAt: new Date().toISOString(),
      outputPreview: response.slice(0, 1200),
    });

    console.log(`  ⏰ Automation "${rule.name}" completed and sent to Telegram`);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`  ❌ Automation "${rule.name}" failed: ${msg}`);
    logActivity("error", "internal", `Automation "${rule.name}" failed: ${msg}`);
    updateRun(run.id, {
      status: "failed",
      endedAt: new Date().toISOString(),
      error: msg,
    });

    // Notify user about the failure
    try {
      await botInstance.api.sendMessage(ownerId, `⚠️ Scheduled task "${rule.name}" failed: ${msg}`);
    } catch {
      // Can't reach user, just log it
    }
  }
}

// ── Public API (used by dashboard) ───────────────────────────────

/**
 * Add a new automation rule and start it if enabled.
 */
export function addAutomation(rule: Omit<AutomationRule, "id">): AutomationRule {
  const newRule: AutomationRule = {
    ...rule,
    id: `auto-${Date.now()}`,
  };

  const settings = getSettings();
  settings.automations.push(newRule);
  updateSettings({ automations: settings.automations });

  if (newRule.enabled && runtimeConfig.schedulerEnabled && runtimeConfig.automationsEnabled) {
    startJob(newRule);
  }

  logActivity("system", "internal", `Automation created: ${newRule.name} (${newRule.schedule})`);
  return newRule;
}

/**
 * Update an automation rule.
 */
export function updateAutomation(id: string, updates: Partial<AutomationRule>): void {
  const settings = getSettings();
  const rule = settings.automations.find((r) => r.id === id);
  if (!rule) return;

  Object.assign(rule, updates);
  updateSettings({ automations: settings.automations });

  // Restart the job
  stopJob(id);
  if (rule.enabled && runtimeConfig.schedulerEnabled && runtimeConfig.automationsEnabled) {
    startJob(rule);
  }
}

/**
 * Delete an automation rule.
 */
export function deleteAutomation(id: string): void {
  stopJob(id);

  const settings = getSettings();
  settings.automations = settings.automations.filter((r) => r.id !== id);
  updateSettings({ automations: settings.automations });
}

/**
 * Toggle an automation on/off.
 */
export function toggleAutomation(id: string, enabled: boolean): void {
  const settings = getSettings();
  const rule = settings.automations.find((r) => r.id === id);
  if (!rule) return;

  rule.enabled = enabled;
  updateSettings({ automations: settings.automations });

  if (enabled && runtimeConfig.schedulerEnabled && runtimeConfig.automationsEnabled) {
    startJob(rule);
  } else {
    stopJob(id);
  }
}
