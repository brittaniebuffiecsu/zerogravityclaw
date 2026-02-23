#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PID_FILE="${PROJECT_ROOT}/.gravityclaw.pid"

is_running() {
  [[ -f "${PID_FILE}" ]] || return 1

  local pid
  pid="$(cat "${PID_FILE}" 2>/dev/null || true)"
  [[ -n "${pid}" ]] || return 1
  kill -0 "${pid}" 2>/dev/null
}

if ! is_running; then
  rm -f "${PID_FILE}"
  echo "GravityClaw is not running."
  exit 0
fi

PID="$(cat "${PID_FILE}")"
kill "${PID}" 2>/dev/null || true

for _ in {1..20}; do
  if kill -0 "${PID}" 2>/dev/null; then
    sleep 0.25
  else
    break
  fi
done

if kill -0 "${PID}" 2>/dev/null; then
  kill -9 "${PID}" 2>/dev/null || true
fi

rm -f "${PID_FILE}"
echo "Stopped GravityClaw."
