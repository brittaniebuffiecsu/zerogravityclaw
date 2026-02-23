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
import { parseMediaMarkers, isUrl, validateSource } from "./media-parser.js";
import { security } from "./security.js";
import { createReadStream } from "fs";

export const bot = new Bot(config.telegramBotToken);

// ── Security Middleware: User ID Whitelist ────────────────────────
bot.use(async (ctx, next) => {
  const userId = ctx.from?.id;

  // Silently ignore messages from unknown users
  if (!userId || !config.allowedUserIds.includes(userId)) {
    return; // 🔒 No response, no error — invisible
  }

  await next();
});

// ── Commands ─────────────────────────────────────────────────────

bot.command("start", async (ctx) => {
  logActivity("system", "internal", "Bot /start command received");
  await ctx.reply(
    "🪐 **ZeroZeroGravityClaw** is online.\n\n" +
    "I'm your personal AI agent. I can:\n" +
    "• 💬 Chat (text + voice)\n" +
    "• 🌐 Browse the web\n" +
    "• 💻 Access your Mac (files, commands)\n" +
    "• 🤖 Split complex tasks across agents\n" +
    "• ⏰ Run scheduled tasks\n" +
    "• 🧠 Remember things across sessions\n\n" +
    "**Commands:**\n" +
    "/status — Check system status\n" +
    "/model — Show current model\n" +
    "/memory — Show what I remember\n" +
    "/tools — List available tools",
    { parse_mode: "Markdown" },
  );
});

bot.command("status", async (ctx) => {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const mins = Math.floor((uptime % 3600) / 60);
  await ctx.reply(
    `🪐 **ZeroZeroGravityClaw Status**\n\n` +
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

// ── Text Message Handler ─────────────────────────────────────────
bot.on("message:text", async (ctx) => {
  const userMessage = ctx.message.text;
  const username = ctx.from.username ?? ctx.from.first_name;

  console.log(`\n💬 [${username}]: ${userMessage}`);
  logActivity("message", "inbound", userMessage, { username, type: "text" });

  // ── Rate Limiting ──
  const rateCheck = security.checkRateLimit(String(ctx.from.id));
  if (!rateCheck.allowed) {
    await ctx.reply("⏳ Slow down! Rate limit reached (30/min). Try again in a moment.");
    return;
  }

  // Prompt injection detection is NOT applied to the user's own messages.
  // It only runs on web-scraped content and external code (see tools).

  await ctx.replyWithChatAction("typing");

  try {
    const response = await runAgent(userMessage);
    logActivity("message", "outbound", response, { type: "text" });
    logConversation(userMessage, response);
    
    // 1. Send text response
    await sendTextResponse(ctx, response);
    
    // 2. Optional Voice Response (if enabled in settings)
    const settings = getSettings();
    if (settings.personality?.voice?.enabled) {
      await ctx.replyWithChatAction("record_voice");
      try {
        const spokenText = response.replace(/\[[A-Z]+:[^\]]+\]/g, "").replace(/\*\*/g, "").replace(/\*/g, "");
        const voiceBuffer = await synthesizeSpeech(spokenText);
        await ctx.replyWithVoice(new InputFile(voiceBuffer, "response.mp3"));
      } catch (err) {
        console.warn("  ⚠️ Voice response failed:", err);
      }
    }
    
    console.log(`  📤 Response sent (${response.length} chars)`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`  ❌ Error: ${message}`);
    logActivity("error", "internal", message);
    await ctx.reply("Sorry, I encountered an error processing your message. Please try again.");
  }
});

// ── Voice Message Handler ────────────────────────────────────────
bot.on("message:voice", async (ctx) => {
  const username = ctx.from.username ?? ctx.from.first_name;

  console.log(`\n🎤 [${username}]: (voice message, ${ctx.message.voice.duration}s)`);
  logActivity("voice", "inbound", `Voice message (${ctx.message.voice.duration}s)`, { username, duration: ctx.message.voice.duration });

  await ctx.replyWithChatAction("typing");

  try {
    // Step 1: Download the voice file from Telegram
    const file = await ctx.getFile();
    const fileUrl = `https://api.telegram.org/file/bot${config.telegramBotToken}/${file.file_path}`;
    const response = await fetch(fileUrl);
    const audioBuffer = Buffer.from(await response.arrayBuffer());

    console.log(`  📥 Downloaded voice (${(audioBuffer.length / 1024).toFixed(1)} KB)`);

    // Step 2: Transcribe with Groq Whisper
    const transcript = await transcribeVoice(audioBuffer);
    console.log(`  📝 Transcript: "${transcript}"`);
    logActivity("message", "inbound", `[Transcribed] ${transcript}`, { type: "voice-transcript" });

    if (!transcript) {
      await ctx.reply("I couldn't understand the voice message. Could you try again?");
      return;
    }

    // Step 3: Run the agent with the transcribed text
    await ctx.replyWithChatAction("typing");
    const agentResponse = await runAgent(transcript);
    logActivity("message", "outbound", agentResponse, { type: "text+voice" });
    logConversation(`[Voice] ${transcript}`, agentResponse);

    // Step 4: Send text response
    await sendTextResponse(ctx, agentResponse);

    // Step 5: Synthesize and send voice response
    await ctx.replyWithChatAction("record_voice");
    const voiceBuffer = await synthesizeSpeech(agentResponse);
    await ctx.replyWithVoice(new InputFile(voiceBuffer, "response.ogg"));

    console.log(`  📤 Voice + text response sent`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`  ❌ Voice error: ${message}`);
    logActivity("error", "internal", `Voice error: ${message}`);
    await ctx.reply("Sorry, I had trouble processing your voice message. Please try again.");
  }
});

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
