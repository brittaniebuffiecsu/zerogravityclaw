#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
DIST_DIR="${PROJECT_ROOT}/dist"

if [[ ! -d "${DIST_DIR}" ]]; then
  echo "No dist directory found. Nothing to clean."
  exit 0
fi

echo "Cleaning release artifacts from ${DIST_DIR} ..."
rm -rf "${DIST_DIR}/ZeroGravityClaw-Personal.app"
rm -rf "${DIST_DIR}/ZeroGravityClaw-Public.app"
rm -f "${DIST_DIR}/ZeroGravityClaw-Personal-macOS.zip"
rm -f "${DIST_DIR}/ZeroGravityClaw-Public-macOS.zip"
rm -rf "${DIST_DIR}/releases"

echo "Done. Remaining dist usage:"
du -sh "${DIST_DIR}" 2>/dev/null || true
