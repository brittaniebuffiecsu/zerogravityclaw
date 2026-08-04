import { runAgent } from "../agent.js";
import { logActivity } from "../dashboard/activity-log.js";
import type { BaseChannel, IncomingMessage, OutboundMessage } from "./types.js";
import { errorMessage, logError } from "../errors.js";

export class CommunicationHub {
  private channels: Map<string, BaseChannel> = new Map();
  private static instance: CommunicationHub;

  private constructor() {}

  public static getInstance(): CommunicationHub {
    if (!CommunicationHub.instance) {
      CommunicationHub.instance = new CommunicationHub();
    }
    return CommunicationHub.instance;
  }

  public registerChannel(channel: BaseChannel): void {
    console.log(`📡 Registering channel: ${channel.name} (${channel.id})`);
    this.channels.set(channel.id, channel);
  }

  public async initialize(): Promise<void> {
    console.log("🚀 Initializing Communication Hub...");
    for (const channel of this.channels.values()) {
      if (channel.isEnabled) {
        try {
          await channel.initialize();
          console.log(`  ✅ Channel Ready: ${channel.name}`);
        } catch (error) {
          console.error(`  ❌ Failed to initialize ${channel.name}:`, error);
        }
      } else {
        console.log(`  💤 Channel Disabled: ${channel.name}`);
      }
    }
  }

  public async handleIncoming(message: IncomingMessage): Promise<void> {
    logActivity("message", "inbound", message.content, {
      channel: message.channelType,
      id: message.channelId,
      user: message.userName || message.userId,
    });

    try {
      // Process through the central agent
      const response = await runAgent(message.content);

      // Route response back to the same channel/chat
      await this.sendResponse({
        channelId: message.channelId,
        chatId: message.chatId,
        content: response,
      });
    } catch (error) {
      console.error(`💥 Hub error processing message from ${message.channelId}:`, error);
      const raw = String((error as any)?.message || error || "");
      const quotaError = /rate[_\s-]?limit|tokens per day|TPD|quota/i.test(raw);
      const fallbackMessage = quotaError
        ? "⚠️ I’m rate-limited right now. I’m auto-switching to the strongest free fallback model and stabilizing. Please retry in about 1-2 minutes."
        : "⚠️ I encountered an error processing your request. Please try again later.";
      const delivered = await this.sendResponse({
        channelId: message.channelId,
        chatId: message.chatId,
        content: fallbackMessage,
      });
      if (!delivered) {
        console.error(`💥 Hub could not deliver the error notice to ${message.channelId}.`);
      }
    }
  }

  public async sendResponse(outbound: OutboundMessage): Promise<boolean> {
    const channel = this.channels.get(outbound.channelId);
    if (!channel) {
      console.error(`❌ Cannot send response: Channel ${outbound.channelId} not found.`);
      return false;
    }

    if (!channel.isEnabled) {
      console.error(`❌ Cannot send response: Channel ${channel.name} is disabled.`);
      return false;
    }

    try {
      return await channel.sendMessage(outbound);
    } catch (error) {
      console.error(`❌ Failed to send message via ${channel.name}:`, error);
      return false;
    }
  }

  public async broadcast(content: string): Promise<void> {
    console.log(`📢 Broadcasting message to all active channels...`);
    for (const channel of this.channels.values()) {
      if (channel.isEnabled) {
        // This is a simplified broadcast. In reality, we'd need a list of 'active chats' or a 'primary admin chat'.
        // For now, we rely on channels knowing their default admin chat.
        // We'll pass a null or 0 chatId and let the channel decide.
        await this.sendResponse({
          channelId: channel.id,
          chatId: 0, 
          content,
        }).catch((error) =>
          logError("comms-hub", `Broadcast to ${channel.name} failed: ${errorMessage(error)}`),
        );
      }
    }
  }
}

export const commsHub = CommunicationHub.getInstance();
