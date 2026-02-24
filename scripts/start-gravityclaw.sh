#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PID_FILE="${PROJECT_ROOT}/.gravityclaw.pid"
LOG_FILE="${PROJECT_ROOT}/server.log"
PORT="${PORT:-3333}"
DASHBOARD_URL="http://localhost:${PORT}"
LAUNCH_AGENT_LABEL="${GRAVITYCLAW_LAUNCH_AGENT_LABEL:-com.gravityclaw.autostart}"
LAUNCHED_BY_AGENT="${GRAVITYCLAW_LAUNCHED_BY_AGENT:-0}"

find_listener_pid() {
  if ! command -v lsof >/dev/null 2>&1; then
    return 1
  fi
  lsof -tiTCP:"${PORT}" -sTCP:LISTEN 2>/dev/null | head -n 1
}

find_running_process_pid() {
  if command -v pgrep >/dev/null 2>&1; then
    local pid
    pid="$(pgrep -f "tsx src/index.ts" 2>/dev/null | head -n 1 || true)"
    if [[ "${pid}" =~ ^[0-9]+$ ]]; then
      printf '%s\n' "${pid}"
      return 0
    fi

    pid="$(pgrep -f "node --import tsx src/index.ts" 2>/dev/null | head -n 1 || true)"
    if [[ "${pid}" =~ ^[0-9]+$ ]]; then
      printf '%s\n' "${pid}"
      return 0
    fi
  fi
  return 1
}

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
  if [[ -f "${PID_FILE}" ]]; then
    local pid
    pid="$(cat "${PID_FILE}" 2>/dev/null || true)"
    
    # Ensure PID is a positive integer
    if [[ "${pid}" =~ ^[0-9]+$ ]] && [[ "${pid}" -gt 0 ]]; then
      if kill -0 "${pid}" 2>/dev/null; then
        return 0
      fi
    fi
  fi

  local discovered_pid
  if discovered_pid="$(find_running_process_pid)"; then
    echo "${discovered_pid}" > "${PID_FILE}"
    return 0
  fi

  return 1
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

launch_agent_loaded() {
  /bin/launchctl print "gui/$(id -u)/${LAUNCH_AGENT_LABEL}" >/dev/null 2>&1
}

ensure_launch_agent() {
  if [[ "${GRAVITYCLAW_AUTO_INSTALL_LAUNCH_AGENT:-0}" != "1" ]]; then
    return
  fi

  if [[ "${LAUNCHED_BY_AGENT}" == "1" ]]; then
    return
  fi

  if launch_agent_loaded; then
    return
  fi

  local installer="${PROJECT_ROOT}/scripts/install-launch-agent.sh"
  if [[ ! -f "${installer}" ]]; then
    echo "LaunchAgent installer not found at ${installer}. Skipping startup registration."
    return
  fi

  /bin/bash "${installer}" >/dev/null 2>&1 || echo "Could not auto-install launch agent. You can run app:launchd:install manually."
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

  local listener_pid
  listener_pid="$(find_listener_pid || true)"
  if [[ "${listener_pid}" =~ ^[0-9]+$ ]]; then
    if ps -p "${listener_pid}" -o command= 2>/dev/null | grep -q "src/index.ts"; then
      kill "${listener_pid}" 2>/dev/null || true
      sleep 0.4
      if kill -0 "${listener_pid}" 2>/dev/null; then
        kill -9 "${listener_pid}" 2>/dev/null || true
      fi
    else
      echo "Port ${PORT} is already in use by PID ${listener_pid}."
      echo "Free the port or set PORT=<new-port> before starting."
      exit 1
    fi
  fi

  if [[ "${LAUNCHED_BY_AGENT}" == "1" ]]; then
    echo "Launched by agent. Executing node in foreground..."
    echo "$$" > "${PID_FILE}"
    cd "${PROJECT_ROOT}"
    exec "$node_bin" --import tsx src/index.ts
  fi

  (
    cd "${PROJECT_ROOT}"
    PROJECT_ROOT_ENV="${PROJECT_ROOT}" NODE_BIN_ENV="${node_bin}" \
      nohup /bin/bash -lc 'cd "$PROJECT_ROOT_ENV" && exec "$NODE_BIN_ENV" --import tsx src/index.ts' >> "${LOG_FILE}" 2>&1 &
    local new_pid=$!
    if [[ -n "${new_pid}" && "${new_pid}" -gt 0 ]]; then
      echo "${new_pid}" > "${PID_FILE}"
    else
      echo "Failed to capture background PID." >> "${LOG_FILE}"
      exit 1
    fi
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

ensure_launch_agent
start_server
open_dashboard
