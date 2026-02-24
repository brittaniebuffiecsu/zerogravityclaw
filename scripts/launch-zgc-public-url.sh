#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PORT="${PORT:-3333}"
LOCAL_URL="http://localhost:${PORT}"
ALLOW_LOCALTUNNEL_FALLBACK="${GRAVITYCLAW_ALLOW_LOCALTUNNEL_FALLBACK:-0}"
ALLOW_DNS_BYPASS_VALIDATION="${GRAVITYCLAW_ALLOW_DNS_BYPASS_VALIDATION:-1}"
CLOUDFLARE_MAX_ATTEMPTS="${GRAVITYCLAW_CLOUDFLARE_MAX_ATTEMPTS:-4}"

TUNNEL_PID_FILE="${PROJECT_ROOT}/.gravityclaw-tunnel.pid"
TUNNEL_LOG_FILE="${PROJECT_ROOT}/tunnel.log"
TUNNEL_URL_FILE="${PROJECT_ROOT}/tunnel.txt"

APP_START_SCRIPT="${PROJECT_ROOT}/scripts/start-gravityclaw.sh"

is_pid_running() {
  local pid="${1:-}"
  [[ "${pid}" =~ ^[0-9]+$ ]] || return 1
  kill -0 "${pid}" 2>/dev/null
}

kill_pid_if_running() {
  local pid="${1:-}"
  if ! is_pid_running "${pid}"; then
    return 0
  fi

  kill "${pid}" 2>/dev/null || true
  sleep 0.3
  if is_pid_running "${pid}"; then
    kill -9 "${pid}" 2>/dev/null || true
  fi
}

copy_to_clipboard() {
  local value="${1:-}"
  if [[ -z "${value}" ]]; then
    return 1
  fi

  if command -v pbcopy >/dev/null 2>&1; then
    printf "%s" "${value}" | pbcopy
    return 0
  fi

  return 1
}

find_cloudflared() {
  if [[ -n "${GRAVITYCLAW_CLOUDFLARED_BIN:-}" && -x "${GRAVITYCLAW_CLOUDFLARED_BIN}" ]]; then
    printf "%s\n" "${GRAVITYCLAW_CLOUDFLARED_BIN}"
    return 0
  fi

  if command -v cloudflared >/dev/null 2>&1; then
    command -v cloudflared
    return 0
  fi

  local candidates=(
    "/opt/homebrew/bin/cloudflared"
    "/usr/local/bin/cloudflared"
    "/usr/bin/cloudflared"
  )

  local candidate
  for candidate in "${candidates[@]}"; do
    if [[ -x "${candidate}" ]]; then
      printf "%s\n" "${candidate}"
      return 0
    fi
  done

  return 1
}

find_npx() {
  if [[ -n "${GRAVITYCLAW_NPX_BIN:-}" && -x "${GRAVITYCLAW_NPX_BIN}" ]]; then
    printf "%s\n" "${GRAVITYCLAW_NPX_BIN}"
    return 0
  fi

  if command -v npx >/dev/null 2>&1; then
    command -v npx
    return 0
  fi

  local candidates=(
    "/opt/homebrew/bin/npx"
    "/usr/local/bin/npx"
    "/usr/bin/npx"
  )

  local candidate
  for candidate in "${candidates[@]}"; do
    if [[ -x "${candidate}" ]]; then
      printf "%s\n" "${candidate}"
      return 0
    fi
  done

  return 1
}

find_node() {
  if [[ -n "${GRAVITYCLAW_NODE_BIN:-}" && -x "${GRAVITYCLAW_NODE_BIN}" ]]; then
    printf "%s\n" "${GRAVITYCLAW_NODE_BIN}"
    return 0
  fi

  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi

  local candidates=(
    "/opt/homebrew/bin/node"
    "/usr/local/bin/node"
    "/usr/bin/node"
  )

  local candidate
  for candidate in "${candidates[@]}"; do
    if [[ -x "${candidate}" ]]; then
      printf "%s\n" "${candidate}"
      return 0
    fi
  done

  return 1
}

kill_existing_tunnel() {
  local existing_pid
  existing_pid="$(cat "${TUNNEL_PID_FILE}" 2>/dev/null || true)"
  kill_pid_if_running "${existing_pid}"

  if command -v pgrep >/dev/null 2>&1; then
    local pid
    while IFS= read -r pid; do
      kill_pid_if_running "${pid}"
    done < <(pgrep -f "cloudflared tunnel --url ${LOCAL_URL}" || true)

    while IFS= read -r pid; do
      kill_pid_if_running "${pid}"
    done < <(pgrep -f "localtunnel --port ${PORT}" || true)
  fi

  rm -f "${TUNNEL_PID_FILE}"
}

wait_for_local_dashboard() {
  for _ in {1..40}; do
    if command -v curl >/dev/null 2>&1; then
      if curl --silent --show-error --fail --max-time 2 "${LOCAL_URL}/api/status" >/dev/null 2>&1; then
        return 0
      fi
    fi
    sleep 0.5
  done

  return 1
}

extract_cloudflare_url() {
  sed -nE 's/.*(https:\/\/[-a-z0-9]+\.trycloudflare\.com).*/\1/p' "${TUNNEL_LOG_FILE}" | head -n 1
}

extract_localtunnel_url() {
  sed -nE 's/.*(https:\/\/[-a-z0-9]+\.loca\.lt).*/\1/p' "${TUNNEL_LOG_FILE}" | head -n 1
}

extract_host_from_url() {
  local url="${1:-}"
  url="${url#https://}"
  url="${url#http://}"
  url="${url%%/*}"
  printf "%s" "${url}"
}

resolve_host_with_public_dns() {
  local host="${1:-}"
  [[ -n "${host}" ]] || return 1
  command -v dig >/dev/null 2>&1 || return 1

  local ip
  ip="$(dig +short "${host}" @1.1.1.1 | awk 'NF { print; exit }')"
  [[ -n "${ip}" ]] || return 1
  printf "%s" "${ip}"
}

probe_public_status_code() {
  local url="${1:-}"
  [[ -n "${url}" ]] || {
    printf "000"
    return 0
  }

  local endpoint="${url%/}/api/status"
  local code
  code="$(curl --silent --output /dev/null --write-out "%{http_code}" --max-time 5 "${endpoint}" || true)"

  if [[ "${code}" != "000" ]]; then
    printf "%s" "${code}"
    return 0
  fi

  if [[ "${ALLOW_DNS_BYPASS_VALIDATION}" == "1" && "${url}" == *".trycloudflare.com"* ]]; then
    local host ip
    host="$(extract_host_from_url "${url}")"
    ip="$(resolve_host_with_public_dns "${host}" || true)"
    if [[ -n "${ip}" ]]; then
      code="$(curl --silent --output /dev/null --write-out "%{http_code}" --max-time 5 --resolve "${host}:443:${ip}" "${endpoint}" || true)"
      if [[ "${code}" != "000" ]]; then
        printf "%s" "${code}"
        return 0
      fi
    fi
  fi

  printf "000"
}

needs_dns_warning_for_cloudflare() {
  local url="${1:-}"
  [[ "${url}" == *".trycloudflare.com"* ]] || return 1
  command -v dig >/dev/null 2>&1 || return 1

  local host default_ip public_ip
  host="$(extract_host_from_url "${url}")"
  [[ -n "${host}" ]] || return 1

  default_ip="$(dig +short "${host}" | awk 'NF { print; exit }')"
  public_ip="$(dig +short "${host}" @1.1.1.1 | awk 'NF { print; exit }')"

  [[ -z "${default_ip}" && -n "${public_ip}" ]]
}

wait_for_public_url_ready() {
  local url="${1:-}"
  local pid="${2:-}"

  [[ -n "${url}" ]] || return 1

  # Try for ~35 seconds for the edge route to become healthy.
  for _ in {1..35}; do
    if [[ -n "${pid}" ]] && ! is_pid_running "${pid}"; then
      return 1
    fi

    if command -v curl >/dev/null 2>&1; then
      local code
      code="$(probe_public_status_code "${url}")"
      case "${code}" in
        200|301|302|307|308|401|403)
          return 0
          ;;
        502|503|504|530)
          # edge route exists but origin is not yet healthy
          ;;
      esac
    fi
    sleep 1
  done

  return 1
}

start_cloudflare_tunnel() {
  local cloudflared_bin="${1:-}"
  [[ -x "${cloudflared_bin}" ]] || return 1

  : > "${TUNNEL_LOG_FILE}"
  nohup "${cloudflared_bin}" tunnel --url "${LOCAL_URL}" > "${TUNNEL_LOG_FILE}" 2>&1 < /dev/null &
  local tunnel_pid=$!
  echo "${tunnel_pid}" > "${TUNNEL_PID_FILE}"

  for _ in {1..60}; do
    if ! is_pid_running "${tunnel_pid}"; then
      return 1
    fi
    local url
    url="$(extract_cloudflare_url)"
    if [[ -n "${url}" ]]; then
      printf "%s\n" "${url}" > "${TUNNEL_URL_FILE}"
      if wait_for_public_url_ready "${url}" "${tunnel_pid}"; then
        return 0
      fi
      return 1
    fi
    sleep 1
  done

  return 1
}

start_cloudflare_tunnel_with_retries() {
  local cloudflared_bin="${1:-}"
  local max_attempts="${2:-1}"
  local attempt

  for attempt in $(seq 1 "${max_attempts}"); do
    if start_cloudflare_tunnel "${cloudflared_bin}"; then
      return 0
    fi

    kill_existing_tunnel
    if [[ "${attempt}" -lt "${max_attempts}" ]]; then
      echo "Cloudflare quick tunnel attempt ${attempt}/${max_attempts} was not reachable. Retrying..."
      sleep 1
    fi
  done

  return 1
}

start_localtunnel_fallback() {
  local npx_bin="${1:-}"
  [[ -x "${npx_bin}" ]] || return 1

  local node_bin
  node_bin="$(find_node || true)"
  if [[ -z "${node_bin}" ]]; then
    return 1
  fi

  : > "${TUNNEL_LOG_FILE}"
  local node_dir
  node_dir="$(dirname "${node_bin}")"
  PATH="${node_dir}:${PATH}" nohup "${npx_bin}" -y localtunnel --port "${PORT}" > "${TUNNEL_LOG_FILE}" 2>&1 < /dev/null &
  local tunnel_pid=$!
  echo "${tunnel_pid}" > "${TUNNEL_PID_FILE}"

  for _ in {1..60}; do
    if ! is_pid_running "${tunnel_pid}"; then
      return 1
    fi
    local url
    url="$(extract_localtunnel_url)"
    if [[ -n "${url}" ]]; then
      printf "%s\n" "${url}" > "${TUNNEL_URL_FILE}"
      if wait_for_public_url_ready "${url}" "${tunnel_pid}"; then
        return 0
      fi
      return 1
    fi
    sleep 1
  done

  return 1
}

print_success() {
  local url="${1:-}"
  local copied="${2:-0}"

  echo ""
  echo "ZeroGravityClaw is live."
  echo "Local:  ${LOCAL_URL}"
  echo "Public: ${url}"
  echo "Saved:  ${TUNNEL_URL_FILE}"
  if [[ "${copied}" == "1" ]]; then
    echo "Clipboard: copied"
  else
    echo "Clipboard: unavailable (copy from line above)"
  fi

  if needs_dns_warning_for_cloudflare "${url}"; then
    echo "Warning: your current DNS resolver cannot resolve this Cloudflare URL."
    echo "Use DNS 1.1.1.1 or 8.8.8.8 to open it from this machine."
  fi
}

main() {
  kill_existing_tunnel

  if [[ ! -x "${APP_START_SCRIPT}" ]]; then
    echo "Missing start script: ${APP_START_SCRIPT}"
    exit 1
  fi

  GRAVITYCLAW_NO_OPEN=1 /bin/bash "${APP_START_SCRIPT}"

  if ! wait_for_local_dashboard; then
    echo "Dashboard did not become healthy at ${LOCAL_URL}."
    exit 1
  fi

  rm -f "${TUNNEL_URL_FILE}"

  local cloudflared_bin
  cloudflared_bin="$(find_cloudflared || true)"
  if [[ -n "${cloudflared_bin}" ]]; then
    if ! start_cloudflare_tunnel_with_retries "${cloudflared_bin}" "${CLOUDFLARE_MAX_ATTEMPTS}"; then
      if [[ "${ALLOW_LOCALTUNNEL_FALLBACK}" == "1" ]]; then
        echo "Cloudflare tunnel failed. Falling back to localtunnel."
        kill_existing_tunnel
        local npx_bin
        npx_bin="$(find_npx || true)"
        if [[ -z "${npx_bin}" ]] || ! start_localtunnel_fallback "${npx_bin}"; then
          echo "Could not start a public tunnel."
          echo "Check log: ${TUNNEL_LOG_FILE}"
          exit 1
        fi
      else
        echo "Cloudflare tunnel failed."
        echo "Check log: ${TUNNEL_LOG_FILE}"
        echo "Tip: if your DNS resolver blocks trycloudflare, switch DNS to 1.1.1.1 or 8.8.8.8."
        exit 1
      fi
    fi
  else
    if [[ "${ALLOW_LOCALTUNNEL_FALLBACK}" == "1" ]]; then
      echo "cloudflared not found. Falling back to localtunnel."
      local npx_bin
      npx_bin="$(find_npx || true)"
      if [[ -z "${npx_bin}" ]] || ! start_localtunnel_fallback "${npx_bin}"; then
        echo "Could not start a public tunnel."
        echo "Check log: ${TUNNEL_LOG_FILE}"
        exit 1
      fi
    else
      echo "cloudflared not found."
      echo "Install cloudflared first, or rerun with GRAVITYCLAW_ALLOW_LOCALTUNNEL_FALLBACK=1."
      exit 1
    fi
  fi

  local public_url
  public_url="$(cat "${TUNNEL_URL_FILE}" 2>/dev/null || true)"
  if [[ -z "${public_url}" ]]; then
    echo "Tunnel started but URL was not detected."
    echo "Check log: ${TUNNEL_LOG_FILE}"
    exit 1
  fi

  local copied="0"
  if copy_to_clipboard "${public_url}"; then
    copied="1"
  fi

  print_success "${public_url}" "${copied}"

  if command -v open >/dev/null 2>&1; then
    open "${LOCAL_URL}" >/dev/null 2>&1 || true
  fi
}

main "$@"
