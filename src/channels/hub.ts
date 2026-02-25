import { commsHub } from "../comms/hub.js";
import type { BaseChannel, OutboundMessage } from "../comms/types.js";
import type { WebSocket } from "ws";

export class HubChannel implements BaseChannel {
  public id = "default-hub";
  public type = "web" as const;
  public name = "Gravity Hub (Real-time)";
  public isEnabled = true;

  private activeConnections: Set<WebSocket> = new Set();

  public async initialize(): Promise<void> {
    console.log(`  🚀 Gravity Hub Channel initialized. Listening for WebSocket peers.`);
  }

  /**
   * Register an active WebSocket connection from the dashboard server.
   */
  public registerSocket(ws: WebSocket): void {
    this.activeConnections.add(ws);
    ws.on("close", () => {
      this.activeConnections.delete(ws);
    });
  }

  /**
   * Broadcast an outbound message to all connected Hub clients.
   */
  public async sendMessage(outbound: OutboundMessage): Promise<boolean> {
    const payload = JSON.stringify({
      type: "agent_message",
      data: {
        channelId: outbound.channelId,
        chatId: outbound.chatId,
        message: outbound.content,
        timestamp: new Date().toISOString()
      }
    });

    let sentCount = 0;
    for (const ws of this.activeConnections) {
      if (ws.readyState === 1) { // OPEN
        ws.send(payload);
        sentCount++;
      }
    }

    return sentCount > 0;
  }

  /**
   * Handle an incoming message from a WebSocket client.
   * This bridges the WebSocket event into the unified Hub.
   */
  public async handleIncoming(ws: WebSocket, content: string, userId: string = "web-user"): Promise<void> {
    // Ensure this connection is registered for replies
    this.registerSocket(ws);

    await commsHub.handleIncoming({
      channelId: this.id,
      channelType: this.type,
      chatId: "broadcast", // Hub messages are usually broadcast to all peers
      userId,
      userName: "Hub Agent",
      content,
    });
  }
}

export const hubChannel = new HubChannel();
