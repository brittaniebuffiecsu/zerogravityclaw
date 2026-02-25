#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
LABEL="com.gravityclaw.autostart"
PLIST_PATH="${HOME}/Library/LaunchAgents/${LABEL}.plist"
LOG_STDOUT="${PROJECT_ROOT}/server.log"
LOG_STDERR="${PROJECT_ROOT}/server.error.log"

print_status() {
  if /bin/launchctl print "gui/$(id -u)/${LABEL}" >/dev/null 2>&1; then
    echo "LaunchAgent is installed and loaded: ${LABEL}"
  elif [[ -f "${PLIST_PATH}" ]]; then
    echo "LaunchAgent plist exists but is not loaded: ${PLIST_PATH}"
  else
    echo "LaunchAgent is not installed."
  fi
}

uninstall_agent() {
  /bin/launchctl bootout "gui/$(id -u)" "${PLIST_PATH}" >/dev/null 2>&1 || true
  rm -f "${PLIST_PATH}"
  echo "Removed LaunchAgent: ${LABEL}"
}

install_agent() {
  mkdir -p "$(dirname "${PLIST_PATH}")"

  cat > "${PLIST_PATH}" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>

  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>${PROJECT_ROOT}/scripts/start-gravityclaw.sh</string>
  </array>

  <key>EnvironmentVariables</key>
  <dict>
    <key>GRAVITYCLAW_NO_OPEN</key>
    <string>1</string>
    <key>GRAVITYCLAW_LAUNCHED_BY_AGENT</key>
    <string>1</string>
    <key>GRAVITYCLAW_DISABLE_TELEGRAM</key>
    <string>${GRAVITYCLAW_DISABLE_TELEGRAM:-0}</string>
    <key>BUILD_TYPE</key>
    <string>${BUILD_TYPE:-personal}</string>
  </dict>

  <key>WorkingDirectory</key>
  <string>${PROJECT_ROOT}</string>

  <key>RunAtLoad</key>
  <true/>

  <key>KeepAlive</key>
  <true/>

  <key>StandardOutPath</key>
  <string>${LOG_STDOUT}</string>

  <key>StandardErrorPath</key>
  <string>${LOG_STDERR}</string>
</dict>
</plist>
PLIST

  /bin/launchctl bootout "gui/$(id -u)" "${PLIST_PATH}" >/dev/null 2>&1 || true
  /bin/launchctl bootstrap "gui/$(id -u)" "${PLIST_PATH}"
  /bin/launchctl enable "gui/$(id -u)/${LABEL}" >/dev/null 2>&1 || true

  echo "Installed LaunchAgent: ${LABEL}"
  echo "Auto-start at login is enabled."
  echo "Plist: ${PLIST_PATH}"
  echo "Logs:"
  echo "  - ${LOG_STDOUT}"
  echo "  - ${LOG_STDERR}"
}

case "${1:-}" in
  --uninstall)
    uninstall_agent
    ;;
  --status)
    print_status
    ;;
  "")
    install_agent
    ;;
  *)
    echo "Usage: bash scripts/install-launch-agent.sh [--status|--uninstall]"
    exit 1
    ;;
esac
