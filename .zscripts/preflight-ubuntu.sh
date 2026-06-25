#!/bin/bash
# DAWNPATH.SOLAR Pre-flight Test for Ubuntu 24.04 VPS
# Run this script before deployment to verify all requirements are present

set -e

PASS=0
FAIL=0
WARN=0

check_pass() {
    echo "✅ PASS: $1"
    ((PASS++))
}

check_fail() {
    echo "❌ FAIL: $1"
    ((FAIL++))
}

check_warn() {
    echo "⚠️  WARN: $1"
    ((WARN++))
}

echo "========================================"
echo "DAWNPATH.SOLAR Pre-flight Test"
echo "Ubuntu 24.04 LTS - $(date)"
echo "========================================"
echo ""

# 1. OS Check
echo "--- Operating System ---"
if [ -f /etc/os-release ]; then
    . /etc/os-release
    if [[ "$VERSION_ID" == "24.04" ]]; then
        check_pass "Ubuntu 24.04 detected"
    else
        check_warn "Ubuntu $VERSION_ID detected (tested on 24.04)"
    fi
else
    check_fail "Cannot detect OS version"
fi

# 2. Node.js Check
echo ""
echo "--- Node.js Runtime ---"
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo "Node.js version: $NODE_VERSION"
    check_pass "Node.js installed"
else
    check_fail "Node.js not installed (required for Next.js build/runtime)"
fi

# 3. Bun Runtime Check (preferred)
echo ""
echo "--- Bun Runtime ---"
if command -v bun &> /dev/null; then
    BUN_VERSION=$(bun --version)
    echo "Bun version: $BUN_VERSION"
    check_pass "Bun installed (preferred runtime)"
else
    check_warn "Bun not installed (will use npm/node)"
fi

# 4. Database Requirements
echo ""
echo "--- Database ---"
if command -v sqlite3 &> /dev/null; then
    SQLITE_VERSION=$(sqlite3 --version | head -1)
    echo "SQLite version: $SQLITE_VERSION"
    check_pass "SQLite3 installed"
else
    check_fail "SQLite3 not installed (required for Prisma with SQLite)"
fi

# 5. Required Node Packages
echo ""
echo "--- Required npm Packages ---"
if [ -f "package.json" ]; then
    # Check critical dependencies exist
    for pkg in "next@^16" "@prisma/client@^6" "prisma@^6" "react@^19" "typescript@^5"; do
        if grep -q "\"$pkg\"" package.json 2>/dev/null; then
            check_pass "Package $pkg listed in package.json"
        else
            check_warn "Package $pkg not found in package.json"
        fi
    done

    # Check for sharp (native module)
    if grep -q "\"sharp" package.json; then
        check_pass "Sharp (image processing) listed - requires build tools"
    fi

    # Check if node_modules exists
    if [ -d "node_modules" ]; then
        check_pass "node_modules directory exists"
    else
        echo "   Running 'bun install' or 'npm install' required..."
    fi
else
    check_fail "package.json not found - not in project root"
fi

# 6. Prisma SQLite Database
echo ""
echo "--- Prisma SQLite Database ---"
if [ -f "prisma/schema.prisma" ]; then
    check_pass "prisma/schema.prisma exists"
    
    # Check database file
    if [ -f "db/custom.db" ]; then
        DB_SIZE=$(du -h db/custom.db | cut -f1)
        check_pass "Database file exists (db/custom.db, size: $DB_SIZE)"
    else
        check_warn "Database file db/custom.db not found - run 'bun run db:push' to create"
    fi
    
    # Check if DATABASE_URL is set or has default
    if grep -q "env(\"DATABASE_URL\")" prisma/schema.prisma; then
        check_pass "Prisma configured for DATABASE_URL environment variable"
    fi
else
    check_fail "prisma/schema.prisma not found"
fi

# 7. System Dependencies for Sharp
echo ""
echo "--- System Build Dependencies ---"
if dpkg -l | grep -q "libjpeg-dev"; then
    check_pass "libjpeg-dev installed (for sharp image processing)"
else
    check_warn "libjpeg-dev not installed - required for sharp"
fi

if dpkg -l | grep -q "libpng-dev"; then
    check_pass "libpng-dev installed (for sharp image processing)"
else
    check_warn "libpng-dev not installed - required for sharp"
fi

# 8. Caddy Web Server
echo ""
echo "--- Caddy Web Server ---"
if command -v caddy &> /dev/null; then
    CADDY_VERSION=$(caddy version | head -1)
    check_pass "Caddy installed ($CADDY_VERSION)"
else
    check_warn "Caddy not installed - required for production reverse proxy"
fi

# 9. Build Artifacts
echo ""
echo "--- Build Artifacts ---"
if [ -d ".next/standalone" ]; then
    check_pass ".next/standalone directory exists (production build ready)"
else
    check_warn ".next/standalone not found - run 'bun run build' first"
fi

# 10. Environment Variables
echo ""
echo "--- Environment Configuration ---"
if [ -f ".env.local" ] || [ -f ".env" ]; then
    check_pass "Environment file exists"
    
    # Check for required vars
    if grep -q "DATABASE_URL" .env* 2>/dev/null; then
        check_pass "DATABASE_URL defined in .env"
    else
        check_warn "DATABASE_URL not in .env - will use default"
    fi
else
    check_warn "No .env file found - using defaults"
fi

# 11. File Permissions
echo ""
echo "--- File Permissions ---"
if [ -f "db/custom.db" ]; then
    if [ -r "db/custom.db" ]; then
        check_pass "Database readable"
    else
        check_fail "Database not readable"
    fi
fi

# 12. Port Availability
echo ""
echo "--- Port Availability ---"
if ! ss -tuln | grep -q ":3000 "; then
    check_pass "Port 3000 available for Next.js"
else
    check_warn "Port 3000 already in use"
fi

if ! ss -tuln | grep -q ":81 "; then
    check_pass "Port 81 available for Caddy (as per Caddyfile)"
else
    check_warn "Port 81 already in use"
fi

# 13. Disk Space
echo ""
echo "--- Disk Space ---"
AVAILABLE_GB=$(df -BG . | awk 'NR==2 {print $4}' | tr -d 'G')
if [ "$AVAILABLE_GB" -gt 2 ]; then
    check_pass "Sufficient disk space available (${AVAILABLE_GB}GB free)"
else
    check_warn "Low disk space (${AVAILABLE_GB}GB free, recommend 2GB+)"
fi

# 14. Memory
echo ""
echo "--- Memory ---"
AVAILABLE_MEM_MB=$(free -m | awk '/^Mem:/ {print int($7)}')
if [ "$AVAILABLE_MEM_MB" -gt 512 ]; then
    check_pass "Sufficient memory available (${AVAILABLE_MEM_MB}MB free)"
else
    check_warn "Low available memory (${AVAILABLE_MEM_MB}MB free, recommend 512MB+)"
fi

# Summary
echo ""
echo "========================================"
echo "Pre-flight Test Summary"
echo "========================================"
echo "✅ Passed: $PASS"
echo "⚠️  Warnings: $WARN"
echo "❌ Failed: $FAIL"
echo ""

if [ $FAIL -gt 0 ]; then
    echo "❌ PRE-FLIGHT FAILED - Fix critical issues before deployment"
    exit 1
fi

echo "✅ Pre-flight check passed - Ready for deployment"
exit 0