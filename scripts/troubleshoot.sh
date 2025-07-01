#!/bin/bash

# Container Log Monitor Troubleshooting Script

set -e

PORT=${PORT:-5001}
BASE_URL="http://localhost:$PORT"

echo "🔧 Container Log Monitor Troubleshooting"
echo "=========================================="

# Check if server is running
echo "🔍 Checking server status..."
if ! curl -s -f "$BASE_URL/api/health" >/dev/null; then
    echo "❌ Server is not responding at $BASE_URL"
    echo "   Make sure the container log monitor is running:"
    echo "   ./scripts/deploy.sh"
    exit 1
fi

echo "✅ Server is running"

# Get detailed status
echo ""
echo "📊 Getting detailed monitoring status..."
DETAILED_STATUS=$(curl -s "$BASE_URL/api/docker/monitor/status/detailed")

if [ $? -eq 0 ]; then
    echo "$DETAILED_STATUS" | jq . 2>/dev/null || echo "$DETAILED_STATUS"
    
    # Check if there are any locks
    LOCKED_COUNT=$(echo "$DETAILED_STATUS" | jq -r '.data.totalLocks // 0' 2>/dev/null || echo "0")
    
    if [ "$LOCKED_COUNT" -gt 0 ]; then
        echo ""
        echo "⚠️  Found $LOCKED_COUNT locked containers"
        echo "🔧 Would you like to clear all locks? (y/N)"
        read -r response
        
        if [[ "$response" =~ ^[Yy]$ ]]; then
            echo "🧹 Clearing all locks..."
            CLEAR_RESULT=$(curl -s -X POST "$BASE_URL/api/docker/monitor/clear-locks")
            echo "$CLEAR_RESULT" | jq . 2>/dev/null || echo "$CLEAR_RESULT"
            echo "✅ Locks cleared"
        fi
    else
        echo "✅ No locked containers found"
    fi
else
    echo "❌ Failed to get detailed status"
fi

# Function to check specific container
check_container() {
    local container_id="$1"
    echo ""
    echo "🔍 Checking container: $container_id"
    
    LOCK_STATUS=$(curl -s "$BASE_URL/api/docker/containers/$container_id/monitor/lock-status")
    if [ $? -eq 0 ]; then
        echo "$LOCK_STATUS" | jq . 2>/dev/null || echo "$LOCK_STATUS"
        
        # Check if container can start monitoring
        CAN_START=$(echo "$LOCK_STATUS" | jq -r '.data.canStart // false' 2>/dev/null)
        IS_LOCKED=$(echo "$LOCK_STATUS" | jq -r '.data.isLocked // false' 2>/dev/null)
        
        if [ "$IS_LOCKED" = "true" ]; then
            echo "🔒 Container is locked"
            echo "🔧 Would you like to force stop and clear the lock? (y/N)"
            read -r response
            
            if [[ "$response" =~ ^[Yy]$ ]]; then
                echo "🔨 Force stopping monitoring..."
                FORCE_RESULT=$(curl -s -X POST "$BASE_URL/api/docker/containers/$container_id/monitor/force-stop")
                echo "$FORCE_RESULT" | jq . 2>/dev/null || echo "$FORCE_RESULT"
                echo "✅ Force stop completed"
            fi
        elif [ "$CAN_START" = "true" ]; then
            echo "✅ Container is ready for monitoring"
        else
            echo "ℹ️  Container is currently being monitored normally"
        fi
    else
        echo "❌ Failed to check container lock status"
    fi
}

# Check if a specific container ID was provided
if [ $# -eq 1 ]; then
    check_container "$1"
    exit 0
fi

# Interactive mode - ask user what to do
echo ""
echo "🤔 What would you like to do?"
echo "1. Check specific container"
echo "2. List all containers"
echo "3. Clear all locks"
echo "4. Exit"
echo ""
read -p "Choose an option (1-4): " choice

case $choice in
    1)
        echo ""
        read -p "Enter container ID: " container_id
        if [ -n "$container_id" ]; then
            check_container "$container_id"
        else
            echo "❌ No container ID provided"
        fi
        ;;
    2)
        echo ""
        echo "📦 All containers:"
        curl -s "$BASE_URL/api/docker/containers" | jq -r '.data[] | "\(.id) - \(.name) (\(.state))"' 2>/dev/null || echo "Failed to get containers"
        ;;
    3)
        echo ""
        echo "🧹 Clearing all locks..."
        CLEAR_RESULT=$(curl -s -X POST "$BASE_URL/api/docker/monitor/clear-locks")
        echo "$CLEAR_RESULT" | jq . 2>/dev/null || echo "$CLEAR_RESULT"
        echo "✅ All locks cleared"
        ;;
    4)
        echo "👋 Goodbye!"
        exit 0
        ;;
    *)
        echo "❌ Invalid option"
        exit 1
        ;;
esac

echo ""
echo "🎉 Troubleshooting completed!"
echo ""
echo "💡 Common solutions:"
echo "   • If container is locked: Use force-stop to clear the lock"
echo "   • If monitoring won't start: Wait 30 seconds for locks to auto-expire"
echo "   • If issues persist: Restart the service with ./scripts/deploy.sh" 