# @openclaw/line — LINE Channel Plugin

> **ABANDONED** — This project did not reach a working state and has been archived for reference only. The agent dispatcher integration was never completed (see `src/channel.ts` TODO). Not maintained. Do not use in production.

OpenClaw channel plugin for the [LINE Messaging API](https://developers.line.biz/en/docs/messaging-api/). Connects a LINE Messaging API channel to an OpenClaw gateway so LINE users can interact with an AI agent.

---

## What Works / What Doesn't

| Feature | Status |
|---|---|
| Webhook signature validation (HMAC-SHA256) | Working |
| DM policy enforcement (pairing / open / allowlist) | Working |
| Pairing store (approve/revoke LINE IDs) | Working |
| LINE Reply API + Push API | Working |
| Event routing (message, follow, join, leave, unfollow) | Working |
| `/echo` command (test only) | Working |
| **Agent dispatcher integration** | **Not implemented** |

The bot receives LINE messages and passes them through the policy/pairing layer, but never routes them to an OpenClaw AI agent — `handleInbound` in `src/channel.ts` has only a placeholder TODO and a `/echo` stub.

---

## Architecture

```
LINE Platform
     │  HTTPS POST + X-Line-Signature header
     ▼
Webhook Handler (src/webhook.ts)
     │  HMAC-SHA256 verify → 401 if invalid
     │  Parse JSON payload
     │  Extract sourceId (userId / groupId / roomId)
     │  Policy check (open / allowlist / pairing)
     ▼
Channel (src/channel.ts)
     │  handleInbound()  ← TODO: agent dispatcher goes here
     │  sendMessage()    → replyMessage() or pushMessage()
     ▼
LINE API Client (src/client.ts)
     │  POST https://api.line.me/v2/bot/message/reply  (max 5 msgs)
     │  POST https://api.line.me/v2/bot/message/push
```

```
Pairing Store (src/pairing.ts)
     │  persists approved IDs to ./data/pairings.json
     │  auto-revokes on unfollow / leave events
     ▼
CLI Commands (src/index.ts)
     openclaw line pairing list
     openclaw line pairing approve <ID>
     openclaw line pairing revoke <ID>
```

---

## Project Structure

```
├── src/
│   ├── index.ts           # Plugin entry — registers channel, HTTP route, CLI
│   ├── channel.ts         # Channel impl — inbound/outbound message handling
│   ├── webhook.ts         # HTTP handler — signature verify, event dispatch
│   ├── client.ts          # LINE Messaging API client (reply + push + getProfile)
│   ├── pairing.ts         # PairingStore + policy logic (shouldProcessEvent)
│   ├── config.ts          # Config loader — env vars merged with openclaw.json config
│   ├── types.ts           # TypeScript types for plugin, channel, LINE events
│   └── test/
│       └── webhook.test.ts
├── scripts/
│   └── test-webhook.sh    # Send a signed test payload to local webhook
├── telegram-bot/
│   ├── README.md          # Telegram bot setup (separate OpenClaw channel)
│   └── deploy/
│       ├── Dockerfile
│       ├── docker-compose.yml   # OpenClaw + Caddy reverse proxy
│       ├── Caddyfile            # Auto HTTPS via Let's Encrypt
│       └── openclaw.cloud.json  # Example cloud/webhook config (placeholders only)
├── package.json
├── tsconfig.json
├── .env.example           # Copy to .env — never commit the real .env
└── openclaw.example.json  # Copy to openclaw.json — never commit the real one
```

---

## Prerequisites

- Node.js >= 18
- OpenClaw gateway installed
- A LINE Messaging API channel — **Channel access token** and **Channel secret** from the [LINE Developers Console](https://developers.line.biz/console/)
- A public HTTPS URL for the webhook (LINE rejects plain HTTP)

---

## Setup

### 1. Install & build

```bash
npm install
npm run build
```

### 2. Configure credentials

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
LINE_CHANNEL_ACCESS_TOKEN=your_channel_access_token
LINE_CHANNEL_SECRET=your_channel_secret
LINE_DM_POLICY=pairing
LINE_WEBHOOK_PATH=/line/webhook
```

Or configure via `openclaw.json` — copy `openclaw.example.json` and fill in real values (never commit this file):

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
          "dmPolicy": "pairing",
          "webhookPath": "/line/webhook"
        }
      }
    }
  },
  "channels": {
    "line": { "enabled": true }
  }
}
```

### 3. Register the plugin with OpenClaw

**Option A — Symlink into extensions:**

```bash
mkdir -p ~/.openclaw/extensions
ln -s "$(pwd)" ~/.openclaw/extensions/line
```

**Option B — Add the path to `~/.openclaw/openclaw.json`** as shown in the config block above.

### 4. Set LINE webhook URL

In the [LINE Developers Console](https://developers.line.biz/console/):

1. Open your Messaging API channel.
2. Set **Webhook URL** to `https://your-host/line/webhook`
3. Enable **Use webhook**.
4. Disable auto-reply if you want the bot to handle all responses.

### 5. Restart the gateway

```bash
openclaw gateway restart
```

### 6. Approve a user (pairing mode)

When a LINE user messages the bot under `pairing` policy, they are silently dropped until approved:

```bash
openclaw line pairing list
openclaw line pairing approve U1234567890abcdef1234567890abcdef
```

---

## Configuration Reference

| Key | Env Var | Default | Description |
|---|---|---|---|
| `channelAccessToken` | `LINE_CHANNEL_ACCESS_TOKEN` | required | LINE channel access token |
| `channelSecret` | `LINE_CHANNEL_SECRET` | required | LINE channel secret |
| `dmPolicy` | `LINE_DM_POLICY` | `pairing` | `pairing` · `open` · `allowlist` |
| `allowedIds` | `LINE_ALLOWED_IDS` | — | Comma-separated IDs for `allowlist` mode |
| `pairingStatePath` | `LINE_PAIRING_STATE_PATH` | `./data/pairings.json` | JSON file for persisting approved IDs |
| `webhookPath` | `LINE_WEBHOOK_PATH` | `/line/webhook` | HTTP route for LINE webhook |

### DM Policy modes

| Mode | Behaviour |
|---|---|
| `pairing` | Only pre-approved IDs interact. Approve via CLI. Groups also need approval. |
| `open` | Any LINE user/group can send messages. |
| `allowlist` | Only IDs listed in `allowedIds` are accepted. |

---

## CLI Commands

```bash
openclaw line pairing list                                        # list approved IDs
openclaw line pairing approve U1234567890abcdef1234567890abcdef  # approve user
openclaw line pairing revoke  U1234567890abcdef1234567890abcdef  # revoke user
```

LINE ID prefixes: `U...` = user · `C...` = group · `R...` = room

---

## Event Handling

| Event type | Behaviour |
|---|---|
| `message` | Policy check → `channel.handleInbound()` |
| `follow` | Logged only |
| `join` | Logged only |
| `unfollow` | Pairing auto-revoked |
| `leave` | Pairing auto-revoked |

Non-text message types (image, video, sticker, etc.) are forwarded as `[image]`, `[video]`, etc.

---

## Local Development

```bash
npm run dev          # TypeScript watch mode
npm run build        # compile to dist/
npm test             # run tests (requires build first)
npm run typecheck    # type-check without emitting
```

Send a locally signed test webhook payload:

```bash
chmod +x scripts/test-webhook.sh
./scripts/test-webhook.sh YOUR_CHANNEL_SECRET http://localhost:18789/line/webhook
```

The script generates a valid `X-Line-Signature` and posts a `/echo Hello` message event.

---

## Cloud Deployment

See [`telegram-bot/deploy/`](./telegram-bot/deploy/) for a Docker Compose setup running OpenClaw behind Caddy (automatic HTTPS via Let's Encrypt). Supports both LINE and Telegram channels simultaneously.

---

## Security Notes

- Webhook signature verified on every request — invalid `X-Line-Signature` returns `401`.
- Never commit real tokens. `.env` and `openclaw.json` are in `.gitignore`.
- Default DM policy is `pairing` — unknown senders are silently dropped until approved.
- LINE requires HTTPS for webhook URLs.

---

## License

MIT
