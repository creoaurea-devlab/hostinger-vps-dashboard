# Hostinger VPS Dashboard

Open-source VPS management dashboard for [Hostinger](https://www.hostinger.com). Monitor and control your Hostinger VPS instances, run security audits, manage Docker containers, configure firewalls, and more — all from a single web UI (or Electron desktop app).

![License](https://img.shields.io/badge/license-MIT-blue)
![Node](https://img.shields.io/badge/node-%3E%3D18-green)
![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20macOS%20%7C%20Windows-lightgrey)
![Docker](https://img.shields.io/badge/docker-ready-2496ED?logo=docker)

## Features

- **VM Management** — Start, stop, restart, recreate VPS instances
- **Real-time Metrics** — CPU, RAM, disk, network, uptime
- **Cybersecurity Dashboard** — Security score, SSH hardening audit, UFW/Fail2Ban/CrowdSec status, kernel security checks, open port discovery, attack log reader
- **Docker Management** — List containers, compose stacks, logs
- **Firewall Control** — UFW rules, iptables policies
- **Networking** — DNS records, PTR, reverse DNS
- **Security Vault** — Encrypted credential storage
- **Ping Monitor** — Latency tracking
- **Mini SQL** — Quick database queries
- **Script Runner** — Execute remote scripts
- **Templates** — OS template browser
- **Settings** — API configuration UI

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- A Hostinger account with an API token
- (Optional) SSH access to your VPS for security audits

### Installation

```bash
git clone https://github.com/creoaurea/hostinger-vps-dashboard.git
cd hostinger-vps-dashboard
```

### Configuration

1. Copy the example env file:

```bash
cp configs/.env.example configs/.env
```

2. Edit `configs/.env` and add your Hostinger API token:

```env
HOSTINGER_API_TOKEN=your_token_here
```

3. (Optional) Configure VPS SSH for remote security audits:

```env
VPS_SSH_IP=your.vps.ip
VPS_SSH_USER=root
# Or use an SSH config alias (recommended for non-default ports):
# VPS_SSH_HOST=my-vps
```

Get your API token from: https://hpanel.hostinger.com/api

### Run as Web Dashboard

```bash
cd dashboard
npm install
npm start
```

Dashboard opens at `http://localhost:8080` (auto-increments port if busy).

### Run as Electron Desktop App

```bash
cd dashboard
npm install
npm run start:electron
```

Or use the startup script:

```bash
chmod +x scripts/start.sh
./scripts/start.sh
```

## Deploy with Docker

A ready-to-use Docker stack is included. No local Node.js installation required.

```bash
# 1. Copy and edit the environment config
cp configs/.env.example configs/.env
# Add your HOSTINGER_API_TOKEN to configs/.env

# 2. Build and start the container
docker compose up -d --build
```

The dashboard will be available at `http://localhost:8080`.

For full options — SSH audit mounts, updates, production hardening, and troubleshooting — see [DOCKER.md](DOCKER.md).

## Project Structure

```
hostinger-vps-dashboard/
├── dashboard/
│   ├── server.js              # Entry point (web mode)
│   ├── main.js                # Electron entry point
│   ├── preload.js             # Electron preload
│   ├── package.json           # Dependencies
│   ├── src/
│   │   ├── index.js           # Composition root
│   │   ├── core/
│   │   │   ├── ApiClient.js   # Hostinger API client
│   │   │   ├── Config.js      # Env config loader
│   │   │   ├── ModuleRegistry.js  # Auto-discovers modules
│   │   │   └── Server.js      # Express server
│   │   └── modules/
│   │       ├── ModuleInterface.js     # Base class
│   │       ├── CybersecurityModule.js # Security audits
│   │       ├── VmsModule.js           # VM management
│   │       ├── DockerModule.js        # Docker control
│   │       ├── FirewallModule.js      # UFW/iptables
│   │       ├── NetworkingModule.js    # DNS/network
│   │       ├── SecurityModule.js      # Security checks
│   │       ├── SecurityVaultModule.js # Encrypted vault
│   │       ├── ConfigManagerModule.js # Config UI
│   │       ├── PingModule.js          # Ping monitor
│   │       ├── MiniSqlModule.js       # SQL queries
│   │       ├── ScriptsModule.js       # Script runner
│   │       ├── TemplatesModule.js     # OS templates
│   │       └── SettingsModule.js      # Settings
│   ├── public/
│   │   ├── index.html         # Main dashboard UI
│   │   ├── style.css          # Dark theme styles
│   │   ├── cyber.js           # CyberSec dashboard frontend
│   │   └── js/
│   │       ├── main.js        # App bootstrap
│   │       ├── core/          # API client, state, utils
│   │       └── components/    # UI components
│   └── systemd/               # systemd service files
├── configs/
│   ├── .env.example           # Template config
│   └── .gitignore             # Ignores .env
├── scripts/
│   ├── start.sh               # Web dashboard launcher
│   └── start_electron.sh      # Electron launcher
├── Dockerfile                 # Production Docker image
├── docker-compose.yml         # Docker Compose stack
├── docker-entrypoint.sh       # Container startup / privilege drop
├── .dockerignore              # Docker build exclusions
├── DOCKER.md                  # Docker deployment guide
└── README.md
```

## Architecture

The dashboard uses a modular plugin architecture:

- **Composition Root** (`src/index.js`) — wires all dependencies
- **Module Registry** — auto-discovers `*Module.js` files in `src/modules/`
- **Module Interface** — every module extends `ModuleInterface` and implements `name`, `basePath`, `register(router, api)`
- **API Client** — injected into each module, handles Hostinger API auth

### Adding a New Module

1. Create `src/modules/MyModule.js`:
```javascript
const ModuleInterface = require('./ModuleInterface');

class MyModule extends ModuleInterface {
  get name() { return 'my-module'; }
  get basePath() { return '/api/my-module'; }

  register(router, api) {
    router.get('/', (req, res) => {
      res.json({ hello: 'world' });
    });
  }
}

module.exports = MyModule;
```

2. The registry auto-discovers and mounts it. Done.

## API Endpoints

| Module | Base Path | Key Endpoints |
|--------|-----------|---------------|
| VMs | `/api` | `GET /vms`, `POST /vms/:id/restart` |
| Cybersecurity | `/api/cyber` | `GET /audit`, `GET /firewall`, `GET /ssh` |
| Docker | `/api` | `GET /docker/containers` |
| Firewall | `/api/firewalls` | `GET /`, `POST /rule` |
| Networking | `/api` | `GET /dns/:domain` |
| Security | `/api` | `GET /security/scan` |
| Vault | `/api/vault` | `GET /`, `POST /` |
| Ping | `/api/ping` | `GET /:host` |
| MiniSQL | `/api/minisql` | `POST /query` |
| Scripts | `/api` | `POST /scripts/run` |
| Templates | `/api` | `GET /templates` |
| Settings | `/api` | `GET /settings` |
| Config | `/api/configs` | `GET /`, `PUT /` |
| Health | `/api/health` | `GET /` |

## Cybersecurity Module

The security module can audit either the local machine or a remote VPS via SSH.

**Local mode** (default): Runs commands directly — requires root/sudo for firewall and fail2ban checks.

**Remote mode**: Set `VPS_SSH_IP` in `.env` to enable SSH-based audits. All commands run over SSH. Use `VPS_SSH_HOST` to leverage your `~/.ssh/config` (recommended for custom ports or key-based auth).

### Security Score Breakdown

| Check | Points |
|-------|--------|
| UFW active | +12 |
| Fail2Ban installed | +10 |
| SSH hardening (max 100) | +25 |
| CrowdSec installed | +8 |
| ClamAV installed | +5 |
| Lynis installed | +5 |
| Kernel params (6 checks) | +24 |
| Unattended upgrades | +5 |
| **Maximum** | **94+** |

## Electron Desktop App

The dashboard can run as a desktop app via Electron:

```bash
cd dashboard
npm install
npm run start:electron
```

The Electron app starts the Express server internally and loads it in a window. No separate server process needed.

## systemd Service (optional)

For running as a system service:

```bash
sudo cp dashboard/systemd/vps-dashboard.service /etc/systemd/system/
sudo systemctl enable vps-dashboard
sudo systemctl start vps-dashboard
```

## Contributing

1. Fork the repo
2. Create your branch: `git checkout -b feature/my-feature`
3. Commit: `git commit -am 'Add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

## License

MIT — see [LICENSE](LICENSE)
