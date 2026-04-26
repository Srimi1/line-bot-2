/**
 * Type definitions for the OpenClaw LINE channel plugin.
 */

import type {
  WebhookEvent,
  WebhookRequestBody,
  TextMessage,
  ImageMessage,
  VideoMessage,
  AudioMessage,
  LocationMessage,
  StickerMessage,
} from "@line/bot-sdk";

export { WebhookEvent, WebhookRequestBody };

export type LineMessage =
  | TextMessage
  | ImageMessage
  | VideoMessage
  | AudioMessage
  | LocationMessage
  | StickerMessage;

export type DmPolicy = "pairing" | "open" | "allowlist";

export interface LineConfig {
  /** Channel access token from LINE Developers Console */
  channelAccessToken: string;
  /** Channel secret from LINE Developers Console */
  channelSecret: string;
  /** DM policy for unknown users/groups */
  dmPolicy?: DmPolicy;
  /** Explicit allowlist of LINE IDs (used when dmPolicy is 'allowlist') */
  allowedIds?: string[];
  /** Path to local pairing state file */
  pairingStatePath?: string;
  /** Webhook route path (default: /line/webhook) */
  webhookPath?: string;
}

export interface LineChannelContext {
  /** LINE event that triggered this message */
  event: WebhookEvent;
  /** Raw reply token (if available) — used for immediate replies */
  replyToken?: string;
  /** Source ID (userId, groupId, or roomId) */
  sourceId: string;
  /** Chat type inferred from the event source */
  chatType: "direct" | "group" | "room";
}

export interface InboundMessage {
  id: string;
  sourceId: string;
  chatType: "direct" | "group" | "room";
  text?: string;
  rawEvent: WebhookEvent;
  replyToken?: string;
  timestamp: number;
}

export interface OutboundMessage {
  targetId: string;
  text: string;
  /** If provided, use reply API instead of push */
  replyToken?: string;
}

/** Minimal OpenClaw Plugin API surface we depend on */
export interface OpenClawPluginApi {
  getConfig<T = unknown>(): T;
  registerChannel(channel: Channel): void;
  registerHttpRoute(route: {
    path: string;
    method?: string;
    handler: (req: unknown, res: unknown) => void | Promise<void>;
  }): void;
  registerHook(
    event: string | string[],
    handler: (payload: unknown) => void | Promise<void>
  ): void;
  registerCli(callback: (registrar: CliRegistrar) => void): void;
  logger: Logger;
}

export interface Channel {
  id: string;
  name: string;
  handleInbound(message: InboundMessage): Promise<void>;
  sendMessage(message: OutboundMessage): Promise<void>;
  resolveTarget?(raw: string): { id: string; chatType: string } | null;
}

export interface CliRegistrar {
  command(cmd: string, description: string): CliCommandBuilder;
}

export interface CliCommandBuilder {
  argument(name: string, description: string): CliCommandBuilder;
  option(name: string, description: string, defaultValue?: string): CliCommandBuilder;
  action(handler: (args: Record<string, string>) => void | Promise<void>): void;
}

export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}
