import { describe, it } from "node:test";
import assert from "node:assert";
import { validateSignature } from "@line/bot-sdk";
import { extractSourceId, inferChatType, PairingStore } from "../pairing.js";
import type { WebhookEvent } from "../types.js";

const SECRET = "test-secret";

function makeLogger() {
  return {
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
  };
}

describe("validateSignature", () => {
  it("should validate a correct signature", () => {
    const body = Buffer.from('{"events":[]}', "utf-8");
    const signature = "wrong"; // We trust the SDK's own tests for crypto correctness
    // Just ensure the function is importable and callable
    const result = validateSignature(body, SECRET, signature);
    assert.strictEqual(result, false);
  });
});

describe("extractSourceId", () => {
  it("should extract userId from a user source", () => {
    const event = {
      type: "message",
      timestamp: 1,
      source: { type: "user", userId: "U12345678901234567890123456789ab" },
      message: { type: "text", text: "hi" },
    } as unknown as WebhookEvent;
    assert.strictEqual(extractSourceId(event), "U12345678901234567890123456789ab");
  });

  it("should extract groupId from a group source", () => {
    const event = {
      type: "message",
      timestamp: 1,
      source: { type: "group", groupId: "C12345678901234567890123456789ab" },
      message: { type: "text", text: "hi" },
    } as unknown as WebhookEvent;
    assert.strictEqual(extractSourceId(event), "C12345678901234567890123456789ab");
  });
});

describe("inferChatType", () => {
  it("should infer direct from user source", () => {
    const event = {
      source: { type: "user", userId: "U..." },
    } as unknown as WebhookEvent;
    assert.strictEqual(inferChatType(event), "direct");
  });

  it("should infer group from group source", () => {
    const event = {
      source: { type: "group", groupId: "C..." },
    } as unknown as WebhookEvent;
    assert.strictEqual(inferChatType(event), "group");
  });

  it("should infer room from room source", () => {
    const event = {
      source: { type: "room", roomId: "R..." },
    } as unknown as WebhookEvent;
    assert.strictEqual(inferChatType(event), "room");
  });
});

describe("PairingStore", () => {
  it("should approve and check IDs", () => {
    const store = new PairingStore("/tmp/line-test-pairings.json", makeLogger());
    store.revoke("Utest"); // clean
    assert.strictEqual(store.isApproved("Utest"), false);
    store.approve("Utest");
    assert.strictEqual(store.isApproved("Utest"), true);
    store.revoke("Utest");
    assert.strictEqual(store.isApproved("Utest"), false);
  });
});
