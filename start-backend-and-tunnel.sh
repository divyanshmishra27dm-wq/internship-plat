#!/bin/bash
# HDFC Career Hub - Start Backend Server and Cloudflare Tunnel

echo "🚀 Starting HDFC Backend Server on port 5001..."
cd "$(dirname "$0")/backend"
npm run dev &
BACKEND_PID=$!

sleep 2

echo "🌐 Starting Cloudflare Tunnel..."
/opt/homebrew/bin/cloudflared tunnel --url http://localhost:5003

# Cleanup on exit
kill $BACKEND_PID 2>/dev/null
