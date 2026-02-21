// ── Proactive Scheduler ──────────────────────────────────────────
// Runs scheduled tasks via node-cron and pushes results to Telegram.

import cron from "node-cron";
import { Bot } from "grammy";
import { runSoloAgent } from "./agent.js";
import { logActivity } from "./dashboard/activity-log.js";
import { getSettings, updateSettings, type AutomationRule } from "./dashboard/settings.js";
import { runAutonomousGuardian, scanAndOffloadPhotos } from "./mac-optimizer.js";

let botInstance: Bot | null = null;
let ownerId: number | null = null;
const activeJobs: Map<string, cron.ScheduledTask> = new Map();

/**
 * Initialize the scheduler with the bot instance and owner ID.
 */
export function initScheduler(bot: Bot, userId: number): void {
  botInstance = bot;
  ownerId = userId;

  // Load and start any existing automations
  const settings = getSettings();
  for (const rule of settings.automations) {
    if (rule.enabled) {
      startJob(rule);
    }
  }

  // Start the absolute background OS Guardian (every 5 minutes)
  cron.schedule("*/5 * * * *", async () => {
    try {
      await runAutonomousGuardian(botInstance!, ownerId!);
    } catch (err: any) {
      console.error("  ❌ Autonomous Guardian failed:", err.message);
    }
  });

  // Start the Deep Disk Cleanup Guardian (every day at midnight)
  cron.schedule("0 0 * * *", async () => {
    try {
      await scanAndOffloadPhotos();
    } catch (err: any) {
      console.error("  ❌ Deep Cleanup failed:", err.message);
    }
  });

  console.log(`  ⏰ Scheduler:     ${settings.automations.filter((r) => r.enabled).length} active user automation(s) & OS Guardian running.`);
}

/**
 * Start a cron job for an automation rule.
 */
function startJob(rule: AutomationRule): void {
  // Stop existing job if any
  stopJob(rule.id);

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
  if (!botInstance || !ownerId) return;

  console.log(`\n  ⏰ Running automation: "${rule.name}"`);
  logActivity("system", "internal", `Scheduler running: ${rule.name}`, { automation: rule.name });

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

    console.log(`  ⏰ Automation "${rule.name}" completed and sent to Telegram`);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`  ❌ Automation "${rule.name}" failed: ${msg}`);
    logActivity("error", "internal", `Automation "${rule.name}" failed: ${msg}`);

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

  if (newRule.enabled) {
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
  if (rule.enabled) {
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

  if (enabled) {
    startJob(rule);
  } else {
    stopJob(id);
  }
}
