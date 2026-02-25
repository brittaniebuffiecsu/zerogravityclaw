import { bot } from "../bot.js";
import { config } from "../config.js";
import { commsHub } from "../comms/hub.js";
import { transcribeVoice, synthesizeSpeech } from "../speech.js";
import { getSettings } from "../dashboard/settings.js";
import { InputFile } from "grammy";
import type { BaseChannel, OutboundMessage } from "../comms/types.js";

export class TelegramChannel implements BaseChannel {
  public id = "default-telegram";
  public type = "telegram" as const;
  public name = "Telegram Bot";
  public isEnabled = process.env.GRAVITYCLAW_DISABLE_TELEGRAM !== "1";

  public async initialize(): Promise<void> {
    // ── Polished Text Handler ──
    bot.on("message:text", async (ctx) => {
      await commsHub.handleIncoming({
        channelId: this.id,
        channelType: this.type,
        chatId: ctx.chat.id,
        userId: ctx.from.id,
        userName: ctx.from.username || ctx.from.first_name,
        content: ctx.message.text,
        metadata: { messageId: ctx.message.message_id },
      });
    });

    // ── Polished Voice Handler ──
    bot.on("message:voice", async (ctx) => {
      try {
        const file = await ctx.getFile();
        const fileUrl = `https://api.telegram.org/file/bot${config.telegramBotToken}/${file.file_path}`;
        const response = await fetch(fileUrl);
        const audioBuffer = Buffer.from(await response.arrayBuffer());
        const transcript = await transcribeVoice(audioBuffer);

        if (transcript) {
          await commsHub.handleIncoming({
            channelId: this.id,
            channelType: this.type,
            chatId: ctx.chat.id,
            userId: ctx.from.id,
            userName: ctx.from.username || ctx.from.first_name,
            content: `[Voice Message] ${transcript}`,
            metadata: { duration: ctx.message.voice.duration },
          });
        }
      } catch (err) {
        console.error("  ⚠️ Telegram Voice transition failed:", err);
      }
    });
  }

  public async sendMessage(outbound: OutboundMessage): Promise<boolean> {
    const chatId = outbound.chatId === 0 ? config.allowedUserIds[0] : outbound.chatId;
    if (!chatId) return false;

    try {
      if (outbound.content.length <= 4096) {
        await bot.api.sendMessage(Number(chatId), outbound.content, {
          parse_mode: "Markdown",
        }).catch(async () => {
          await bot.api.sendMessage(Number(chatId), outbound.content);
        });
      } else {
        const chunks = this.splitMessage(outbound.content, 4096);
        for (const chunk of chunks) {
          await bot.api.sendMessage(Number(chatId), chunk, {
            parse_mode: "Markdown",
          }).catch(async () => {
            await bot.api.sendMessage(Number(chatId), chunk);
          });
        }
      }

      // Optional: Voice follow-up if enabled
      const settings = getSettings();
      if (settings.personality?.voice?.enabled) {
        const spokenText = outbound.content.replace(/\[[A-Z]+:[^\]]+\]/g, "").replace(/\*\*/g, "").replace(/\*/g, "");
        const voiceBuffer = await synthesizeSpeech(spokenText);
        await bot.api.sendVoice(Number(chatId), new InputFile(voiceBuffer, "response.mp3"));
      }
      
      return true;
    } catch (error) {
      console.error(`❌ Telegram send error:`, error);
      return false;
    }
  }

  private splitMessage(text: string, maxLength: number): string[] {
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

      chunks.push(remaining.slice(0, splitIndex).trim());
      remaining = remaining.slice(splitIndex).trimStart();
    }

    return chunks;
  }

  public async stop(): Promise<void> {
    await bot.stop();
  }
}

