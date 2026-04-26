import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { DmPolicy, Logger, WebhookEvent } from "./types.js";

interface PairingState {
  approved: string[];
}

export class PairingStore {
  private state: PairingState;

  constructor(
    private readonly path: string,
    private readonly logger: Logger
  ) {
    this.state = this.load();
  }

  private load(): PairingState {
    if (!existsSync(this.path)) {
      return { approved: [] };
    }
    try {
      const raw = readFileSync(this.path, "utf-8");
      const parsed = JSON.parse(raw) as Partial<PairingState>;
      return { approved: Array.isArray(parsed.approved) ? parsed.approved : [] };
    } catch {
      this.logger.warn("[line] Failed to load pairing state, starting fresh", {
        path: this.path,
      });
      return { approved: [] };
    }
  }

  private save(): void {
    try {
      const dir = dirname(this.path);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      writeFileSync(this.path, JSON.stringify(this.state, null, 2), "utf-8");
    } catch (err) {
      this.logger.error("[line] Failed to save pairing state", {
        path: this.path,
        error: String(err),
      });
    }
  }

  isApproved(id: string): boolean {
    return this.state.approved.includes(id);
  }

  approve(id: string): void {
    if (!this.state.approved.includes(id)) {
      this.state.approved.push(id);
      this.save();
      this.logger.info(`[line] Approved pairing for ${id}`);
    }
  }

  revoke(id: string): void {
    const idx = this.state.approved.indexOf(id);
    if (idx !== -1) {
      this.state.approved.splice(idx, 1);
      this.save();
      this.logger.info(`[line] Revoked pairing for ${id}`);
    }
  }

  list(): string[] {
    return [...this.state.approved];
  }
}

export function extractSourceId(event: WebhookEvent): string | null {
  if ("source" in event && event.source) {
    const s = event.source as Record<string, string>;
    return s.userId || s.groupId || s.roomId || null;
  }
  return null;
}

export function inferChatType(event: WebhookEvent): "direct" | "group" | "room" {
  const source = (event as Record<string, unknown>).source as
    | Record<string, string>
    | undefined;
  if (!source) return "direct";
  if (source.type === "group" || source.groupId) return "group";
  if (source.type === "room" || source.roomId) return "room";
  return "direct";
}

export function shouldProcessEvent(
  event: WebhookEvent,
  policy: DmPolicy,
  allowedIds: string[] | undefined,
  store: PairingStore,
  logger: Logger
): boolean {
  const sourceId = extractSourceId(event);
  if (!sourceId) {
    logger.warn("[line] Event without source ID, skipping");
    return false;
  }

  if (policy === "open") return true;
  if (policy === "allowlist") {
    const list = allowedIds || [];
    const ok = list.includes(sourceId);
    if (!ok) {
      logger.warn(`[line] Source ${sourceId} not in allowlist, skipping`);
    }
    return ok;
  }

  // pairing
  if (store.isApproved(sourceId)) return true;

  // Auto-approve non-DM sources (groups/rooms) if they mention the bot? 
  // For now, keep it strict: groups also need approval under pairing policy.
  logger.info(`[line] Source ${sourceId} requires pairing approval`);
  return false;
}
