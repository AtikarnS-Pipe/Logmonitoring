#!/bin/bash

# Server Debug Script for Container Log Monitor
# Run this on your server to diagnose 500 errors

echo "🔍 CONTAINER LOG MONITOR - SERVER DIAGNOSTIC"
echo "============================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Server URL - modify this to match your server
SERVER_URL="https://demo.tcctech.uk"
CONTAINER_NAME="container-log-monitor"

echo -e "${BLUE}1. CHECKING DEPLOYMENT STATUS${NC}"
echo "=================================="

# Check if container is running
if docker ps | grep -q "$CONTAINER_NAME"; then
    echo -e "${GREEN}✅ Container '$CONTAINER_NAME' is running${NC}"
else
    echo -e "${RED}❌ Container '$CONTAINER_NAME' is not running${NC}"
    echo "Run: docker compose up -d"
    exit 1
fi

# Check container health
HEALTH_STATUS=$(docker inspect --format='{{.State.Health.Status}}' $CONTAINER_NAME 2>/dev/null || echo "no-health-check")
echo "Health Status: $HEALTH_STATUS"

echo ""
echo -e "${BLUE}2. CHECKING RECENT CONTAINER LOGS${NC}"
echo "=================================="
echo "Last 20 lines from container:"
docker logs $CONTAINER_NAME --tail 20
echo ""

echo -e "${BLUE}3. TESTING API ENDPOINTS${NC}"
echo "========================="

# Test health endpoint
echo -n "Testing health endpoint... "
HEALTH_RESPONSE=$(curl -s -w "HTTPSTATUS:%{http_code}" "$SERVER_URL/api/health" 2>/dev/null)
HEALTH_HTTP_CODE=$(echo $HEALTH_RESPONSE | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
HEALTH_BODY=$(echo $HEALTH_RESPONSE | sed -e 's/HTTPSTATUS:.*//g')

if [ "$HEALTH_HTTP_CODE" -eq 200 ]; then
    echo -e "${GREEN}✅ PASS${NC} ($HEALTH_HTTP_CODE)"
else
    echo -e "${RED}❌ FAIL${NC} ($HEALTH_HTTP_CODE)"
    echo "Response: $HEALTH_BODY"
fi

# Test containers endpoint
echo -n "Testing containers endpoint... "
CONTAINERS_RESPONSE=$(curl -s -w "HTTPSTATUS:%{http_code}" "$SERVER_URL/api/docker/containers" 2>/dev/null)
CONTAINERS_HTTP_CODE=$(echo $CONTAINERS_RESPONSE | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
CONTAINERS_BODY=$(echo $CONTAINERS_RESPONSE | sed -e 's/HTTPSTATUS:.*//g')

if [ "$CONTAINERS_HTTP_CODE" -eq 200 ]; then
    echo -e "${GREEN}✅ PASS${NC} ($CONTAINERS_HTTP_CODE)"
    # Extract first container ID for testing
    FIRST_CONTAINER_ID=$(echo "$CONTAINERS_BODY" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo "Found containers, first ID: ${FIRST_CONTAINER_ID:0:12}..."
else
    echo -e "${RED}❌ FAIL${NC} ($CONTAINERS_HTTP_CODE)"
    echo "Response: $CONTAINERS_BODY"
    FIRST_CONTAINER_ID=""
fi

echo ""
echo -e "${BLUE}4. TESTING LOG MONITORING (if container found)${NC}"
echo "=============================================="

if [ -n "$FIRST_CONTAINER_ID" ]; then
    echo "Testing with container: $FIRST_CONTAINER_ID"
    
    # Test lock status
    echo -n "Checking lock status... "
    LOCK_RESPONSE=$(curl -s -w "HTTPSTATUS:%{http_code}" "$SERVER_URL/api/docker/containers/$FIRST_CONTAINER_ID/monitor/lock-status" 2>/dev/null)
    LOCK_HTTP_CODE=$(echo $LOCK_RESPONSE | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
    LOCK_BODY=$(echo $LOCK_RESPONSE | sed -e 's/HTTPSTATUS:.*//g')
    
    if [ "$LOCK_HTTP_CODE" -eq 200 ]; then
        echo -e "${GREEN}✅ PASS${NC} ($LOCK_HTTP_CODE)"
        echo "Lock status: $LOCK_BODY"
    else
        echo -e "${RED}❌ FAIL${NC} ($LOCK_HTTP_CODE)"
        echo "Response: $LOCK_BODY"
    fi
    
    # Test starting log monitoring
    echo -n "Testing start log monitoring... "
    START_RESPONSE=$(curl -s -w "HTTPSTATUS:%{http_code}" -X POST "$SERVER_URL/api/docker/containers/$FIRST_CONTAINER_ID/monitor/start" 2>/dev/null)
    START_HTTP_CODE=$(echo $START_RESPONSE | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
    START_BODY=$(echo $START_RESPONSE | sed -e 's/HTTPSTATUS:.*//g')
    
    if [ "$START_HTTP_CODE" -eq 200 ]; then
        echo -e "${GREEN}✅ PASS${NC} ($START_HTTP_CODE)"
        
        # Test stopping log monitoring
        echo -n "Testing stop log monitoring... "
        STOP_RESPONSE=$(curl -s -w "HTTPSTATUS:%{http_code}" -X POST "$SERVER_URL/api/docker/containers/$FIRST_CONTAINER_ID/monitor/stop" 2>/dev/null)
        STOP_HTTP_CODE=$(echo $STOP_RESPONSE | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
        
        if [ "$STOP_HTTP_CODE" -eq 200 ]; then
            echo -e "${GREEN}✅ PASS${NC} ($STOP_HTTP_CODE)"
        else
            echo -e "${RED}❌ FAIL${NC} ($STOP_HTTP_CODE)"
        fi
    else
        echo -e "${RED}❌ FAIL${NC} ($START_HTTP_CODE)"
        echo "Response: $START_BODY"
        echo ""
        echo -e "${YELLOW}🔍 This is likely the source of your 500 error!${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  No containers found to test with${NC}"
fi

echo ""
echo -e "${BLUE}5. CHECKING DOCKER SOCKET ACCESS${NC}"
echo "================================="

# Check Docker socket permissions inside container
echo "Testing Docker socket access from inside container:"
docker exec $CONTAINER_NAME ls -la /var/run/docker.sock 2>/dev/null || echo "Could not check socket permissions"
echo ""
docker exec $CONTAINER_NAME docker ps --format "table {{.Names}}\t{{.Status}}" 2>/dev/null || echo "Docker command failed inside container"

echo ""
echo -e "${BLUE}6. CHECKING FOR ERRORS IN LOGS${NC}"
echo "==============================="
echo "Searching for ERROR patterns in recent logs:"
docker logs $CONTAINER_NAME --tail 100 | grep -i error | tail -10 || echo "No recent errors found"

echo ""
echo -e "${BLUE}7. SYSTEM INFORMATION${NC}"
echo "====================="
echo "Docker version:"
docker --version
echo ""
echo "Container resource usage:"
docker stats $CONTAINER_NAME --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}"

echo ""
echo -e "${BLUE}8. RECOMMENDATIONS${NC}"
echo "=================="

if [ "$HEALTH_HTTP_CODE" -ne 200 ]; then
    echo -e "${RED}❌ Health endpoint failing - check if latest code is deployed${NC}"
elif [ "$CONTAINERS_HTTP_CODE" -ne 200 ]; then
    echo -e "${RED}❌ Docker API failing - check Docker socket permissions${NC}"
elif [ -n "$FIRST_CONTAINER_ID" ] && [ "$START_HTTP_CODE" -ne 200 ]; then
    echo -e "${RED}❌ Log monitoring failing - check container logs above${NC}"
    echo "Try running: docker logs $CONTAINER_NAME --tail 50"
else
    echo -e "${GREEN}✅ All tests passed - API should be working${NC}"
fi

echo ""
echo "🔧 Quick fixes to try:"
echo "1. Restart container: docker compose restart"
echo "2. View full logs: docker logs $CONTAINER_NAME"
echo "3. Check code version: git log --oneline -5"
echo "4. Rebuild if needed: docker compose down && docker compose up -d --build" 