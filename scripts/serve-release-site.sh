#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
RELEASES_DIR="${PROJECT_ROOT}/dist/releases"
PORT="${PORT:-8080}"

if [[ ! -d "${RELEASES_DIR}" ]]; then
  echo "Release site not found at ${RELEASES_DIR}."
  echo "Run: npm run app:build:all"
  exit 1
fi

if [[ ! -f "${RELEASES_DIR}/index.html" ]]; then
  echo "Missing ${RELEASES_DIR}/index.html"
  echo "Run: npm run app:build:all"
  exit 1
fi

echo "Serving release site from ${RELEASES_DIR}"
echo "URL: http://localhost:${PORT}"

cd "${RELEASES_DIR}"
python3 -m http.server "${PORT}"
