#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Loki/UI editing mode: keep startup lightweight and avoid tunnel providers
# that may present interstitial password pages.
export GRAVITYCLAW_DISABLE_TELEGRAM="${GRAVITYCLAW_DISABLE_TELEGRAM:-1}"
export GRAVITYCLAW_ALLOW_LOCALTUNNEL_FALLBACK=0
export GRAVITYCLAW_CLOUDFLARE_MAX_ATTEMPTS="${GRAVITYCLAW_CLOUDFLARE_MAX_ATTEMPTS:-6}"

exec /bin/bash "${PROJECT_ROOT}/scripts/launch-zgc-public-url.sh"
