# @openclaw/line — LINE Channel Plugin

> **ABANDONED** — This project did not work as intended and has been archived for reference only. Not maintained. Do not use in production.

OpenClaw channel plugin for the [LINE Messaging API](https://developers.line.biz/en/docs/messaging-api/).

## Features

- **Webhook verification** — HMAC-SHA256 signature validation via `@line/bot-sdk`
- **DM Policy control** — `pairing` (default), `open`, or `allowlist`
- **Pairing management** — CLI commands to list, approve, and revoke pairings
- **Multi-chat support** — Users (`U...`), Groups (`C...`), Rooms (`R...`)
- **Reply & Push APIs** — Uses reply token when available, falls back to push

## Project Structure

```
├── src/
│   ├── index.ts          # Plugin entry point
│   ├── channel.ts        # Channel implementation (inbound/outbound)
│   ├── webhook.ts        # Webhook HTTP handler
│   ├── client.ts         # LINE Messaging API client
│   ├── pairing.ts        # Pairing store & policy logic
│   ├── config.ts         # Config loader & validation
│   ├── types.ts          # TypeScript types
│   └── test/
│       └── webhook.test.ts
├── scripts/
│   └── test-webhook.sh   # Local webhook testing script
├── package.json
├── tsconfig.json
├── .env.example
├── openclaw.example.json
└── README.md
```

## Prerequisites

- Node.js >= 18
- OpenClaw gateway installed
- A LINE Messaging API channel (with **Channel access token** and **Channel secret**)
- A public HTTPS host for the webhook

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Build the plugin

```bash
npm run build
```

### 3. Configure OpenClaw to load the plugin

**Option A — Symlink into extensions:**

```bash
mkdir -p ~/.openclaw/extensions
ln -s "$(pwd)" ~/.openclaw/extensions/line
```

**Option B — Reference the path in `~/.openclaw/openclaw.json`:**

```json
{
  "plugins": {
    "load": {
      "paths": ["/path/to/line-bot-2"]
    },
    "entries": {
      "@openclaw/line": {
        "enabled": true,
        "config": {
          "channelAccessToken": "YOUR_TOKEN",
          "channelSecret": "YOUR_SECRET",
          "dmPolicy": "pairing"
        }
      }
    }
  }
}
```

### 4. Configure the LINE webhook

In the [LINE Developers Console](https://developers.line.biz/console/):

1. Open your Messaging API channel.
2. Set **Webhook URL** to:
   ```
   https://your-gateway-host/line/webhook
   ```
3. Turn **Use webhook** ON.
4. Disable auto-reply/Awesome if you want the bot to handle all responses.

### 5. Restart the OpenClaw gateway

```bash
openclaw gateway restart
```

### 6. Verify

Add your bot on LINE and send a message.

If `dmPolicy` is `pairing` (default), approve the user first:

```bash
openclaw pairing list line
openclaw pairing approve line <USER_ID>
```

Or use the plugin CLI:

```bash
openclaw line pairing list
openclaw line pairing approve Udeadbeefdeadbeefdeadbeefdeadbeef
```

## Configuration

| Key | Env Var | Default | Description |
|---|---|---|---|
| `channelAccessToken` | `LINE_CHANNEL_ACCESS_TOKEN` | — | LINE channel access token |
| `channelSecret` | `LINE_CHANNEL_SECRET` | — | LINE channel secret |
| `dmPolicy` | `LINE_DM_POLICY` | `pairing` | `pairing`, `open`, or `allowlist` |
| `allowedIds` | `LINE_ALLOWED_IDS` | — | Comma-separated IDs for `allowlist` mode |
| `pairingStatePath` | `LINE_PAIRING_STATE_PATH` | `./data/pairings.json` | Local pairing state file |

## Local Development

Watch mode:

```bash
npm run dev
```

Run tests:

```bash
npm run build
npm test
```

Test the webhook handler locally with a signed payload:

```bash
chmod +x scripts/test-webhook.sh
./scripts/test-webhook.sh YOUR_SECRET http://localhost:18789/line/webhook
```

## CLI Commands

| Command | Description |
|---|---|
| `openclaw line pairing list` | List all approved LINE IDs |
| `openclaw line pairing approve <ID>` | Approve a user/group/room ID |
| `openclaw line pairing revoke <ID>` | Revoke an approved ID |

## Security Notes

- **Always use HTTPS** for the webhook endpoint. LINE rejects HTTP URLs.
- **Never commit tokens or secrets.** Use `.env` or OpenClaw config outside version control.
- **Default DM policy is `pairing`.** Unknown users cannot interact with the agent until explicitly approved.
- **Signature verification is mandatory.** Requests with invalid `X-Line-Signature` are rejected with `401`.

## License

MIT
