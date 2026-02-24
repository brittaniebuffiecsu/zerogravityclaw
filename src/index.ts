// ── ZeroZeroGravityClaw — Entry Point ───────────────────────────────────
// Boots the bot, starts the dashboard, initializes scheduler.

import { config } from "./config.js";
import { bot, sendAdminNotification } from "./bot.js";
import { setupLegacyDashboard, updateSystemStatus } from "./dashboard/server.js";
import { setupKimiDashboard } from "./dashboard-server/index.js";
import express from "express";
import { createServer } from "http";
import { getSettings } from "./dashboard/settings.js";
import { initScheduler } from "./scheduler.js";
import { commsHub } from "./comms/hub.js";
import { TelegramChannel } from "./channels/telegram.js";
import { WhatsAppChannel } from "./channels/whatsapp.js";
import { DiscordChannel } from "./channels/discord.js";
import { EmailChannel } from "./channels/email.js";
import { WebChatChannel } from "./channels/web.js";

async function main() {
  const settings = getSettings();
  const activeModel = settings.model || config.model;
  const disableTelegram = process.env.GRAVITYCLAW_DISABLE_TELEGRAM === "1";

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

  if (disableTelegram) {
    updateSystemStatus({
      botOnline: false,
      botUsername: "",
      model: activeModel,
    });
    console.log("  ⚙️ Telegram bot disabled (GRAVITYCLAW_DISABLE_TELEGRAM=1).");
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

    // Initialize the proactive scheduler
    initScheduler(bot, config.allowedUserIds[0], engine?.taskManager);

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
  console.error("💥 Fatal error during startup:", error);
  process.exit(1);
});
