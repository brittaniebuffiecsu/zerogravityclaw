import { Client, GatewayIntentBits, Partials, TextChannel } from "discord.js";
import { commsHub } from "../comms/hub.js";
import type { BaseChannel, OutboundMessage } from "../comms/types.js";

export class DiscordChannel implements BaseChannel {
  public id = "default-discord";
  public type = "discord" as const;
  public name = "Discord Bot";
  public isEnabled = Boolean(process.env.DISCORD_TOKEN);

  private client?: Client;

  public async initialize(): Promise<void> {
    if (!this.isEnabled) return;

    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages,
      ],
      partials: [Partials.Channel],
    });

    this.client.on("messageCreate", async (message) => {
      if (message.author.bot) return;

      // Security check: Only respond to allowed users
      const isAllowed = process.env.DISCORD_ALLOWED_USERS?.split(",").includes(message.author.id);
      if (process.env.DISCORD_ALLOWED_USERS && !isAllowed) return;

      await commsHub.handleIncoming({
        channelId: this.id,
        channelType: this.type,
        chatId: message.channelId,
        userId: message.author.id,
        userName: message.author.tag,
        content: message.content,
        metadata: { guildId: message.guildId },
      });
    });

    await this.client.login(process.env.DISCORD_TOKEN);
    console.log(`  🎮 Discord bot logged in as ${this.client.user?.tag}`);
  }

  public async sendMessage(outbound: OutboundMessage): Promise<boolean> {
    if (!this.client) return false;

    try {
      let chatId = String(outbound.chatId);
      if (chatId === "0") {
        chatId = process.env.DISCORD_ADMIN_CHANNEL_ID || "";
      }

      const channel = await this.client.channels.fetch(chatId);
      if (channel && channel.isTextBased()) {
        await (channel as TextChannel).send(outbound.content);
        return true;
      }
      return false;
    } catch (error) {
      console.error(`❌ Discord send error:`, error);
      return false;
    }
  }

  public async stop(): Promise<void> {
    await this.client?.destroy();
  }
}
