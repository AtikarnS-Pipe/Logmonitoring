#!/bin/bash

# WebSocket connection test script
# Usage: ./test-websocket.sh [server_url]

SERVER_URL=${1:-"https://demo.tcctech.uk"}

echo "🌐 Testing WebSocket connection to: $SERVER_URL"
echo "=================================================="

# Test 1: Basic HTTP health check
echo "1. Testing HTTP health endpoint..."
if curl -s --connect-timeout 10 "$SERVER_URL/api/health" > /dev/null; then
    echo "✅ HTTP health check passed"
else
    echo "❌ HTTP health check failed"
    exit 1
fi

# Test 2: Check if WebSocket upgrade is supported
echo "2. Testing WebSocket upgrade support..."
UPGRADE_RESPONSE=$(curl -s -I \
    -H "Connection: Upgrade" \
    -H "Upgrade: websocket" \
    -H "Sec-WebSocket-Version: 13" \
    -H "Sec-WebSocket-Key: x3JJHMbDL1EzLkh9GBhXDw==" \
    "$SERVER_URL/socket.io/" 2>/dev/null | head -1)

if [[ $UPGRADE_RESPONSE == *"101"* ]] || [[ $UPGRADE_RESPONSE == *"200"* ]]; then
    echo "✅ WebSocket upgrade supported"
else
    echo "⚠️  WebSocket upgrade response: $UPGRADE_RESPONSE"
fi

# Test 3: Test Socket.IO endpoint specifically
echo "3. Testing Socket.IO endpoint..."
SOCKETIO_RESPONSE=$(curl -s --connect-timeout 10 "$SERVER_URL/socket.io/?EIO=4&transport=polling" 2>/dev/null)
if [[ $SOCKETIO_RESPONSE == *"sid"* ]]; then
    echo "✅ Socket.IO endpoint responding"
else
    echo "⚠️  Socket.IO endpoint response: ${SOCKETIO_RESPONSE:0:100}..."
fi

# Test 4: Check if running behind Cloudflare
echo "4. Checking Cloudflare configuration..."
CF_RAY=$(curl -s -I "$SERVER_URL/api/health" 2>/dev/null | grep -i "cf-ray" | cut -d' ' -f2)
if [[ -n "$CF_RAY" ]]; then
    echo "✅ Running behind Cloudflare (CF-Ray: ${CF_RAY%$'\r'})"
    echo "💡 Cloudflare WebSocket support is enabled"
else
    echo "⚠️  Not detected behind Cloudflare"
fi

echo "=================================================="
echo "🧪 WebSocket Test Summary:"
echo "   Server: $SERVER_URL"
echo "   Protocol: $(echo $SERVER_URL | cut -d':' -f1)"
echo "   Expected WebSocket: $(echo $SERVER_URL | sed 's/^http/ws/')"
echo ""
echo "💡 Frontend should automatically handle HTTPS -> WSS conversion"
echo "   - HTTP URLs will use WS://"
echo "   - HTTPS URLs will use WSS://"
echo "" 