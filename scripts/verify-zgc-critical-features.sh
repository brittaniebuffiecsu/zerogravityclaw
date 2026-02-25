#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

check_marker() {
  local file="$1"
  local marker="$2"
  if ! rg -q --fixed-strings "$marker" "$file"; then
    echo "❌ Missing marker in $file: $marker"
    exit 1
  fi
}

echo "🔎 Verifying critical ZGC features..."

# AI landscape checks
check_marker "src/tools/index.ts" "ai_landscape:"
check_marker "src/tools/ai-landscape.ts" "name: \"ai_landscape\""
check_marker "src/dashboard/server.ts" "/api/control/ai-landscape"

# Inbox premium checks
check_marker "src/dashboard-server/core/InboxPowerSuite.ts" "export class InboxPowerSuite"
check_marker "src/dashboard-server/index.ts" "/api/personal/inbox-suite"
check_marker "src/tools/index.ts" "inbox_premium:"
check_marker "src/tools/inbox-premium.ts" "name: \"inbox_premium\""
check_marker "src/dashboard/public/index.html" "id=\"syncInboxSuiteBtn\""
check_marker "src/dashboard/public/app.js" "function renderInboxSuite()"

# Router / tier checks
check_marker "src/llm/router.ts" "ranked_reset_5"
check_marker "src/content-model-catalog.ts" "MODEL_SWITCH_TOP_RESET_INTERVAL"

echo "✅ Marker verification passed."
echo "🔎 Running typecheck..."
npm run typecheck >/dev/null
echo "✅ Typecheck passed."

echo "All critical checks passed."
