#!/usr/bin/env bash
# Test the LINE webhook endpoint locally with a correctly-signed payload.
# Usage: ./scripts/test-webhook.sh <CHANNEL_SECRET> [URL]

set -euo pipefail

SECRET="${1:-}"
URL="${2:-http://localhost:18789/line/webhook}"

if [[ -z "$SECRET" ]]; then
  echo "Usage: $0 <CHANNEL_SECRET> [URL]"
  echo "Example: $0 mysecret http://localhost:18789/line/webhook"
  exit 1
fi

BODY='{"events":[{"type":"message","timestamp":1234567890123,"source":{"type":"user","userId":"Udeadbeefdeadbeefdeadbeefdeadbeef"},"message":{"type":"text","text":"/echo Hello from test"},"replyToken":"test-reply-token"}]}'

# Generate HMAC-SHA256 signature
SIGNATURE=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | sed 's/^.* //')

echo "→ POST $URL"
echo "→ X-Line-Signature: $SIGNATURE"
echo "→ Body: $BODY"
echo ""

curl -s -X POST "$URL" \
  -H "Content-Type: application/json" \
  -H "X-Line-Signature: $SIGNATURE" \
  -d "$BODY" \
  -w "\nHTTP %{http_code}\n"
