import type { Logger, LineMessage } from "./types.js";

const LINE_API_BASE = "https://api.line.me/v2/bot";

export class LineApiClient {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly token: string,
    private readonly logger: Logger
  ) {
    this.headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }

  async replyMessage(replyToken: string, messages: LineMessage[]): Promise<void> {
    if (!replyToken) {
      this.logger.warn("[line] replyMessage called without replyToken");
      return;
    }
    await this.post(`${LINE_API_BASE}/message/reply`, {
      replyToken,
      messages: messages.slice(0, 5), // LINE allows max 5 messages per reply
    });
  }

  async pushMessage(to: string, messages: LineMessage[]): Promise<void> {
    await this.post(`${LINE_API_BASE}/message/push`, {
      to,
      messages: messages.slice(0, 5),
    });
  }

  async getProfile(userId: string): Promise<{ displayName: string; pictureUrl?: string; statusMessage?: string } | null> {
    try {
      const res = await fetch(`${LINE_API_BASE}/profile/${userId}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      if (!res.ok) {
        this.logger.warn(`[line] getProfile failed: ${res.status}`);
        return null;
      }
      return (await res.json()) as { displayName: string; pictureUrl?: string; statusMessage?: string };
    } catch (err) {
      this.logger.error("[line] getProfile exception", { error: String(err) });
      return null;
    }
  }

  private async post(url: string, body: unknown): Promise<void> {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: this.headers,
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "<no body>");
        this.logger.error(`[line] LINE API error ${res.status}: ${text}`, {
          url,
        });
        throw new Error(`LINE API ${res.status}: ${text}`);
      }
    } catch (err) {
      this.logger.error("[line] Failed to call LINE API", {
        url,
        error: String(err),
      });
      throw err;
    }
  }
}
