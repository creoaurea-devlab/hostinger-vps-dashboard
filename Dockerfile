# syntax=docker/dockerfile:1
# ═══════════════════════════════════════════════════════════════════════════
#  Hostinger VPS Dashboard — Production Docker Image
#  Official container for the open-source Hostinger VPS management dashboard.
#  Build:  docker build -t hostinger-vps-dashboard:latest .
#  Run:    docker run -p 8080:8080 --env-file configs/.env hostinger-vps-dashboard:latest
# ═══════════════════════════════════════════════════════════════════════════

# ── Stage 1: Builder ───────────────────────────────────────────────────────
FROM node:18-slim AS builder

WORKDIR /build

# Install native build tools required by better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy manifest first for efficient layer caching
COPY dashboard/package.json ./dashboard/

# Install production dependencies only
RUN cd dashboard && npm install --omit=dev --no-audit --no-fund

# Copy the rest of the application source
COPY . .

# ── Stage 2: Runtime ───────────────────────────────────────────────────────
FROM node:18-slim AS runtime

ENV NODE_ENV=production
ENV DASHBOARD_PORT=8080

WORKDIR /app

# Install ca-certificates, curl (for healthchecks), gosu (privilege drop), and ssh client (remote audits)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    gosu \
    openssh-client \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -r hvd \
    && useradd -r -u 999 -g hvd -d /app -s /sbin/nologin hvd

# Copy application artifacts from the builder stage
COPY --from=builder /build/dashboard ./dashboard
COPY --from=builder /build/configs ./configs
COPY --from=builder /build/scripts ./scripts
COPY --from=builder /build/README.md ./README.md
COPY --from=builder /build/LICENSE ./LICENSE
COPY --from=builder /build/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Persisted data directories
RUN mkdir -p /app/dashboard/data \
    /app/.cybersecurityContext/logs \
    /app/.cybersecurityContext/audits \
    /app/.cybersecurityContext/reports \
    && chown -R hvd:hvd /app

EXPOSE 8080

ENTRYPOINT ["docker-entrypoint.sh"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS http://localhost:8080/api/health || exit 1

CMD ["node", "dashboard/server.js"]
