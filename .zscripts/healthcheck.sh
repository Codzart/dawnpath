#!/bin/bash
# DAWNPATH.SOLAR Health Check Script
# Run after starting the application to verify it's working correctly

set -e

BASE_URL="${BASE_URL:-http://localhost:81}"

echo "========================================"
echo "DAWNPATH.SOLAR Health Check"
echo "Target: $BASE_URL"
echo "========================================"
echo ""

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

# 1. Check main page
echo "--- HTTP Endpoints ---"
if curl -sf "${BASE_URL}/" > /dev/null 2>&1; then
    check_pass "Homepage accessible (${BASE_URL}/)"
else
    check_fail "Homepage not accessible (${BASE_URL}/)"
fi

# 2. Check API health
echo ""
echo "--- API Endpoints ---"
if curl -sf "${BASE_URL}/api/stats" > /dev/null 2>&1; then
    check_pass "Stats API working (${BASE_URL}/api/stats)"
else
    check_fail "Stats API not accessible (${BASE_URL}/api/stats)"
fi

# 3. Check API seed endpoint
SEED_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/seed" -X POST 2>/dev/null || echo "000")
if [ "$SEED_RESPONSE" = "200" ] || [ "$SEED_RESPONSE" = "201" ]; then
    check_pass "Seed API accepting POST (${BASE_URL}/api/seed)"
else
    check_warn "Seed API returned HTTP $SEED_RESPONSE"
fi

# 4. Check geocode API
GEOCODE_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/geocode" -X POST \
    -H "Content-Type: application/json" \
    -d '{"query":"test"}' 2>/dev/null || echo "000")
if [ "$GEOCODE_RESPONSE" = "200" ]; then
    check_pass "Geocode API working (${BASE_URL}/api/geocode)"
else
    check_fail "Geocode API returned HTTP $GEOCODE_RESPONSE"
fi

# 5. Check i18n detect API
I18N_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/i18n/detect" -X POST 2>/dev/null || echo "000")
if [ "$I18N_RESPONSE" = "200" ]; then
    check_pass "i18n detect API working (${BASE_URL}/api/i18n/detect)"
else
    check_fail "i18n detect API returned HTTP $I18N_RESPONSE"
fi

# 6. Database check (if accessible)
echo ""
echo "--- Database ---"
if [ -f "db/custom.db" ] && sqlite3 db/custom.db "SELECT COUNT(*) FROM Lead;" > /dev/null 2>&1; then
    LEAD_COUNT=$(sqlite3 db/custom.db "SELECT COUNT(*) FROM Lead;")
    check_pass "Database accessible - $LEAD_COUNT leads found"
elif [ -f "db/custom.db" ]; then
    check_pass "Database file exists (may need seeding)"
else
    check_fail "Database file not found"
fi

# Summary
echo ""
echo "========================================"
echo "Health Check Summary"
echo "========================================"
echo "✅ Passed: $PASS"
echo "⚠️  Warnings: $WARN"
echo "❌ Failed: $FAIL"
echo ""

if [ $FAIL -gt 0 ]; then
    echo "❌ Health check failed - check application logs"
    exit 1
fi

echo "✅ Application is healthy"
exit 0