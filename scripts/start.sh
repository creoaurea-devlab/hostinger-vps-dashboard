#!/bin/bash
###############################################################################
# Dashboard Startup Script
# - Launches the web dashboard using Node.js
###############################################################################

set -e

# Navigate to the dashboard directory where the application code resides
cd "$(dirname "$0")/../dashboard"

if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

echo "Starting the Dashboard..."
npm start
