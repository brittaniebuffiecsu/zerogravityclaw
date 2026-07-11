#!/usr/bin/env bash

echo "Unloading launchd agent (disabling auto-restart)..."
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.gravityclaw.autostart.plist 2>/dev/null || true

echo "Killing all ZGC related processes..."
pkill -f "ZeroGravityClaw-Personal" || true
pkill -f "gravityclaw-desktop" || true
pkill -f "src/index.ts" || true
pkill -f "dist-electron/main.js" || true

echo "System offline."
