#!/bin/bash
set -e

echo "Setting up Hermes Core internal microservice..."

HERMES_DIR="$(pwd)/src/hermes-core"

if [ ! -d "$HERMES_DIR" ]; then
    echo "Error: src/hermes-core directory not found."
    exit 1
fi

cd "$HERMES_DIR"

# Ensure uv is installed
if ! command -v uv &> /dev/null; then
    echo "Installing uv..."
    curl -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="$HOME/.cargo/bin:$PATH"
    export PATH="$HOME/.local/bin:$PATH"
fi

echo "Creating virtual environment..."
uv venv

echo "Installing dependencies..."
uv pip install -e ".[all]"

echo "Hermes Core setup complete!"
