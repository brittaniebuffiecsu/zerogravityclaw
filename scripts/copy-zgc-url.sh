#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
URL_FILE="${PROJECT_ROOT}/tunnel.txt"

if [[ ! -s "${URL_FILE}" ]]; then
  echo "No saved tunnel URL found at ${URL_FILE}."
  echo "Run launcher first: npm run app:one-click"
  exit 1
fi

url="$(head -n 1 "${URL_FILE}" | tr -d '\r\n')"

if [[ -z "${url}" ]]; then
  echo "Saved URL file is empty: ${URL_FILE}"
  exit 1
fi

if command -v pbcopy >/dev/null 2>&1; then
  printf "%s" "${url}" | pbcopy
  echo "Copied URL to clipboard:"
  echo "${url}"
else
  echo "Clipboard utility not available. URL:"
  echo "${url}"
fi
