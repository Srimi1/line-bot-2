import type {
  Logger,
  LineConfig,
  InboundMessage,
  OutboundMessage,
  Channel,
} from "./types.js";
import type { LineApiClient } from "./client.js";
import type { PairingStore } from "./pairing.js";

export function createLineChannel(
  config: LineConfig,
  client: LineApiClient,
  store: PairingStore,
  logger: Logger
): Channel {
  return {
    id: "line",
    name: "LINE",

    async handleInbound(message: InboundMessage): Promise<void> {
      logger.info(`[line] Inbound message from ${message.sourceId}`, {
        chatType: message.chatType,
        text: message.text?.slice(0, 100),
      });

      // TODO: Integrate with OpenClaw agent dispatcher.
      // In a real implementation, this would call the OpenClaw core to
      // process the message and generate a response.
      //
      // Example pseudo-flow:
      //   const response = await agent.turn({
      //     channel: "line",
      //     userId: message.sourceId,
      //     message: message.text,
      //   });
      //   if (response) {
      //     await this.sendMessage({
      //       targetId: message.sourceId,
      //       text: response,
      //       replyToken: message.replyToken,
      //     });
      //   }
      //
      // For now, echo back a placeholder so the webhook can be tested end-to-end.
      if (message.text && message.text.startsWith("/echo ")) {
        await this.sendMessage({
          targetId: message.sourceId,
          text: message.text.slice(6),
          replyToken: message.replyToken,
        });
      }
    },

    async sendMessage(message: OutboundMessage): Promise<void> {
      logger.debug(`[line] Outbound message to ${message.targetId}`, {
        textLength: message.text.length,
        usesReply: !!message.replyToken,
      });

      const lineMessage = { type: "text" as const, text: message.text };

      if (message.replyToken) {
        await client.replyMessage(message.replyToken, [lineMessage]);
      } else {
        await client.pushMessage(message.targetId, [lineMessage]);
      }
    },

    resolveTarget(raw: string): { id: string; chatType: string } | null {
      const normalized = raw.trim();

      // User ID: U + 32 hex chars
      if (/^U[0-9a-fA-F]{32}$/.test(normalized)) {
        return { id: normalized, chatType: "direct" };
      }
      // Group ID: C + 32 hex chars
      if (/^C[0-9a-fA-F]{32}$/.test(normalized)) {
        return { id: normalized, chatType: "group" };
      }
      // Room ID: R + 32 hex chars
      if (/^R[0-9a-fA-F]{32}$/.test(normalized)) {
        return { id: normalized, chatType: "room" };
      }

      return null;
    },
  };
}
