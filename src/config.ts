import type { LineConfig, Logger } from "./types.js";

const DEFAULT_PAIRING_STATE_PATH = "./data/pairings.json";

export function loadConfig(raw: unknown, logger: Logger): LineConfig {
  const env = process.env;

  const fromEnv: Partial<LineConfig> = {
    channelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN,
    channelSecret: env.LINE_CHANNEL_SECRET,
    dmPolicy: (env.LINE_DM_POLICY as LineConfig["dmPolicy"]) || "pairing",
    allowedIds: env.LINE_ALLOWED_IDS
      ? env.LINE_ALLOWED_IDS.split(",").map((s) => s.trim())
      : undefined,
    pairingStatePath: env.LINE_PAIRING_STATE_PATH || DEFAULT_PAIRING_STATE_PATH,
    webhookPath: env.LINE_WEBHOOK_PATH,
  };

  const fromObj =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const channelAccessToken =
    (fromObj.channelAccessToken as string | undefined) ||
    fromEnv.channelAccessToken;

  const channelSecret =
    (fromObj.channelSecret as string | undefined) || fromEnv.channelSecret;

  if (!channelAccessToken || !channelSecret) {
    throw new Error(
      "[line] Missing required config: channelAccessToken and/or channelSecret. " +
        "Set them in openclaw.json or via LINE_CHANNEL_ACCESS_TOKEN / LINE_CHANNEL_SECRET env vars."
    );
  }

  const config: LineConfig = {
    channelAccessToken,
    channelSecret,
    dmPolicy:
      (fromObj.dmPolicy as LineConfig["dmPolicy"]) ||
      fromEnv.dmPolicy ||
      "pairing",
    allowedIds:
      (fromObj.allowedIds as string[] | undefined) || fromEnv.allowedIds,
    pairingStatePath:
      (fromObj.pairingStatePath as string | undefined) ||
      fromEnv.pairingStatePath ||
      DEFAULT_PAIRING_STATE_PATH,
    webhookPath:
      (fromObj.webhookPath as string | undefined) ||
      fromEnv.webhookPath ||
      "/line/webhook",
  };

  logger.debug("[line] Config loaded", {
    dmPolicy: config.dmPolicy,
    pairingStatePath: config.pairingStatePath,
  });

  return config;
}
