# OpenClaw Gateway — Cloud Deployment
# Builds a container with the openclaw CLI pre-installed.

FROM node:20-slim

# Install curl for healthchecks + openclaw globally
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && \
    rm -rf /var/lib/apt/lists/* && \
    npm install -g openclaw@latest

# Create data directories
RUN mkdir -p /home/node/.openclaw /home/node/.openclaw/workspace && \
    chown -R node:node /home/node

USER node

# Default gateway port
EXPOSE 18789

# Run the gateway in foreground (required for Docker)
CMD ["openclaw", "gateway", "run"]
