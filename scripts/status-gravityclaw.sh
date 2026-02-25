#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PID_FILE="${PROJECT_ROOT}/.gravityclaw.pid"
PORT="${PORT:-3333}"
LABEL="com.gravityclaw.autostart"
PLIST_PATH="${HOME}/Library/LaunchAgents/${LABEL}.plist"

is_running() {
  if [[ -f "${PID_FILE}" ]]; then
    local pid
    pid="$(cat "${PID_FILE}" 2>/dev/null || true)"
    if [[ "${pid}" =~ ^[0-9]+$ ]] && [[ "${pid}" -gt 0 ]]; then
      if kill -0 "${pid}" 2>/dev/null; then
        return 0
      fi
    fi
  fi

  # Fallback: check for node process running index.ts
  if pgrep -f "tsx src/index.ts" >/dev/null 2>&1; then
    return 0
  fi
  if pgrep -f "node --import tsx src/index.ts" >/dev/null 2>&1; then
    return 0
  fi

  return 1
}

resolve_pid() {
  if [[ -f "${PID_FILE}" ]]; then
    local pid
    pid="$(cat "${PID_FILE}" 2>/dev/null || true)"
    if [[ "${pid}" =~ ^[0-9]+$ ]] && [[ "${pid}" -gt 0 ]] && kill -0 "${pid}" 2>/dev/null; then
      printf '%s\n' "${pid}"
      return 0
    fi
  fi

  local pid
  pid="$(pgrep -f "node --import tsx src/index.ts" 2>/dev/null | head -n 1 || true)"
  if [[ "${pid}" =~ ^[0-9]+$ ]]; then
    printf '%s\n' "${pid}"
    return 0
  fi

  pid="$(pgrep -f "tsx src/index.ts" 2>/dev/null | head -n 1 || true)"
  if [[ "${pid}" =~ ^[0-9]+$ ]]; then
    printf '%s\n' "${pid}"
    return 0
  fi

  return 1
}

if is_running; then
  RUNNING_PID="$(resolve_pid || true)"
  if [[ -n "${RUNNING_PID}" ]]; then
    echo "GravityClaw is running (PID ${RUNNING_PID})."
  else
    echo "GravityClaw is running."
  fi
  echo "Dashboard: http://localhost:${PORT}"
else
  rm -f "${PID_FILE}"
  echo "GravityClaw is stopped."
fi

if /bin/launchctl print "gui/$(id -u)/${LABEL}" >/dev/null 2>&1; then
  echo "Auto-start at login: enabled (${LABEL})"
elif [[ -f "${PLIST_PATH}" ]]; then
  echo "Auto-start plist exists but is not loaded (${PLIST_PATH})"
else
  echo "Auto-start at login: disabled"
fi
