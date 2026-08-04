import twilio from "twilio";
import type { BaseChannel, OutboundMessage } from "../comms/types.js";
import { commsHub } from "../comms/hub.js";

/**
 * Validates that an inbound webhook was actually signed by Twilio. Without a
 * configured auth token the webhook cannot be trusted at all, so it is rejected.
 */
export function verifyTwilioSignature(
  signature: string,
  url: string,
  params: Record<string, unknown>,
): boolean {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken || !signature) return false;
  return twilio.validateRequest(authToken, signature, url, (params || {}) as Record<string, string>);
}

export class WhatsAppChannel implements BaseChannel {
  public id = "default-whatsapp";
  public type = "whatsapp" as const;
  public name = "WhatsApp (Twilio)";
  public isEnabled = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);

  private client?: twilio.Twilio;

  public async initialize(): Promise<void> {
    if (!this.isEnabled) return;
    
    this.client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );

    // Note: Incoming messages for WhatsApp (Twilio) come via webhooks.
    // We'll need to mount a webhook handler in the dashboard server.
    // For now, this channel is ready for outbound.
  }

  public async sendMessage(outbound: OutboundMessage): Promise<boolean> {
    if (!this.client) return false;
    
    // Default chat ID for WhatsApp is usually "whatsapp:+123456789"
    // If chatId is 0, we use a default from env.
    let to = String(outbound.chatId);
    if (to === "0") {
      to = process.env.WHATSAPP_ADMIN_NUMBER || "";
    }

    if (!to.startsWith("whatsapp:")) {
      to = `whatsapp:${to}`;
    }

    try {
      await this.client.messages.create({
        from: `whatsapp:${process.env.TWILIO_PHONE_NUMBER}`,
        to,
        body: outbound.content,
      });
      return true;
    } catch (error) {
      console.error(`❌ WhatsApp send error:`, error);
      return false;
    }
  }

  // This will be called by the Express router when a webhook hits
  public async handleWebhook(payload: any): Promise<void> {
    await commsHub.handleIncoming({
      channelId: this.id,
      channelType: this.type,
      chatId: payload.From,
      userId: payload.From,
      userName: payload.ProfileName || payload.From,
      content: payload.Body,
      metadata: payload,
    });
  }
}
