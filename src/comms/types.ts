export type ChannelType = 'telegram' | 'whatsapp' | 'discord' | 'email' | 'web';

export interface IncomingMessage {
  channelId: string;
  channelType: ChannelType;
  chatId: string | number;
  userId: string | number;
  userName?: string;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface OutboundMessage {
  channelId: string;
  chatId: string | number;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface BaseChannel {
  id: string;
  type: ChannelType;
  name: string;
  isEnabled: boolean;
  
  initialize(): Promise<void>;
  sendMessage(outbound: OutboundMessage): Promise<boolean>;
  stop?(): Promise<void>;
}
