#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

PORT="${PORT:-3333}"
DURATION_SEC="${1:-120}"
INTERVAL_SEC="${STABILITY_INTERVAL_SEC:-5}"
LABEL="${GRAVITYCLAW_LAUNCH_AGENT_LABEL:-com.gravityclaw.autostart}"

if ! [[ "${DURATION_SEC}" =~ ^[0-9]+$ ]] || [[ "${DURATION_SEC}" -lt 30 ]]; then
  echo "Usage: bash scripts/stability-check.sh [duration_seconds>=30]"
  exit 1
fi

if ! [[ "${INTERVAL_SEC}" =~ ^[0-9]+$ ]] || [[ "${INTERVAL_SEC}" -lt 1 ]]; then
  echo "Invalid STABILITY_INTERVAL_SEC=${INTERVAL_SEC}"
  exit 1
fi

max_steps=$((DURATION_SEC / INTERVAL_SEC))
if [[ "${max_steps}" -lt 1 ]]; then
  max_steps=1
fi

echo "🔎 ZGC Stability Check"
echo "  Duration: ${DURATION_SEC}s"
echo "  Interval: ${INTERVAL_SEC}s"
echo "  Endpoint: http://localhost:${PORT}/api/status"

initial_pid="$(pgrep -f "node --import tsx src/index.ts" | head -n1 || true)"
if [[ -z "${initial_pid}" ]]; then
  echo "❌ No running ZGC process found (node --import tsx src/index.ts)."
  exit 1
fi

launchctl_snapshot="$(/bin/launchctl print "gui/$(id -u)/${LABEL}" 2>/dev/null || true)"
initial_runs="$(printf '%s\n' "${launchctl_snapshot}" | awk -F'=' '/runs =/{gsub(/ /,"",$2); print $2; exit}')"
if [[ -z "${initial_runs}" ]]; then
  initial_runs="0"
fi

echo "  Initial PID: ${initial_pid}"
echo "  Initial launchd runs: ${initial_runs}"

failures=0
for step in $(seq 1 "${max_steps}"); do
  sleep "${INTERVAL_SEC}"

  current_pid="$(pgrep -f "node --import tsx src/index.ts" | head -n1 || true)"
  if [[ -z "${current_pid}" ]]; then
    echo "❌ Step ${step}/${max_steps}: process is not running."
    failures=$((failures + 1))
    break
  fi

  if [[ "${current_pid}" != "${initial_pid}" ]]; then
    echo "❌ Step ${step}/${max_steps}: PID changed (${initial_pid} -> ${current_pid})."
    failures=$((failures + 1))
    break
  fi

  if ! curl -fsS --max-time 3 "http://localhost:${PORT}/api/status" >/dev/null; then
    echo "❌ Step ${step}/${max_steps}: /api/status failed."
    failures=$((failures + 1))
    break
  fi

  echo "✅ Step ${step}/${max_steps}: healthy (PID ${current_pid})"
done

final_snapshot="$(/bin/launchctl print "gui/$(id -u)/${LABEL}" 2>/dev/null || true)"
final_runs="$(printf '%s\n' "${final_snapshot}" | awk -F'=' '/runs =/{gsub(/ /,"",$2); print $2; exit}')"
if [[ -z "${final_runs}" ]]; then
  final_runs="0"
fi

if [[ "${final_runs}" != "${initial_runs}" ]]; then
  echo "❌ launchd run count changed (${initial_runs} -> ${final_runs}) during stability window."
  failures=$((failures + 1))
fi

log_file="$(printf '%s\n' "${final_snapshot}" | awk -F'= ' '/stdout path =/{print $2; exit}')"
if [[ -n "${log_file}" && -f "${log_file}" ]]; then
  if tail -n 260 "${log_file}" | rg -q "ERR_MODULE_NOT_FOUND|EADDRINUSE|Fatal error during startup|Uncaught exception"; then
    echo "❌ Crash signature detected in recent logs (${log_file})."
    failures=$((failures + 1))
  fi
fi

if [[ "${failures}" -gt 0 ]]; then
  echo "❌ Stability check failed (${failures} issue(s))."
  exit 1
fi

echo "✅ Stability check passed."
