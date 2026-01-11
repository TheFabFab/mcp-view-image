#!/usr/bin/env bash
# Launcher script for View Image MCP server (macOS/Linux)
# Usage: ./run.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Run the server using ts-node for development
exec node -r ts-node/register ./src/index.ts
