#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PID_FILE="${PROJECT_ROOT}/.gravityclaw.pid"
PORT="${PORT:-3333}"

is_running() {
  [[ -f "${PID_FILE}" ]] || return 1

  local pid
  pid="$(cat "${PID_FILE}" 2>/dev/null || true)"
  [[ -n "${pid}" ]] || return 1
  kill -0 "${pid}" 2>/dev/null
}

if is_running; then
  echo "GravityClaw is running (PID $(cat "${PID_FILE}"))."
  echo "Dashboard: http://localhost:${PORT}"
else
  rm -f "${PID_FILE}"
  echo "GravityClaw is stopped."
fi
