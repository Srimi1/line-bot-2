import { loadConfig } from "./config.js";
import { PairingStore } from "./pairing.js";
import { LineApiClient } from "./client.js";
import { createLineChannel } from "./channel.js";
import { createWebhookHandler } from "./webhook.js";
import type { OpenClawPluginApi } from "./types.js";

const PLUGIN_ID = "line";
const PLUGIN_NAME = "LINE Channel";

export default {
  id: PLUGIN_ID,
  name: PLUGIN_NAME,

  register(api: OpenClawPluginApi): void {
    const rawConfig = api.getConfig<Record<string, unknown>>();
    const config = loadConfig(rawConfig, api.logger);

    const client = new LineApiClient(config.channelAccessToken, api.logger);
    const store = new PairingStore(config.pairingStatePath || "./data/pairings.json", api.logger);
    const channel = createLineChannel(config, client, store, api.logger);
    const webhookHandler = createWebhookHandler(channel, config, store, api.logger);

    api.registerChannel(channel);

    api.registerHttpRoute({
      path: config.webhookPath || "/line/webhook",
      method: "post",
      handler: webhookHandler as unknown as (req: unknown, res: unknown) => Promise<void>,
    });

    api.registerCli((registrar: import("./types.js").CliRegistrar) => {
      registrar
        .command("line pairing list", "List approved LINE pairings")
        .action(() => {
          const list = store.list();
          if (list.length === 0) {
            console.log("No approved LINE pairings.");
          } else {
            console.log("Approved LINE pairings:");
            list.forEach((id) => console.log(`  - ${id}`));
          }
        });

      registrar
        .command("line pairing approve", "Approve a LINE user/group/room ID")
        .argument("id", "LINE ID to approve (U... / C... / R...)")
        .action((args: Record<string, string>) => {
          const id = args.id;
          if (!id) {
            console.error("Usage: openclaw line pairing approve <ID>");
            process.exit(1);
          }
          store.approve(id);
          console.log(`Approved ${id}`);
        });

      registrar
        .command("line pairing revoke", "Revoke an approved LINE pairing")
        .argument("id", "LINE ID to revoke")
        .action((args: Record<string, string>) => {
          const id = args.id;
          if (!id) {
            console.error("Usage: openclaw line pairing revoke <ID>");
            process.exit(1);
          }
          store.revoke(id);
          console.log(`Revoked ${id}`);
        });
    });

    api.logger.info("[line] Plugin registered — webhook at POST /line/webhook");
  },
};
