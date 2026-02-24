import { commsHub } from "../comms/hub.js";
import type { BaseChannel, OutboundMessage } from "../comms/types.js";

export class WebChatChannel implements BaseChannel {
  public id = "default-web";
  public type = "web" as const;
  public name = "Web Chat (API)";
  public isEnabled = true;

  public async initialize(): Promise<void> {
    console.log(`  🌐 Web Chat channel ready via secure API.`);
  }

  public async sendMessage(outbound: OutboundMessage): Promise<boolean> {
    // For Web Chat, we don't 'push' messages back via a standard protocol.
    // Instead, the client (dashboard/app) polls for updates or we use SSE/WebSockets.
    // For this implementation, the Web Chat uses the Hub's `handleIncoming` 
    // and receives the response directly in the API call.
    console.log(`  🌐 Web Chat message route: ${outbound.content.slice(0, 50)}...`);
    return true; 
  }
}
