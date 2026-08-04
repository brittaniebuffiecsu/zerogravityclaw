import { logActivity, getActivities } from "./dashboard/activity-log.js";
import { reportRuntimeStatus, updateSystemStatus } from "./dashboard/server.js";
import { getSystemStats, purgeMemory, runFullOptimization } from "./mac-optimizer.js";
import { getRouterPressure, getRouterSummary, isModelBanned } from "./llm/router.js";
import { bot, sendAdminNotification } from "./bot.js";
import { config } from "./config.js";
import { runEliteGuardAudit } from "./codebase-guardian.js";
import { getRecentIncidents, recordIncident } from "./safety/incidents.js";
import { councilOfMinds } from "./council-of-minds.js";
import { errorMessage, logWarning } from "./errors.js";

/**
 * 🛡️ Self-Healing Sentinel
 * 
 * Monitors ZGC's internal health and autonomously triggers repairs.
 * "Spot, prevent, catch and fix."
 */
export class SelfHealingSentinel {
  private static instance: SelfHealingSentinel;
  private checkInterval: NodeJS.Timeout | null = null;
  private isChecking = false;
  private lastRepairAt = 0;
  private repairAttempts = 0;
  private repairCooldown = 5 * 60 * 1000; // 5 minutes between active repairs
  private crashWindowMs = 15 * 60 * 1000;
  private crashRepairWindowMs = 20 * 60 * 1000;

  private constructor() {}

  public static getInstance(): SelfHealingSentinel {
    if (!SelfHealingSentinel.instance) {
      SelfHealingSentinel.instance = new SelfHealingSentinel();
    }
    return SelfHealingSentinel.instance;
  }

  /** Starts the sentinel monitoring loop */
  public start(intervalMs: number = 60000): void {
    if (this.checkInterval) return;
    
    console.log("🛡️ [Sentinel] Self-Healing Sentinel active.");
    this.checkInterval = setInterval(() => this.performHealthCheck(), intervalMs);
    
    // Initial check
    setTimeout(() => this.performHealthCheck(), 5000);
  }

  /** Stops the sentinel */
  public stop(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  private async performHealthCheck(): Promise<void> {
    if (this.isChecking) return;
    this.isChecking = true;

    try {
      // 1. Monitor Error Rates
      await this.checkErrorRate();

      // 2. Monitor Resource Health
      await this.checkResources();

      // 3. Monitor Model & API Health
      await this.checkModelHealth();

      // 4. Monitor crash-loop patterns from persistent incident history
      await this.checkCrashHistory();

      // 5. Monitor Communication Health
      await this.checkConnectivity();

    } catch (err: any) {
      console.error("🛡️ [Sentinel] Health check failed:", err.message);
    } finally {
      this.isChecking = false;
    }
  }

  private async checkErrorRate(): Promise<void> {
    const recentLogs = getActivities(50);
    const errors = recentLogs.filter(l => l.type === 'error');
    
    if (errors.length >= 5) {
      const uniqueErrors = new Set(errors.map(e => e.content));
      if (uniqueErrors.size === 1) {
        // Reoccuring identical error detected
        const errorMsg = Array.from(uniqueErrors)[0];
        console.warn(`🛡️ [Sentinel] Recurring error detected: ${errorMsg}`);
        
        if (Date.now() - this.lastRepairAt > this.repairCooldown) {
          await this.triggerRepair("recurring_error", errorMsg);
        }
      }
    }
  }

  private async checkResources(): Promise<void> {
    const stats = getSystemStats();
    const diskOutput = await this.getDiskFreeGb();
    
    // Critical RAM pressure
    if (stats.freemem < 512 * 1024 * 1024) {
       console.warn("🛡️ [Sentinel] Critical RAM pressure detected.");
       await purgeMemory();
       logActivity("system", "internal", "Sentinel: Autonomous memory purge triggered.");
    }

    // Critical Disk pressure
    if (diskOutput > 0 && diskOutput < 2) {
      console.warn(`🛡️ [Sentinel] Critical Disk pressure: ${diskOutput}GB free.`);
      if (Date.now() - this.lastRepairAt > this.repairCooldown) {
        await this.triggerRepair("critical_disk", `${diskOutput}GB remaining`);
      }
    }
  }

  private async checkModelHealth(): Promise<void> {
    const summary = getRouterSummary();
    const primaryModel = config.model;
    
    if (isModelBanned(primaryModel)) {
      console.warn(`🛡️ [Sentinel] Primary model ${primaryModel} is banned. Switching to fallback.`);
      reportRuntimeStatus({
        state: "experiencing_issues",
        severity: "warn",
        source: "sentinel",
        message: `Primary model ${primaryModel} failed. Routing through ${summary.queueSafeFallback}.`
      });
      
      updateSystemStatus({ model: summary.queueSafeFallback });
    }

    const pressure = getRouterPressure();
    if (pressure.rateLimitEmergency) {
      const waitSeconds = Math.max(15, Math.ceil(pressure.suggestedPauseMs / 1000));
      reportRuntimeStatus({
        state: "resource_risk",
        severity: "warn",
        source: "sentinel",
        message: `Model providers are rate-limited. Entering conservation mode for ~${waitSeconds}s.`,
        details: {
          cooldownModels: pressure.cooldownModels,
          reason: pressure.reason,
          tpdLockActive: pressure.tpdLockActive,
        },
      });

      if (Date.now() - this.lastRepairAt > this.repairCooldown) {
        await this.triggerRepair("rate_limit_emergency", `${pressure.reason} Cooldown ~${waitSeconds}s`);
      }
    }
  }

  private async checkCrashHistory(): Promise<void> {
    const recentCrashes = getRecentIncidents("crash", this.crashWindowMs);
    if (recentCrashes.length < 2) return;

    const recentCrashRepairs = getRecentIncidents("repair", this.crashRepairWindowMs).filter(
      (entry) => entry.source === "sentinel:crash-loop",
    );
    if (recentCrashRepairs.length > 0) return;

    if (Date.now() - this.lastRepairAt <= this.repairCooldown) return;
    await this.triggerRepair("crash_loop", `${recentCrashes.length} crashes in last 15 minutes`);
  }

  private async checkConnectivity(): Promise<void> {
    // 1. Check Telegram
    try {
      if (process.env.GRAVITYCLAW_DISABLE_TELEGRAM !== "1" && process.env.TELEGRAM_BOT_TOKEN) {
        const me = await bot.api.getMe();
        if (!me) throw new Error("Telegram API unreachable");
      }
    } catch (err: any) {
      console.warn(`🛡️ [Sentinel] Telegram connectivity issue: ${err.message}`);
      if (Date.now() - this.lastRepairAt > this.repairCooldown) {
        await this.triggerRepair("connection_failure", "Telegram");
      }
    }

    // 2. Check Gravity Hub
    try {
      await import("./channels/hub.js");
      // If we are in 'personal' mode, we expect at least one hub connection 
      // but we don't treat 0 as a failure unless it was previously active.
      // This is a softer check.
    } catch (error) {
      logWarning("sentinel", `Gravity Hub check skipped: ${errorMessage(error)}`);
    }
  }

  private async triggerRepair(type: string, detail: string): Promise<void> {
    this.lastRepairAt = Date.now();
    this.repairAttempts += 1;
    
    console.log(`🛡️ [Sentinel] Triggering autonomic repair: ${type} (${detail})`);
    
    updateSystemStatus({
      selfHealing: {
        attempts: this.repairAttempts,
        lastAttemptAt: new Date().toISOString(),
        lastAction: `Repair: ${type}`,
        cooldownUntil: new Date(Date.now() + this.repairCooldown).toISOString()
      }
    });

    switch (type) {
      case "critical_disk": {
        try {
          const result = runFullOptimization();
          recordIncident("repair", "sentinel:critical-disk", "Executed full optimization sweep.", {
            detail,
            result,
          });
          await sendAdminNotification(
            `🛡️ **Sentinel Auto-Repair: Disk Pressure**\nDetected low disk (${detail}). Ran full optimization.\n\nSummary:\n${result}`,
          );
        } catch (error: any) {
          recordIncident("alert", "sentinel:critical-disk", "Disk auto-repair failed.", {
            detail,
            error: String(error?.message || error),
          });
          await sendAdminNotification(
            `🛡️ **Sentinel Alert: Disk Auto-Repair Failed**\nIssue: ${detail}\nError: ${String(error?.message || error)}`,
          );
        }
        break;
      }
      
      case "recurring_error":
        recordIncident("alert", "sentinel:recurring-error", "Recurring runtime error pattern detected.", {
          detail,
        });
        await sendAdminNotification(`🛡️ **Sentinel Alert: Recurring Error**\nI've detected a repeated error pattern:\n\`${detail}\`\n\nI am monitoring and will attempt to route around this failure.`);
        try {
          await runEliteGuardAudit();
          recordIncident("repair", "sentinel:elite-guard", "Triggered Elite Guard audit for recurring error.", {
            detail,
          });
        } catch (error: any) {
          recordIncident("alert", "sentinel:elite-guard", "Elite Guard audit trigger failed.", {
            detail,
            error: String(error?.message || error),
          });
        }
        await this.runCouncilCollaboration("recurring_error", detail);
        break;

      case "crash_loop":
        recordIncident("repair", "sentinel:crash-loop", "Crash loop detected; launching autonomous recovery.", {
          detail,
        });
        reportRuntimeStatus({
          state: "self_upgrading",
          severity: "warn",
          source: "sentinel",
          message: `Crash loop detected (${detail}). Running auto-repair sequence.`,
        });
        try {
          const optimizeResult = runFullOptimization();
          await runEliteGuardAudit();
          await this.runCouncilCollaboration("crash_loop", detail);
          await sendAdminNotification(
            `🛡️ **Sentinel Auto-Recovery Executed**\nCrash loop signal: ${detail}\n\nActions:\n1) Full optimization sweep\n2) Elite Guard audit\n\nOptimization Summary:\n${optimizeResult}`,
          );
        } catch (error: any) {
          await sendAdminNotification(
            `🛡️ **Sentinel Recovery Warning**\nCrash loop signal: ${detail}\nAttempted auto-recovery but hit an error:\n${String(error?.message || error)}`,
          );
        }
        break;

      case "rate_limit_emergency":
        recordIncident("repair", "sentinel:rate-limit", "Rate limit emergency detected; conservation mode activated.", {
          detail,
        });
        try {
          const { setAgentControls } = await import("./dashboard/control-center.js");
          setAgentControls({ subagentsPaused: true });
          await sendAdminNotification(
            `🛡️ **Sentinel Auto-Repair: Rate Limit Emergency**\n${detail}\n\nActions:\n1) Paused subagent swarms\n2) Activated free-model auto-fallback\n3) Triggered Coding Council remediation`,
          );
        } catch (error) {
          logWarning("sentinel", `Rate limit conservation actions partially failed: ${errorMessage(error)}`);
        }
        await this.runCouncilCollaboration("rate_limit_emergency", detail);
        break;

      case "connection_failure":
        console.log(`🛡️ [Sentinel] Attempting to recycle ${detail} connection...`);
        recordIncident("alert", "sentinel:connection", "Connectivity issue detected.", { detail });
        if (detail === "Telegram") {
          logActivity("system", "internal", "Sentinel: Telegram connection failure detected. Monitoring for recovery.");
        }
        break;
    }
  }

  private async runCouncilCollaboration(issueType: string, detail: string): Promise<void> {
    try {
      const session = await councilOfMinds.deliberate(
        `Stability incident detected.\nType: ${issueType}\nDetail: ${detail}\n\nGenerate immediate remediation steps for ZGC runtime, launcher scripts, and app packaging.`,
      );
      const summary = session.finalResult.slice(0, 2800);
      recordIncident("repair", "sentinel:coding-council", "Coding Council remediation session completed.", {
        issueType,
        detail,
        sessionId: session.id,
        summary,
      });
      logActivity("system", "internal", "Coding Council remediation session completed.", {
        issueType,
        detail,
        sessionId: session.id,
      });
      await sendAdminNotification(
        `🧠 **Coding Council Collaboration**\nIssue: ${issueType}\nDetail: ${detail}\nSession: ${session.id}\n\n${summary}`,
      );
    } catch (error: any) {
      recordIncident("alert", "sentinel:coding-council", "Coding Council remediation failed.", {
        issueType,
        detail,
        error: String(error?.message || error),
      });
    }
  }

  private async getDiskFreeGb(): Promise<number> {
    try {
      const { exec } = await import("child_process");
      const { promisify } = await import("util");
      const execAsync = promisify(exec);
      const { stdout } = await execAsync("df -g / | tail -n 1");
      const parts = stdout.trim().split(/\s+/);
      return parseInt(parts[3] || "10", 10);
    } catch (error) {
      logWarning("sentinel", `Could not read free disk space: ${errorMessage(error)}`);
      return -1;
    }
  }
}

export const sentinel = SelfHealingSentinel.getInstance();
