#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PID_FILE="${PROJECT_ROOT}/.gravityclaw.pid"
LOG_FILE="${PROJECT_ROOT}/server.log"
PORT="${PORT:-3333}"
DASHBOARD_URL="http://localhost:${PORT}"

find_node() {
  if [[ -n "${GRAVITYCLAW_NODE_BIN:-}" && -x "${GRAVITYCLAW_NODE_BIN}" ]]; then
    printf '%s\n' "${GRAVITYCLAW_NODE_BIN}"
    return 0
  fi

  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi

  # When launched from a macOS app bundle, shell init files may not be loaded.
  if [[ -s "${HOME}/.nvm/nvm.sh" ]]; then
    # shellcheck source=/dev/null
    . "${HOME}/.nvm/nvm.sh"
    if command -v node >/dev/null 2>&1; then
      command -v node
      return 0
    fi
  fi

  local candidates=(
    "/opt/homebrew/bin/node"
    "/usr/local/bin/node"
    "/usr/bin/node"
  )

  for candidate in "${candidates[@]}"; do
    if [[ -x "${candidate}" ]]; then
      printf '%s\n' "${candidate}"
      return 0
    fi
  done

  return 1
}

is_running() {
  [[ -f "${PID_FILE}" ]] || return 1

  local pid
  pid="$(cat "${PID_FILE}" 2>/dev/null || true)"
  [[ -n "${pid}" ]] || return 1
  kill -0 "${pid}" 2>/dev/null
}

wait_for_boot() {
  # Wait for health endpoint, while still catching delayed startup crashes.
  for _ in {1..40}; do
    if ! is_running; then
      return 1
    fi

    if command -v curl >/dev/null 2>&1; then
      if curl --silent --show-error --fail --max-time 1 "${DASHBOARD_URL}/api/status" >/dev/null 2>&1; then
        return 0
      fi
    fi

    sleep 0.5
  done

  # Fallback if curl is unavailable or endpoint probing failed but process still lives.
  is_running
}

start_server() {
  local node_bin
  if ! node_bin="$(find_node)"; then
    echo "Could not find node. Install Node.js or set GRAVITYCLAW_NODE_BIN."
    exit 1
  fi

  mkdir -p "${PROJECT_ROOT}/data"
  touch "${LOG_FILE}"

  if is_running; then
    echo "GravityClaw is already running (PID $(cat "${PID_FILE}"))."
    return 0
  fi

  (
    cd "${PROJECT_ROOT}"
    PROJECT_ROOT_ENV="${PROJECT_ROOT}" NODE_BIN_ENV="${node_bin}" \
      nohup /bin/bash -lc 'cd "$PROJECT_ROOT_ENV" && exec "$NODE_BIN_ENV" --import tsx src/index.ts' >> "${LOG_FILE}" 2>&1 &
    echo "$!" > "${PID_FILE}"
  )

  if wait_for_boot; then
    echo "Started GravityClaw (PID $(cat "${PID_FILE}"))."
  else
    rm -f "${PID_FILE}"
    echo "GravityClaw failed to start. Check ${LOG_FILE}."
    exit 1
  fi
}

open_dashboard() {
  if [[ "${GRAVITYCLAW_NO_OPEN:-0}" == "1" ]]; then
    echo "Dashboard auto-open disabled (GRAVITYCLAW_NO_OPEN=1)."
    echo "Dashboard: ${DASHBOARD_URL}"
    return
  fi

  if command -v open >/dev/null 2>&1; then
    open "${DASHBOARD_URL}" >/dev/null 2>&1 || true
  fi
  echo "Dashboard: ${DASHBOARD_URL}"
}

start_server
open_dashboard
