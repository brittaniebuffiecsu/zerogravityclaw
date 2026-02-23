// ── ZeroZeroGravityClaw — Entry Point ───────────────────────────────────
// Boots the bot, starts the dashboard, initializes scheduler.

import { config } from "./config.js";
import { bot } from "./bot.js";
import { setupLegacyDashboard, updateSystemStatus } from "./dashboard/server.js";
import { setupKimiDashboard } from "./dashboard-server/index.js";
import express from "express";
import { createServer } from "http";
import { getSettings } from "./dashboard/settings.js";
import { initScheduler } from "./scheduler.js";

async function main() {
  const settings = getSettings();
  const activeModel = settings.model || config.model;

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
  
  try {
    setupLegacyDashboard(app, server);
    setupKimiDashboard(app, server);
    
    server.listen(dashboardPort, "0.0.0.0", () => {
      console.log(`  ✅ Unified Hybrid Server running on ${dashboardPort}`);
    });
  } catch (error) {
    console.error(`  ⚠️ Failed to mount hybrid server components: ${error}`);
  }

  // Get bot info to confirm the token works
  const me = await bot.api.getMe();
  console.log(`  Bot:            @${me.username} (id: ${me.id})`);

  // Initialize the proactive scheduler
  initScheduler(bot, config.allowedUserIds[0]);

  // Update dashboard status
  updateSystemStatus({
    botOnline: true,
    botUsername: me.username ?? "",
    model: activeModel,
  });

  console.log();
  console.log("  🟢 Listening for messages via long-polling…");
  console.log("  Press Ctrl+C to stop.\n");

  // Start long-polling
  bot.start({
    onStart: () => {
      // Already logged above
    },
  });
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

// ── Boot ─────────────────────────────────────────────────────────
main().catch((error) => {
  console.error("💥 Fatal error during startup:", error);
  process.exit(1);
});
