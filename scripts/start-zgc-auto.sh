#!/usr/bin/env bash
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Installing and starting launchd agent (enabling auto-restart)..."
bash "$PROJECT_DIR/scripts/install-launch-agent.sh"

echo "System online."
