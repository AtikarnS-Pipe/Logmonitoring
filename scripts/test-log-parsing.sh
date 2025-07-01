#!/bin/bash

# Test Log Parsing Fix
# This script tests if the timestamp parsing fix works correctly

echo "🧪 Testing Log Parsing Fix"
echo "=========================="

BASE_URL=${1:-"http://localhost:5001"}

# Test with a container
echo "1. Getting containers..."
CONTAINERS_RESPONSE=$(curl -s "$BASE_URL/api/docker/containers")
CONTAINER_ID=$(echo "$CONTAINERS_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$CONTAINER_ID" ]; then
    echo "❌ No containers found to test with"
    exit 1
fi

echo "Found container: ${CONTAINER_ID:0:12}..."

# Clear any existing locks
echo "2. Clearing locks..."
curl -s -X POST "$BASE_URL/api/docker/monitor/clear-locks" > /dev/null

# Start monitoring and watch logs
echo "3. Starting log monitoring..."
START_RESPONSE=$(curl -s -X POST "$BASE_URL/api/docker/containers/$CONTAINER_ID/monitor/start")
echo "Start response: $START_RESPONSE"

echo ""
echo "4. Monitoring container logs for timestamp parsing..."
echo "Watch the container logs to see if timestamps are now being extracted properly:"
echo ""
echo "docker logs container-log-monitor --tail 20 -f"
echo ""
echo "Look for lines like:"
echo "🕐 EXTRACTED TIMESTAMP: 2025-07-01T... | CLEAN LOG: ..."
echo ""
echo "Press Ctrl+C to stop, then run:"
echo "curl -X POST \"$BASE_URL/api/docker/containers/$CONTAINER_ID/monitor/stop\"" 