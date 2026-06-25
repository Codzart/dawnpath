# DAWNPATH.SOLAR Deployment Scripts

## Quick Start on Ubuntu 24.04 VPS

```bash
# 1. Install all required dependencies
./preflight-setup-ubuntu.sh

# 2. Install project dependencies
bun install

# 3. Push database schema
bun run db:push

# 4. Verify requirements
./preflight-ubuntu.sh

# 5. Build the application
bun run build

# 6. Start the application
./start.sh
```

## Scripts

| Script | Purpose |
|--------|---------|
| `preflight-setup-ubuntu.sh` | Installs all system requirements on a fresh Ubuntu 24.04 VPS |
| `preflight-ubuntu.sh` | Verifies all requirements are met before deployment |
| `healthcheck.sh` | Verifies application endpoints are responding after startup |
| `build.sh` | Builds Next.js production artifacts and packages them |
| `start.sh` | Starts the Next.js server and Caddy reverse proxy |
| `mini-services-*.sh` | Microservice management scripts |

## Requirements

### Critical
- Node.js 18+ (20 LTS recommended) or Bun
- SQLite 3
- Caddy web server (for production)

### For Sharp (Image Processing)
- libjpeg-dev
- libpng-dev

### Ports Used
- 3000 - Next.js application server
- 81 - Caddy reverse proxy (as configured in Caddyfile)

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | No | `file:./db/custom.db` | SQLite connection string |
| `PORT` | No | `3000` | Next.js port |
| `HOSTNAME` | No | `0.0.0.0` | Next.js bind address |
| `NODE_ENV` | No | `production` | Node environment |

## Production Architecture

```
                    ┌─────────────┐
                    │   Caddy     │ (port 81)
                    │  (reverse   │
                    │   proxy)     │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   Next.js   │ (port 3000)
                    │   Server    │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   SQLite    │
                    │   (db/      │
                    │ custom.db)  │
                    └─────────────┘
```