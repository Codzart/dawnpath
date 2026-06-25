#!/bin/bash
# DAWNPATH.SOLAR Ubuntu 24.04 Setup Script
# Run this on a fresh Ubuntu 24.04 VPS to install all requirements

set -e

echo "========================================"
echo "DAWNPATH.SOLAR - Ubuntu 24.04 Setup"
echo "========================================"
echo ""

# Update system
echo "📦 Updating package lists..."
apt-get update -qq

# Install essential build dependencies
echo "📦 Installing build essentials..."
apt-get install -y build-essential curl git

# Install Node.js 20 LTS (recommended for Next.js 16)
echo "📦 Installing Node.js 20..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
else
    echo "   Node.js already installed: $(node --version)"
fi

# Install Bun (preferred runtime for this project)
echo "📦 Installing Bun..."
if ! command -v bun &> /dev/null; then
    curl -fsSL https://bun.sh/install | bash
    # Add to PATH for current session
    export PATH="$HOME/.bun/bin:$PATH"
    # Persist to shell profile
    echo 'export PATH="$HOME/.bun/bin:$PATH"' >> ~/.bashrc
else
    echo "   Bun already installed: $(bun --version)"
fi

# Install SQLite3
echo "📦 Installing SQLite3..."
apt-get install -y sqlite3

# Install image processing libraries (required for sharp)
echo "📦 Installing sharp dependencies..."
apt-get install -y libjpeg-dev libpng-dev

# Install Caddy web server
echo "📦 Installing Caddy..."
if ! command -v caddy &> /dev/null; then
    apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/deb.txt | tee /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -qq
    apt-get install -y caddy
else
    echo "   Caddy already installed: $(caddy version 2>&1 | head -1)"
fi

# Install process monitoring (optional but recommended)
echo "📦 Installing procps (for monitoring)..."
apt-get install -y procps

# Clean up
echo "📦 Cleaning up..."
apt-get clean
rm -rf /var/lib/apt/lists/*

echo ""
echo "========================================"
echo "Installation Complete!"
echo "========================================"
echo ""
echo "Installed versions:"
echo "  Node.js: $(node --version 2>/dev/null || echo 'not found')"
echo "  Bun: $(bun --version 2>/dev/null || echo 'not found')"
echo "  SQLite: $(sqlite3 --version | head -1 2>/dev/null || echo 'not found')"
echo "  Caddy: $(caddy version 2>&1 | head -1 || echo 'not found')"
echo ""
echo "Next steps:"
echo "  1. cd to your project directory"
echo "  2. bun install (or npm install)"
echo "  3. bun run db:push"
echo "  4. ./preflight-ubuntu.sh (to verify)"
echo "  5. bun run build"
echo "  6. ./start.sh (to run)"
echo ""