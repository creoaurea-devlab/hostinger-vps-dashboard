#!/usr/bin/env bash
# script: start_electron.sh
# Description: Starts the Hostinger VPS Dashboard in Electron mode

# Get the directory of this script, then go to the parent to reach dashboard
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
DASHBOARD_DIR="$ROOT_DIR/dashboard"

echo "=========================================="
echo " Starting Hostinger VPS Dashboard (Electron)"
echo "=========================================="

cd "$DASHBOARD_DIR" || {
  echo "Error: Could not find dashboard directory at $DASHBOARD_DIR"
  exit 1
}

# Ensure dependencies exist
if [ ! -d "node_modules" ]; then
  echo "Dependencies not found. Running npm install..."
  npm install
fi

# Run the electron script
echo "Launching Electron app..."
npm run start:electron
