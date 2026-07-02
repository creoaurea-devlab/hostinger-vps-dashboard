# Hostinger VPS Dashboard — Docker Deployment Guide

![Docker](https://img.shields.io/badge/docker-supported-2496ED?logo=docker)
![Compose](https://img.shields.io/badge/docker--compose-ready-2496ED?logo=docker)
![License](https://img.shields.io/badge/license-MIT-blue)
![Node](https://img.shields.io/badge/node-%3E%3D18-green)

Run the open-source **Hostinger VPS Dashboard** as a lightweight, production-ready Docker container. No local Node.js installation required — just Docker, a config file, and your Hostinger API token.

---

## What is included

- **Production Dockerfile** — multi-stage build based on `node:18-slim` with a dedicated non-root user.
- **`.dockerignore`** — keeps secrets and build artifacts out of the image.
- **`docker-compose.yml`** — one-command stack with health checks, volumes, and automatic restarts.
- **`docker-entrypoint.sh`** — starts as root, fixes ownership of mounted volumes, then drops to the `hvd` user.
- **This guide** — copy-paste commands for local, remote, and production deployments.

---

## Prerequisites

- [Docker Engine](https://docs.docker.com/engine/install/) 24.x or newer
- [Docker Compose](https://docs.docker.com/compose/install/) 2.x or newer (usually included with Docker)
- A Hostinger API token from [https://hpanel.hostinger.com/api](https://hpanel.hostinger.com/api)

---

## Quick Start (Docker Compose)

```bash
cp configs/.env.example configs/.env
# Edit configs/.env and set HOSTINGER_API_TOKEN

docker compose up -d --build
```

The dashboard will be available at `http://localhost:8080` (or whatever `DASHBOARD_PORT` you set).

---

## Step-by-step deployment

### 1. Clone the repository

```bash
git clone https://github.com/creoaurea/hostinger-vps-dashboard.git
cd hostinger-vps-dashboard
```

### 2. Configure the environment

```bash
cp configs/.env.example configs/.env
```

Edit `configs/.env` and add at least:

```env
HOSTINGER_API_TOKEN=your_api_token_here
DASHBOARD_PORT=8080
```

### 3. Build and start the container

```bash
docker compose up -d --build
```

### 4. Verify it is running

```bash
docker compose ps
docker compose logs -f
```

Check the health endpoint:

```bash
curl http://localhost:8080/api/health
```

Expected response:

```json
{ "status": "ok", "token": "configured" }
```

### 5. Stop the stack

```bash
docker compose down
```

To stop and remove persisted volumes as well:

```bash
docker compose down -v
```

---

## Running without Docker Compose

If you prefer plain `docker` commands:

```bash
docker build -t hostinger-vps-dashboard:latest .

docker run -d \
  --name hostinger-vps-dashboard \
  --restart unless-stopped \
  -p 8080:8080 \
  -v "$(pwd)/configs/.env:/app/configs/.env:ro" \
  -v "$(pwd)/dashboard/data:/app/dashboard/data" \
  -v "$(pwd)/.cybersecurityContext:/app/.cybersecurityContext" \
  hostinger-vps-dashboard:latest
```

---

## Configuration

### Environment variables

All configuration lives in `configs/.env`. The compose file loads it via `env_file`, so the same secrets are injected into the container without ever being baked into the image.

| Variable | Required | Description |
|----------|----------|-------------|
| `HOSTINGER_API_TOKEN` | Yes | Your Hostinger API token |
| `HOSTINGER_API_BASE` | No | Hostinger API base URL (default: `https://developers.hostinger.com`) |
| `DASHBOARD_PORT` | No | Internal port (default: `8080`) |
| `VPS_SSH_IP` | No | Target VPS IP for remote security audits |
| `VPS_SSH_USER` | No | SSH username for remote audits (default: `root`) |
| `VPS_SSH_HOST` | No | SSH config alias from `~/.ssh/config` (recommended) |

After changing `configs/.env`, restart the container:

```bash
docker compose restart
```

### Remote SSH security audits

By default, the Cybersecurity module audits the local container. To audit a remote VPS, set `VPS_SSH_IP` or `VPS_SSH_HOST` in `configs/.env` and mount your SSH keys/config.

Uncomment this line in `docker-compose.yml`:

```yaml
      - ~/.ssh:/app/.ssh:ro
```

Ensure your SSH config alias exists in `~/.ssh/config` if you use `VPS_SSH_HOST`:

```ssh
Host my-vps
    HostName 203.0.113.10
    User root
    Port 22
    IdentityFile ~/.ssh/id_rsa
```

Then restart:

```bash
docker compose restart
```

---

## Persistent volumes

The compose stack mounts two directories from the host:

| Host path | Container path | Purpose |
|-----------|----------------|---------|
| `./dashboard/data` | `/app/dashboard/data` | SQLite vault and local data |
| `./.cybersecurityContext` | `/app/.cybersecurityContext` | Audit logs, attack logs, and reports |

Back these up if you want to preserve data across rebuilds.

---

## Updating the container

Pull or edit the source, then rebuild and restart:

```bash
git pull
docker compose up -d --build
```

Docker Compose reuses the unchanged layers and only rebuilds what changed, so updates are fast.

---

## Production hardening checklist

- **Reverse proxy**: Put the container behind Nginx, Traefik, or Caddy with TLS.
- **Port exposure**: Do not expose port `8080` directly to the internet unless it is behind a trusted proxy.
- **Firewall**: Restrict access to the dashboard port by IP or VPN.
- **Secrets**: Never commit `configs/.env` to Git. It is already ignored by `.gitignore`.
- **User**: The container starts as root to fix mounted-volume permissions, then drops to the dedicated non-root `hvd` user (UID `999`).
- **Health checks**: The container reports readiness on `/api/health` every 30 seconds.
- **Logging**: Use `docker compose logs` or a central log shipper for production monitoring.

---

## Troubleshooting

### Container exits immediately

```bash
docker compose logs
```

Common causes:
- `HOSTINGER_API_TOKEN` is missing or empty in `configs/.env`.
- `configs/.env` is not readable (check file permissions).

### Port already in use

Change `DASHBOARD_PORT` in `configs/.env` to another port, for example `8081`, then restart:

```bash
docker compose restart
```

### Permission denied on `~/.ssh`

The container user `hvd` has UID `999`. Make sure the mounted SSH files are readable:

```bash
chmod 600 ~/.ssh/id_rsa
chmod 644 ~/.ssh/config
```

If SSH still fails, switch to `VPS_SSH_HOST` with an `IdentityFile` set in `~/.ssh/config`.

---

## Useful commands

| Command | Purpose |
|---------|---------|
| `docker compose up -d --build` | Build and start the stack |
| `docker compose down` | Stop the stack |
| `docker compose down -v` | Stop and remove volumes |
| `docker compose logs -f` | Follow logs |
| `docker compose restart` | Restart the dashboard |
| `docker compose exec dashboard sh` | Open a shell inside the container |
| `docker image prune -f` | Clean up dangling build images |

---

## License

MIT — see [LICENSE](LICENSE)
