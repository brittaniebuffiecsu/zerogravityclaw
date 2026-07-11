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
MIN_DISK_MB="${GRAVITYCLAW_MIN_DISK_MB:-256}"
MIN_MEMORY_MB="${GRAVITYCLAW_MIN_MEMORY_MB:-384}"
AGENT_INSTALLED_THIS_RUN=0
AUTOCLEAN_DISK="${GRAVITYCLAW_AUTOCLEAN_DISK:-1}"

# Public builds default to dashboard-only mode unless explicitly overridden.
if [[ "${BUILD_TYPE:-}" == "public" && -z "${GRAVITYCLAW_DISABLE_TELEGRAM:-}" ]]; then
  export GRAVITYCLAW_DISABLE_TELEGRAM=1
fi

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

free_disk_mb() {
  local output
  output="$(df -k "${PROJECT_ROOT}" 2>/dev/null | tail -n 1 || true)"
  local available_kb
  available_kb="$(printf '%s\n' "${output}" | awk '{print $4}')"
  if [[ "${available_kb}" =~ ^[0-9]+$ ]]; then
    echo $((available_kb / 1024))
    return 0
  fi
  echo "-1"
}

free_memory_mb() {
  if ! command -v vm_stat >/dev/null 2>&1; then
    echo "-1"
    return
  fi

  local page_size
  page_size="$(vm_stat | awk '/page size of/{for(i=1;i<=NF;i++){if($i=="of"){print $(i+1); exit}}}' | tr -cd '0-9')"
  local free_pages
  free_pages="$(vm_stat | awk '/Pages free:/{gsub("\\.","",$3); print $3; exit}')"
  local speculative_pages
  speculative_pages="$(vm_stat | awk '/Pages speculative:/{gsub("\\.","",$3); print $3; exit}')"
  local inactive_pages
  inactive_pages="$(vm_stat | awk '/Pages inactive:/{gsub("\\.","",$3); print $3; exit}')"
  local purgeable_pages
  purgeable_pages="$(vm_stat | awk '/Pages purgeable:/{gsub("\\.","",$3); print $3; exit}')"

  if [[ ! "${page_size}" =~ ^[0-9]+$ ]]; then
    echo "-1"
    return
  fi
  if [[ ! "${free_pages}" =~ ^[0-9]+$ ]]; then
    free_pages=0
  fi
  if [[ ! "${speculative_pages}" =~ ^[0-9]+$ ]]; then
    speculative_pages=0
  fi
  if [[ ! "${inactive_pages}" =~ ^[0-9]+$ ]]; then
    inactive_pages=0
  fi
  if [[ ! "${purgeable_pages}" =~ ^[0-9]+$ ]]; then
    purgeable_pages=0
  fi

  local total_free_pages=$((free_pages + speculative_pages + inactive_pages + purgeable_pages))
  echo $(((total_free_pages * page_size) / 1024 / 1024))
}

auto_cleanup_disk_artifacts() {
  echo "Low disk detected. Running auto-cleanup for generated artifacts..."

  if [[ -d "${PROJECT_ROOT}/output" ]]; then
    find "${PROJECT_ROOT}/output" -mindepth 1 -delete 2>/dev/null || true
  fi

  if [[ -d "${PROJECT_ROOT}/dist/releases" ]]; then
    find "${PROJECT_ROOT}/dist/releases" -mindepth 1 -delete 2>/dev/null || true
  fi

  if [[ -d "${PROJECT_ROOT}/dist" ]]; then
    find "${PROJECT_ROOT}/dist" -maxdepth 1 -type f -name "*.zip" -delete 2>/dev/null || true
  fi

  for log_file in "${PROJECT_ROOT}/server.log" "${PROJECT_ROOT}/server.error.log" "${PROJECT_ROOT}/tunnel.log"; do
    if [[ -f "${log_file}" ]]; then
      : > "${log_file}" || true
    fi
  done
}

ensure_disk_space() {
  local free_mb
  free_mb="$(free_disk_mb)"
  if [[ "${free_mb}" =~ ^[0-9]+$ ]] && [[ "${free_mb}" -ge 0 ]] && [[ "${free_mb}" -lt "${MIN_DISK_MB}" ]] && [[ "${AUTOCLEAN_DISK}" == "1" ]]; then
    auto_cleanup_disk_artifacts
    free_mb="$(free_disk_mb)"
  fi

  if [[ "${free_mb}" =~ ^[0-9]+$ ]] && [[ "${free_mb}" -ge 0 ]] && [[ "${free_mb}" -lt "${MIN_DISK_MB}" ]]; then
    echo "Insufficient disk space: ${free_mb}MB free (minimum ${MIN_DISK_MB}MB required)."
    echo "Free space and rerun start to keep localhost stable."
    exit 1
  fi
}

ensure_memory_headroom() {
  local free_mb
  free_mb="$(free_memory_mb)"
  if [[ "${free_mb}" =~ ^[0-9]+$ ]] && [[ "${free_mb}" -ge 0 ]] && [[ "${free_mb}" -lt "${MIN_MEMORY_MB}" ]]; then
    echo "Insufficient free memory: ${free_mb}MB free (minimum ${MIN_MEMORY_MB}MB required)."
    echo "Close memory-heavy apps and rerun start to avoid crash loops."
    exit 1
  fi
}

find_node() {
  is_node_usable() {
    local candidate="$1"
    [[ -n "${candidate}" && -x "${candidate}" ]] || return 1
    "${candidate}" --version >/dev/null 2>&1
  }

  if [[ -n "${GRAVITYCLAW_NODE_BIN:-}" ]]; then
    if is_node_usable "${GRAVITYCLAW_NODE_BIN}"; then
      printf '%s\n' "${GRAVITYCLAW_NODE_BIN}"
      return 0
    fi
    echo "Configured GRAVITYCLAW_NODE_BIN is not usable (${GRAVITYCLAW_NODE_BIN}); falling back to system node lookup." >&2
  fi

  if command -v node >/dev/null 2>&1; then
    local node_path
    node_path="$(command -v node)"
    if is_node_usable "${node_path}"; then
      printf '%s\n' "${node_path}"
      return 0
    fi
  fi

  # When launched from a macOS app bundle, shell init files may not be loaded.
  if [[ -s "${HOME}/.nvm/nvm.sh" ]]; then
    # shellcheck source=/dev/null
    . "${HOME}/.nvm/nvm.sh"
    if command -v node >/dev/null 2>&1; then
      local node_path
      node_path="$(command -v node)"
      if is_node_usable "${node_path}"; then
        printf '%s\n' "${node_path}"
        return 0
      fi
    fi
  fi

  local candidates=(
    "/opt/homebrew/bin/node"
    "/usr/local/bin/node"
    "/usr/bin/node"
  )

  for candidate in "${candidates[@]}"; do
    if is_node_usable "${candidate}"; then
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

  if /bin/bash "${installer}" >/dev/null 2>&1; then
    if launch_agent_loaded; then
      AGENT_INSTALLED_THIS_RUN=1
    fi
  else
    echo "Could not auto-install launch agent. You can run app:launchd:install manually."
  fi
}

start_server() {
  local node_bin
  if ! node_bin="$(find_node)"; then
    echo "Could not find node. Install Node.js or set GRAVITYCLAW_NODE_BIN."
    exit 1
  fi

  ensure_disk_space
  ensure_memory_headroom

  mkdir -p "${PROJECT_ROOT}/data"
  touch "${LOG_FILE}"

  if [[ "${AGENT_INSTALLED_THIS_RUN}" == "1" && "${LAUNCHED_BY_AGENT}" != "1" ]]; then
    if wait_for_boot; then
      echo "Started GravityClaw (PID $(cat "${PID_FILE}"))."
      return 0
    fi
    if launch_agent_loaded; then
      echo "LaunchAgent installed. Startup has been delegated to launchd."
      echo "Dashboard: ${DASHBOARD_URL}"
      return 0
    fi
    rm -f "${PID_FILE}"
    echo "GravityClaw failed to start after launch-agent install. Check ${LOG_FILE}."
    exit 1
  fi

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
