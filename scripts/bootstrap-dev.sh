#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

echo "== ZeroZeroGravityClaw bootstrap =="

# 1) Node deps
if ! command -v node >/dev/null 2>&1; then
  echo "Node is not installed. Install Node 18+ (nvm recommended)." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm not found." >&2
  exit 1
fi

echo "Installing npm dependencies (npm ci)..."
npm ci

# 2) Create .env from example if missing
if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    echo "Creating .env from .env.example (please edit to add keys)..."
    cp .env.example .env
  else
    echo "No .env.example found — create .env manually." >&2
  fi
else
  echo ".env exists — skipping creation."
fi

# 3) Optional: Python venv for TTS server
if command -v python3 >/dev/null 2>&1; then
  if [ ! -d src/tts-server/venv ]; then
    echo "Creating Python venv for TTS server at src/tts-server/venv"
    python3 -m venv src/tts-server/venv
    echo "(Activate: source src/tts-server/venv/bin/activate)"
  else
    echo "Python venv already exists."
  fi
else
  echo "python3 not found; skip Python venv setup (required only for TTS)."
fi

# 4) MCP servers (optional)
START_MCP=0
for arg in "$@"; do
  if [ "$arg" = "--start-mcp" ]; then
    START_MCP=1
  fi
done

if [ "$START_MCP" -eq 1 ]; then
  echo "Starting MCP servers (GitHub, Filesystem, Puppeteer) via npx. Logs -> logs/mcp-*.log"
  mkdir -p logs
  # GitHub
  if command -v npx >/dev/null 2>&1; then
    nohup npx @modelcontextprotocol/server-github > logs/mcp-github.log 2>&1 &
    nohup npx @modelcontextprotocol/server-filesystem "$REPO_ROOT" > logs/mcp-fs.log 2>&1 &
    nohup npx @modelcontextprotocol/server-puppeteer > logs/mcp-puppeteer.log 2>&1 &
    echo "MCP servers started in background. Check logs/mcp-*.log"
  else
    echo "npx not found; cannot start MCP servers." >&2
  fi
else
  echo "MCP servers not started. To start them, re-run: ./scripts/bootstrap-dev.sh --start-mcp"
fi

# 5) Final notes
echo "Bootstrap complete. Run 'npm run dev' to start the app in watch mode." 
