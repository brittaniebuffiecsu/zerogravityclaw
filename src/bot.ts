// ── Telegram Bot ─────────────────────────────────────────────────
// grammY bot with user-ID whitelist, text, voice, and command support.
// All interactions logged to dashboard and persistent memory.

import { Bot, InputFile } from "grammy";
import { config } from "./config.js";
import { getSettings } from "./dashboard/settings.js";
import { chat } from "./llm.js";
import { runAgent } from "./agent.js";
import { transcribeVoice, synthesizeSpeech } from "./speech.js";
import { logActivity } from "./dashboard/activity-log.js";
import { logConversation } from "./memory.js";
import { reportRuntimeStatus } from "./dashboard/server.js";
import { parseMediaMarkers, isUrl, validateSource } from "./media-parser.js";
import { security } from "./security.js";
import { createReadStream } from "fs";
import { getPrimaryAgentDisplayName } from "./identity.js";
import { setAgentControls } from "./dashboard/control-center.js";
import { execSync } from "child_process";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { proposalRegistry } from "./proposals.js";
import { InlineKeyboard } from "grammy";

const __dirname = dirname(fileURLToPath(import.meta.url));

export const bot = new Bot(config.telegramBotToken);
const PRIMARY_AGENT_NAME = getPrimaryAgentDisplayName();

// ── Public Diagnostic Commands (Safety Bypass) ───────────────────
bot.command("ping", async (ctx) => {
  await ctx.reply("🏓 Pong! I'm alive and kicking.");
});

/**
 * Sends a notification to the primary administrator (the first ID in ALLOWED_USER_IDS).
 * Robustly handles cases where the bot might not be initialized yet.
 */
export async function sendAdminNotification(message: string): Promise<boolean> {
  const adminId = config.allowedUserIds[0];
  if (!adminId) return false;
  
  try {
    await bot.api.sendMessage(adminId, message, { parse_mode: "Markdown" }).catch(async () => {
      // Fallback if Markdown fails
      await bot.api.sendMessage(adminId, message);
    });
    return true;
  } catch (err) {
    console.error(`  ⚠️ Failed to send admin notification: ${err}`);
    return false;
  }
}

/**
 * Sends a proposal for user approval with inline buttons.
 */
export async function sendProposalNotification(proposalId: string, text: string): Promise<boolean> {
  const adminId = config.allowedUserIds[0];
  if (!adminId) return false;

  const keyboard = new InlineKeyboard()
    .text("✅ Approve", `approve:${proposalId}`)
    .text("❌ Reject", `reject:${proposalId}`);

  try {
    await bot.api.sendMessage(adminId, text, { 
      parse_mode: "Markdown", 
      reply_markup: keyboard 
    });
    return true;
  } catch (err) {
    console.error(`  ⚠️ Failed to send proposal notification: ${err}`);
    return false;
  }
}

bot.command("me", async (ctx) => {
  await ctx.reply(`👤 **Your Info**\n\nID: \`${ctx.from?.id}\`\nUsername: @${ctx.from?.username || "none"}\nName: ${ctx.from?.first_name} ${ctx.from?.last_name || ""}`, {
    parse_mode: "Markdown",
  });
});

// ── Security Middleware: User ID Whitelist ────────────────────────
bot.use(async (ctx, next) => {
  const userId = ctx.from?.id;
  const username = ctx.from?.username || "";

  const isAllowedId = userId && config.allowedUserIds.includes(userId);
  const isAllowedName = username && config.allowedUsernames.includes(username.replace(/^@/, ""));

  if (!isAllowedId && !isAllowedName) {
    const displayName = username || ctx.from?.first_name || "unknown";
    console.warn(`🔒 Unauthorized access attempt by ${displayName} (ID: ${userId})`);
    
    // Log to dashboard so the owner can see the ID attempting to connect
    logActivity("error", "internal", `Unauthorized access attempt by ${displayName}`, { 
      userId, 
      username: displayName,
      suggestion: `If this is you, add ID '${userId}' or '@${displayName}' to your whitelist in .env` 
    });
    
    return; // 🔒 Stop processing
  }

  await next();
});

// ── Commands ─────────────────────────────────────────────────────

bot.command("start", async (ctx) => {
  logActivity("system", "internal", "Bot /start command received");
  await ctx.reply(
    `🪐 **${PRIMARY_AGENT_NAME}** is online.\n\n` +
    "I'm your personal AI agent. I can:\n" +
    "• 💬 Chat (text + voice)\n" +
    "• 🌐 Browse the web\n" +
    "• 💻 Access your Mac (files, commands)\n" +
    "• 🤖 Split complex tasks across agents\n" +
    "• ⏰ Run scheduled tasks\n" +
    "• 🧠 Remember things across sessions\n\n" +
    "**Commands:**\n" +
    "/ping — Check if I'm alive\n" +
    "/me — Show your Telegram ID\n" +
    "/status — Check system status\n" +
    "/pause — Pause ZGC autonomy\n" +
    "/resume — Resume ZGC autonomy\n" +
    "/killswitch — Emergency hard stop\n" +
    "/memory — Show what I remember\n" +
    "/tools — List available tools",
    { parse_mode: "Markdown" },
  );
});

// commands moved above whitelist

bot.command("status", async (ctx) => {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const mins = Math.floor((uptime % 3600) / 60);
  await ctx.reply(
    `🪐 **${PRIMARY_AGENT_NAME} Status**\n\n` +
    `• Model: \`${config.model}\`\n` +
    `• Uptime: ${hours}h ${mins}m\n` +
    `• Tools: 8 active\n` +
    `• Memory: Persistent (local files)\n` +
    `• Dashboard: http://localhost:3333`,
    { parse_mode: "Markdown" },
  );
});

bot.command("model", async (ctx) => {
  const settings = getSettings();
  const currentModel = settings.model || config.model;
  await ctx.reply(`🧠 Currently using model:\n\`${currentModel}\``, {
    parse_mode: "Markdown",
  });
});

bot.command("memory", async (ctx) => {
  const { loadMemory } = await import("./memory.js");
  const memory = loadMemory();
  const trimmed = memory.length > 3000 ? memory.slice(0, 3000) + "\n\n… (truncated)" : memory;
  await ctx.reply(`🧠 **Memory**\n\n${trimmed}`, { parse_mode: "Markdown" }).catch(async () => {
    await ctx.reply(`🧠 Memory:\n\n${trimmed}`);
  });
});

bot.command("tools", async (ctx) => {
  await ctx.reply(
    `🔧 **Available Tools (11)**\n\n` +
    `• \`get_current_time\` — current date/time\n` +
    `• \`web_search\` — fetch any web page\n` +
    `• \`web_scrape\` — extract data with CSS selectors\n` +
    `• \`read_file\` — read local files\n` +
    `• \`write_file\` — create/edit files\n` +
    `• \`list_directory\` — browse directories\n` +
    `• \`run_command\` — execute shell commands\n` +
    `• \`save_memory\` — remember important facts\n` +
    `• \`send_email\` — send an email`,
    { parse_mode: "Markdown" },
  );
});

bot.command("pause", async (ctx) => {
  setAgentControls({ isPaused: true });
  logActivity("system", "internal", "🚨 ZGC paused via Telegram.");
  await ctx.reply("⏸️ **ZGC Paused.** All autonomous loops and agent processing stopped.");
});

bot.command("resume", async (ctx) => {
  setAgentControls({ isPaused: false });
  logActivity("system", "internal", "▶️ ZGC resumed via Telegram.");
  await ctx.reply("▶️ **ZGC Resumed.** Autonomy active.");
});

bot.command("pause_subagents", async (ctx) => {
  setAgentControls({ subagentsPaused: true });
  logActivity("system", "internal", "👥 Subagents paused via Telegram.");
  await ctx.reply("⏸️ **Subagents Paused.** Elite team autonomy restricted to solo flow.");
});

bot.command("resume_subagents", async (ctx) => {
  setAgentControls({ subagentsPaused: false });
  logActivity("system", "internal", "👥 Subagents resumed via Telegram.");
  await ctx.reply("▶️ **Subagents Resumed.** Multi-agent orchestration active.");
});

bot.command("killswitch", async (ctx) => {
  logActivity("system", "internal", "🚨 Emergency Killswitch activated via Telegram.");
  await ctx.reply("🚨 **KILLSWITCH ACTIVATED.** Uninstalling LaunchAgent and shutting down...");
  
  try {
    const scriptsDir = join(__dirname, "../scripts");
    execSync(`${scriptsDir}/install-launch-agent.sh --uninstall`, { stdio: "inherit" });
    
    setTimeout(() => {
      process.exit(0);
    }, 1000);
  } catch (err: any) {
    await ctx.reply(`❌ Killswitch uninstallation failed: ${err.message}`);
  }
});

// ── Callback Query Handlers (HITL Proposals) ─────────────────────
bot.on("callback_query:data", async (ctx) => {
  const data = ctx.callbackQuery.data;
  const [action, id] = data.split(":");

  if (action === "approve") {
    const success = await proposalRegistry.approve(id!);
    if (success) {
      await ctx.answerCallbackQuery("Proposal approved! Executing...");
      await ctx.editMessageText(`${ctx.callbackQuery.message?.text}\n\n✅ **Approved & Executing**`);
      await proposalRegistry.executeProposal(id!);
    } else {
      await ctx.answerCallbackQuery("Failed to approve proposal.");
    }
  } else if (action === "reject") {
    const success = await proposalRegistry.reject(id!);
    if (success) {
      await ctx.answerCallbackQuery("Proposal rejected.");
      await ctx.editMessageText(`${ctx.callbackQuery.message?.text}\n\n❌ **Rejected**`);
    } else {
      await ctx.answerCallbackQuery("Failed to reject proposal.");
    }
  }
});

// Text and Voice handlers moved to TelegramChannel (src/channels/telegram.ts)
// for unified multi-channel routing.

// ── Helpers ──────────────────────────────────────────────────────

async function sendTextResponse(ctx: any, text: string) {
  // ── Parse media markers (ZeroClaw-inspired) ──────────────────
  const { markers, cleanText } = parseMediaMarkers(text);

  // Send any media attachments first
  for (const marker of markers) {
    try {
      if (!validateSource(marker.source)) {
        console.warn(`  ⚠️ Media source not found: ${marker.source}`);
        continue;
      }

      const source = isUrl(marker.source)
        ? marker.source
        : new InputFile(createReadStream(marker.source));

      switch (marker.type) {
        case "IMAGE":
          await ctx.replyWithPhoto(source);
          break;
        case "DOCUMENT":
          await ctx.replyWithDocument(source);
          break;
        case "VIDEO":
          await ctx.replyWithVideo(source);
          break;
        case "AUDIO":
          await ctx.replyWithAudio(source);
          break;
        case "VOICE":
          await ctx.replyWithVoice(source);
          break;
      }
      console.log(`  📎 Sent ${marker.type}: ${marker.source}`);
    } catch (err) {
      console.error(`  ❌ Failed to send ${marker.type}: ${err}`);
    }
  }

  // Send remaining text (if any)
  const textToSend = cleanText.trim();
  if (!textToSend) return;

  if (textToSend.length <= 4096) {
    await ctx.reply(textToSend, { parse_mode: "Markdown" }).catch(async () => {
      await ctx.reply(textToSend);
    });
  } else {
    const chunks = splitMessage(textToSend, 4096);
    for (const chunk of chunks) {
      await ctx.reply(chunk, { parse_mode: "Markdown" }).catch(async () => {
        await ctx.reply(chunk);
      });
    }
  }
}

function splitMessage(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    let splitIndex = remaining.lastIndexOf("\n", maxLength);
    if (splitIndex === -1 || splitIndex < maxLength / 2) {
      splitIndex = remaining.lastIndexOf(" ", maxLength);
    }
    if (splitIndex === -1 || splitIndex < maxLength / 2) {
      splitIndex = maxLength;
    }

    chunks.push(remaining.slice(0, splitIndex));
    remaining = remaining.slice(splitIndex).trimStart();
  }

  return chunks;
}
