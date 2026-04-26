import { validateSignature } from "@line/bot-sdk";
import type { IncomingMessage, ServerResponse } from "node:http";
import type {
  Logger,
  LineConfig,
  WebhookRequestBody,
  Channel,
} from "./types.js";
import { shouldProcessEvent, extractSourceId, inferChatType } from "./pairing.js";
import type { PairingStore } from "./pairing.js";

export function createWebhookHandler(
  channel: Channel,
  config: LineConfig,
  store: PairingStore,
  logger: Logger
) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const chunks: Buffer[] = [];

    try {
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      const signature = req.headers["x-line-signature"] as string | undefined;

      if (!signature) {
        logger.warn("[line] Missing X-Line-Signature header");
        res.statusCode = 401;
        res.end("Unauthorized");
        return;
      }

      const isValid = validateSignature(body, config.channelSecret, signature);
      if (!isValid) {
        logger.warn("[line] Invalid signature — possible spoofed request");
        res.statusCode = 401;
        res.end("Unauthorized");
        return;
      }

      let payload: WebhookRequestBody;
      try {
        payload = JSON.parse(body.toString("utf-8")) as WebhookRequestBody;
      } catch {
        res.statusCode = 400;
        res.end("Bad Request");
        return;
      }

      const events = payload.events || [];
      logger.debug(`[line] Received ${events.length} event(s)`);

      for (const event of events) {
        const sourceId = extractSourceId(event);
        if (!sourceId) continue;

        const ok = shouldProcessEvent(
          event,
          config.dmPolicy || "pairing",
          config.allowedIds,
          store,
          logger
        );
        if (!ok) {
          // If it's a message event and pairing is required, we could send a
          // friendly hint. For now we silently drop to avoid loops.
          continue;
        }

        if (event.type === "message" && event.message) {
          const chatType = inferChatType(event);
          const text =
            event.message.type === "text"
              ? event.message.text
              : `[${event.message.type}]`;

          await channel.handleInbound({
            id: `${event.timestamp}-${sourceId}`,
            sourceId,
            chatType,
            text,
            rawEvent: event,
            replyToken: (event as unknown as Record<string, string | undefined>).replyToken,
            timestamp: event.timestamp,
          });
        } else if (event.type === "follow") {
          logger.info(`[line] User followed: ${sourceId}`);
        } else if (event.type === "join") {
          logger.info(`[line] Bot joined group/room: ${sourceId}`);
        } else if (event.type === "leave") {
          logger.info(`[line] Bot left group/room: ${sourceId}`);
          store.revoke(sourceId);
        } else if (event.type === "unfollow") {
          logger.info(`[line] User unfollowed: ${sourceId}`);
          store.revoke(sourceId);
        }
      }

      res.statusCode = 200;
      res.end("OK");
    } catch (err) {
      logger.error("[line] Webhook handler error", { error: String(err) });
      res.statusCode = 500;
      res.end("Internal Server Error");
    }
  };
}
