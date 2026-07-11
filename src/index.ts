// ── ZeroZeroGravityClaw — Entry Point ───────────────────────────────────
// Boots the bot, starts the dashboard, initializes scheduler.

import { config } from "./config.js";
import { bot, sendAdminNotification } from "./bot.js";
import { setupLegacyDashboard, reportRuntimeStatus, updateSystemStatus } from "./dashboard/server.js";
import { setupKimiDashboard } from "./dashboard-server/index.js";
import express from "express";
import { createServer } from "http";
import os from "os";
import { getSettings } from "./dashboard/settings.js";
import { initScheduler } from "./scheduler.js";
import { commsHub } from "./comms/hub.js";
import { TelegramChannel } from "./channels/telegram.js";
import { WhatsAppChannel } from "./channels/whatsapp.js";
import { DiscordChannel } from "./channels/discord.js";
import { EmailChannel } from "./channels/email.js";
import { WebChatChannel } from "./channels/web.js";
import { sentinel } from "./self-healing.js";
import { runFullOptimization } from "./mac-optimizer.js";
import { runEliteGuardAudit } from "./codebase-guardian.js";
import { getRecentIncidents, recordIncident } from "./safety/incidents.js";
import { councilOfMinds } from "./council-of-minds.js";
import { hermesBridge } from "./hermes-bridge.js";

const STARTUP_CRASH_WINDOW_MS = 20 * 60 * 1000;

interface StartupRecoverySummary {
  crashCount: number;
  actions: string[];
  summary: string;
}

async function runStartupRecoveryIfNeeded(): Promise<StartupRecoverySummary | null> {
  const recentCrashes = getRecentIncidents("crash", STARTUP_CRASH_WINDOW_MS);
  if (recentCrashes.length < 2) {
    return null;
  }

  const existingRecentRecovery = getRecentIncidents("repair", STARTUP_CRASH_WINDOW_MS).find(
    (entry) => entry.source === "startup-guardian",
  );
  if (existingRecentRecovery) {
    return {
      crashCount: recentCrashes.length,
      actions: [],
      summary: `Detected ${recentCrashes.length} recent crashes; recovery already ran at ${existingRecentRecovery.ts}.`,
    };
  }

  const actions: string[] = [];

  try {
    const optimizeSummary = runFullOptimization();
    actions.push(`Full optimization sweep completed. ${optimizeSummary}`);
  } catch (error: any) {
    actions.push(`Full optimization failed: ${String(error?.message || error)}`);
  }

  try {
    await runEliteGuardAudit();
    actions.push("Elite Guard audit triggered.");
  } catch (error: any) {
    actions.push(`Elite Guard audit failed: ${String(error?.message || error)}`);
  }

  try {
    const session = await councilOfMinds.deliberate(
      `ZGC startup crash-loop recovery required. Crashes in last 20 minutes: ${recentCrashes.length}. ` +
      "Provide immediate remediation for runtime, packaging, and launcher resilience.",
    );
    actions.push(`Coding Council session completed (${session.id}).`);
    recordIncident("repair", "startup-guardian:coding-council", "Startup guardian triggered Coding Council remediation.", {
      crashCount: recentCrashes.length,
      sessionId: session.id,
      summary: session.finalResult.slice(0, 2800),
    });
  } catch (error: any) {
    actions.push(`Coding Council collaboration failed: ${String(error?.message || error)}`);
  }

  const summary = `Crash loop signal detected (${recentCrashes.length} crashes in 20m). Auto-repair executed.`;
  recordIncident("repair", "startup-guardian", summary, {
    crashCount: recentCrashes.length,
    actions,
  });

  return {
    crashCount: recentCrashes.length,
    actions,
    summary,
  };
}

async function main() {
  const settings = getSettings();
  const activeModel = settings.model || config.model;
  const bootFreeMemMb = Math.round(os.freemem() / 1024 / 1024);
  const lowMemoryThresholdMb = Math.max(256, Number(process.env.GRAVITYCLAW_LOW_MEMORY_BOOT_MB || 1024));
  const lowMemoryMode = bootFreeMemMb < lowMemoryThresholdMb;
  const userDisabledTelegram = process.env.GRAVITYCLAW_DISABLE_TELEGRAM === "1";
  const forceTelegramOnLowMemory = process.env.GRAVITYCLAW_FORCE_TELEGRAM === "1";
  const disableTelegram = userDisabledTelegram || (lowMemoryMode && !forceTelegramOnLowMemory);
  const startupRecovery = await runStartupRecoveryIfNeeded();

  if (startupRecovery) {
    reportRuntimeStatus({
      state: "maintenance",
      severity: "warn",
      source: "startup-guardian",
      message: startupRecovery.summary,
      details: {
        crashCount: startupRecovery.crashCount,
        actions: startupRecovery.actions,
      },
    });
  }

  if (lowMemoryMode) {
    reportRuntimeStatus({
      state: "resource_risk",
      severity: "warn",
      source: "startup-guardian",
      message: `Low-memory boot mode activated (${bootFreeMemMb}MB free at startup).`,
      details: {
        freeMemoryMb: bootFreeMemMb,
        thresholdMb: lowMemoryThresholdMb,
        telegramDisabledForSafety: disableTelegram && !userDisabledTelegram,
      },
    });
  }

  console.log("┌─────────────────────────────────────┐");
  console.log("│     🪐  GRAVITY CLAW  v1.0.0        │");
  console.log("│     Lean • Secure • Local-first      │");
  console.log("└─────────────────────────────────────┘");
  console.log();

  // Show config (without secrets)
  console.log(`  Model:          ${activeModel}`);
  console.log(`  Max iterations: ${config.maxIterations}`);
  console.log(`  Allowed users:  ${config.allowedUserIds.join(", ")}`);
  console.log();

  // Create the shared Unified Express App and HTTP Server
  const dashboardPort = Number(process.env.PORT) || 3333;
  const app = express();
  const server = createServer(app);
  
  let engine: any;

  try {
    setupLegacyDashboard(app, server);
    engine = setupKimiDashboard(app, server);
    
    server.listen(dashboardPort, "0.0.0.0", () => {
      console.log(`  ✅ Unified Hybrid Server running on ${dashboardPort}`);
    });
  } catch (error) {
    console.error(`  ⚠️ Failed to mount hybrid server components: ${error}`);
  }

  // Start the Hermes Core internal microservice
  try {
    await hermesBridge.start();
    console.log("  ✅ Hermes Core Microservice initialized.");
  } catch (err) {
    console.error(`  ⚠️ Failed to start Hermes Core: ${err}`);
  }

  if (disableTelegram) {
    updateSystemStatus({
      botOnline: false,
      botUsername: "",
      model: activeModel,
    });
    if (startupRecovery) {
      console.log(`  🛡️ Startup Guardian: ${startupRecovery.summary}`);
    }
    if (userDisabledTelegram) {
      console.log("  ⚙️ Telegram bot disabled (GRAVITYCLAW_DISABLE_TELEGRAM=1).");
    } else if (lowMemoryMode && !forceTelegramOnLowMemory) {
      console.log(`  ⚙️ Telegram bot disabled due low-memory safety mode (${bootFreeMemMb}MB free).`);
    }
    console.log("  🟢 Dashboard and API are running.\n");
    return;
  }

  try {
    // Get bot info to confirm the token works
    const me = await bot.api.getMe();
    console.log(`  Bot:            @${me.username} (id: ${me.id})`);

    // Register and initialize communication channels
    commsHub.registerChannel(new TelegramChannel());
    commsHub.registerChannel(new WhatsAppChannel());
    commsHub.registerChannel(new DiscordChannel());
    commsHub.registerChannel(new EmailChannel());
    commsHub.registerChannel(new WebChatChannel());
    await commsHub.initialize();

    if (!lowMemoryMode) {
      // Initialize the proactive scheduler
      initScheduler(bot, config.allowedUserIds[0], engine?.taskManager);

      // Initialize the Self-Healing Sentinel
      sentinel.start();
    } else {
      console.warn(`  ⚠️ Low-memory mode active (${bootFreeMemMb}MB free). Scheduler and Sentinel paused for stability.`);
    }

    if (startupRecovery) {
      const actionLines =
        startupRecovery.actions.length > 0
          ? startupRecovery.actions.map((action, index) => `${index + 1}) ${action}`).join("\n")
          : "No additional actions were needed.";
      await sendAdminNotification(
        `🛡️ **Startup Guardian Recovery**\n${startupRecovery.summary}\n\nActions:\n${actionLines}`,
      );
    }

    if (lowMemoryMode) {
      await sendAdminNotification(
        `⚠️ **Low-Memory Safety Mode**\nDetected ${bootFreeMemMb}MB free at startup (threshold ${lowMemoryThresholdMb}MB).\nScheduler + Sentinel were paused to reduce crash risk.`,
      );
    }

    // Update dashboard status
    updateSystemStatus({
      botOnline: true,
      botUsername: me.username ?? "",
      model: activeModel,
    });

    console.log();
    console.log("  🟢 Listening for messages via long-polling…");
    console.log("  Press Ctrl+C to stop.\n");

    // Start long-polling in background. Failures should not kill dashboard/API uptime.
    bot.start({
      onStart: () => {
        sendAdminNotification("🚀 **Zero Gravity Claw is Online**\nUptime started and long-polling active.");
      },
    }).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`⚠️ Bot long-polling stopped: ${message}`);
      sendAdminNotification(`⚠️ **Bot Disconnected**: ${message}\nAttempting autonomous recovery...`);
      updateSystemStatus({ botOnline: false });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`⚠️ Telegram bot init failed, continuing in dashboard-only mode: ${message}`);
    updateSystemStatus({
      botOnline: false,
      botUsername: "",
      model: activeModel,
    });
    console.log("  🟢 Dashboard and API are still running.\n");
  }
}

// ── Graceful Shutdown ────────────────────────────────────────────
function shutdown(signal: string) {
  console.log(`\n  🔴 Received ${signal}. Shutting down gracefully…`);
  updateSystemStatus({ botOnline: false });
  bot.stop();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

let isShuttingDown = false;

process.on("uncaughtException", async (error) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  recordIncident("crash", "uncaughtException", error.message, {
    stack: error.stack || "",
  });
  console.error("💥 Uncaught exception:", error);
  try {
    await sendAdminNotification(`💥 **Crash Alert (Uncaught Exception)**\n\`${error.message}\`\n\nSystem will attempt to restart if managed by launchd.`);
  } catch (err) {
    console.error("  ⚠️ Failed to send crash notification:", err);
  }
  process.exit(1);
});

process.on("unhandledRejection", async (reason) => {
  if (isShuttingDown) return;
  recordIncident("alert", "unhandledRejection", String(reason));
  console.error("💥 Unhandled promise rejection:", reason);
  try {
    // Only notification, don't exit unless it's critical
    await sendAdminNotification(`💥 **Crash Alert (Unhandled Rejection)**\n\`${String(reason)}\``);
  } catch (err) {
    console.error("  ⚠️ Failed to send rejection notification:", err);
  }
});

// ── Boot ─────────────────────────────────────────────────────────
main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  recordIncident("crash", "startup", message, {
    stack: error instanceof Error ? error.stack || "" : "",
  });
  console.error("💥 Fatal error during startup:", error);
  process.exit(1);
});
