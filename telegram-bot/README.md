# Telegram Bot Setup

Bot: `@Kimisrijanbot`

This file keeps the Telegram bot setup separate from the LINE plugin files.
Do not store the real Telegram bot token in this repository.

## Current OpenClaw Setup

- Channel: `telegram`
- Bot username: `@Kimisrijanbot`
- DM policy: `pairing`
- Group messages: require bot mention
- Primary model: `nvidia/meta/llama-3.3-70b-instruct`

## Configure Token

Use a fresh token from `@BotFather` and keep it out of git:

```bash
openclaw config set channels.telegram.botToken "YOUR_TELEGRAM_BOT_TOKEN"
openclaw config set channels.telegram.dmPolicy pairing
openclaw config set 'channels.telegram.groups.*.requireMention' true
openclaw config set channels.telegram.enabled true
openclaw gateway restart
```

## Approve A User

When a new Telegram user messages the bot, OpenClaw will send a pairing code.
Approve it from the terminal:

```bash
openclaw pairing approve telegram PAIRING_CODE
```

Check pending requests:

```bash
openclaw pairing list telegram
```

## Check Status

```bash
openclaw gateway status
openclaw channels status --probe
openclaw channels logs --channel telegram --lines 50
```

Expected healthy status:

```text
Telegram default: enabled, configured, running, mode:polling, bot:@Kimisrijanbot, token:config, works
```

## Cloud Deployment (VPS + Docker)

To run the bot 24/7 on a cloud server, switch from **polling** to **webhook** mode.

### 1. Prerequisites

- A VPS (Hetzner, DigitalOcean, AWS, etc.) with Ubuntu 22.04+
- A domain name (or subdomain) pointing to your VPS IP
- Docker + Docker Compose installed on the VPS

### 2. Prepare config

Copy your local `~/.openclaw/openclaw.json` to the VPS, then **add** these fields to `channels.telegram`:

```json
{
  "channels": {
    "telegram": {
      "botToken": "__OPENCLAW_REDACTED__",
      "enabled": true,
      "webhookUrl": "https://YOUR-DOMAIN.COM/telegram-webhook",
      "webhookSecret": "your-random-secret-min-16-chars",
      "dmPolicy": "pairing",
      "groups": {
        "*": {
          "requireMention": true
        }
      }
    }
  }
}
```

**Important:**
- `webhookUrl` must be a public **HTTPS** URL
- `webhookSecret` is **required** when using `webhookUrl`
- OpenClaw listens on `/telegram-webhook` by default (configurable via `webhookPath`)
- Also set `gateway.bind` to `"lan"` so the gateway accepts external connections

### 3. Deploy

On the VPS:

```bash
# 1. Clone or copy this project
git clone <your-repo> /opt/openclaw-bot
cd /opt/openclaw-bot

# 2. Copy your OpenClaw config into the data directory
mkdir -p deploy/openclaw-data
cp ~/.openclaw/openclaw.json deploy/openclaw-data/

# 3. Set your domain
export DOMAIN=bot.yourdomain.com

# 4. Start
cd deploy
docker compose up -d
```

Caddy will automatically obtain Let's Encrypt certificates for HTTPS.

### 4. Verify

```bash
# Check gateway health
curl https://$DOMAIN/healthz

# Check Telegram channel status
docker compose exec openclaw openclaw channels status --probe
```

Expected output:
```text
Telegram default: enabled, configured, running, mode:webhook, bot:@Kimisrijanbot, token:config, works
```

### 5. Update LINE webhook (if using LINE too)

If you also use the LINE channel, update its webhook URL in the [LINE Developers Console](https://developers.line.biz/console/) to:

```
https://YOUR-DOMAIN.COM/line/webhook
```

### Files in this repo

- `deploy/Dockerfile` — OpenClaw gateway container
- `deploy/docker-compose.yml` — OpenClaw + Caddy reverse proxy
- `deploy/Caddyfile` — Auto HTTPS with Let's Encrypt
- `deploy/openclaw.cloud.json` — Example cloud config with webhook settings

---

## Troubleshooting

If replies are slow:

- Check that the active model is cloud, not local Ollama:
  ```bash
  openclaw status
  ```
- If an old local session is still active, start a fresh session after switching model.

If messages are unreliable:

- Look for `getUpdates conflict` in Telegram logs.
- That means another process is polling the same token.
- Rotate the token in `@BotFather`, update OpenClaw, then restart the gateway.

If the bot asks setup questions:

- OpenClaw is still reading `BOOTSTRAP.md`.
- Complete the bootstrap flow once, or remove the bootstrap file after identity setup is done.
