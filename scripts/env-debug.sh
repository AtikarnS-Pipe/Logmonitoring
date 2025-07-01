#!/bin/bash

# Environment Debug Script
# Run this to compare local vs production environment settings

echo "🔍 ENVIRONMENT DIAGNOSTIC TOOL"
echo "==============================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}1. DOCKER ENVIRONMENT COMPARISON${NC}"
echo "=================================="

echo "Local environment variables:"
echo "NODE_ENV: ${NODE_ENV:-'not set'}"
echo "PORT: ${PORT:-'not set'}"
echo ""

echo "Container environment (if running):"
if docker ps | grep -q "container-log-monitor"; then
    echo "Inside container environment:"
    docker exec container-log-monitor env | grep -E "(NODE_ENV|PORT)" || echo "No NODE_ENV/PORT found"
    echo ""
    
    echo "Container user and groups:"
    docker exec container-log-monitor id
    echo ""
    
    echo "Docker socket inside container:"
    docker exec container-log-monitor ls -la /var/run/docker.sock
    echo ""
    
    echo "Docker socket group ID:"
    docker exec container-log-monitor stat -c "%g" /var/run/docker.sock
    echo ""
else
    echo "❌ Container not running"
fi

echo -e "${BLUE}2. HOST SYSTEM DOCKER SETUP${NC}"
echo "============================" 

echo "Host Docker socket:"
ls -la /var/run/docker.sock 2>/dev/null || echo "Could not access Docker socket"
echo ""

echo "Host Docker socket group ID:"
stat -c "%g" /var/run/docker.sock 2>/dev/null || echo "Could not get group ID"
echo ""

echo "Docker version:"
docker --version
echo ""

echo "Docker daemon info:"
docker info --format "{{.ServerVersion}}" 2>/dev/null || echo "Could not get Docker info"
echo ""

echo -e "${BLUE}3. TESTING DOCKER ACCESS FROM CONTAINER${NC}"
echo "==========================================="

if docker ps | grep -q "container-log-monitor"; then
    echo "Testing Docker commands from inside container:"
    
    echo -n "docker ps: "
    if docker exec container-log-monitor docker ps >/dev/null 2>&1; then
        echo -e "${GREEN}✅ SUCCESS${NC}"
    else
        echo -e "${RED}❌ FAILED${NC}"
        echo "Error details:"
        docker exec container-log-monitor docker ps 2>&1 | head -3
    fi
    
    echo -n "docker version: "
    if docker exec container-log-monitor docker version >/dev/null 2>&1; then
        echo -e "${GREEN}✅ SUCCESS${NC}"
    else
        echo -e "${RED}❌ FAILED${NC}"
    fi
    
    echo -n "Container listing: "
    CONTAINER_COUNT=$(docker exec container-log-monitor docker ps -a --format "{{.Names}}" 2>/dev/null | wc -l)
    if [ "$CONTAINER_COUNT" -gt 0 ]; then
        echo -e "${GREEN}✅ SUCCESS${NC} ($CONTAINER_COUNT containers found)"
    else
        echo -e "${RED}❌ FAILED${NC} (no containers found)"
    fi
else
    echo "❌ Container not running - cannot test Docker access"
fi

echo ""
echo -e "${BLUE}4. API ENDPOINT TESTING${NC}"
echo "======================="

BASE_URL="http://localhost:5001"
if ! curl -s "$BASE_URL/api/health" >/dev/null 2>&1; then
    echo "❌ Local API not accessible - is container running?"
else
    echo "✅ Local API accessible"
    
    echo "Testing container listing API:"
    CONTAINERS_RESPONSE=$(curl -s "$BASE_URL/api/docker/containers" 2>/dev/null)
    if echo "$CONTAINERS_RESPONSE" | grep -q '"success":true'; then
        echo -e "${GREEN}✅ Container listing API works${NC}"
        CONTAINER_COUNT=$(echo "$CONTAINERS_RESPONSE" | grep -o '"id":"[^"]*"' | wc -l)
        echo "Found $CONTAINER_COUNT containers via API"
    else
        echo -e "${RED}❌ Container listing API failed${NC}"
        echo "Response: ${CONTAINERS_RESPONSE:0:200}..."
    fi
fi

echo ""
echo -e "${BLUE}5. RECOMMENDED PRODUCTION SERVER CHECKS${NC}"
echo "=========================================="

echo "On your production server, run these commands:"
echo ""
echo "# 1. Check if git pull got the latest changes"
echo "git log --oneline -5"
echo ""
echo "# 2. Check Docker socket permissions"
echo "ls -la /var/run/docker.sock"
echo "stat -c \"%g\" /var/run/docker.sock"
echo ""
echo "# 3. Check if container can access Docker"
echo "docker exec container-log-monitor docker ps"
echo ""
echo "# 4. Check container environment"
echo "docker exec container-log-monitor env | grep NODE_ENV"
echo ""
echo "# 5. Check recent container logs for errors"
echo "docker logs container-log-monitor --tail 20"
echo ""
echo "# 6. Test API endpoints directly"
echo "curl -v https://demo.tcctech.uk/api/health"
echo "curl -v https://demo.tcctech.uk/api/docker/containers"
echo ""

echo -e "${BLUE}6. POTENTIAL FIXES FOR PRODUCTION${NC}"
echo "=================================="

echo "If Docker access fails in production:"
echo "1. Restart container with latest code:"
echo "   docker compose down && docker compose up -d --build"
echo ""
echo "2. Check if Docker socket group ID is different:"
echo "   # If group ID is different, rebuild with correct permissions"
echo ""
echo "3. Ensure all dependencies are installed:"
echo "   docker exec container-log-monitor npm list dockerode"
echo ""
echo "4. Create a minimal .env file if needed:"
echo "   echo 'NODE_ENV=production' > .env"
echo "   echo 'PORT=5001' >> .env"
echo "   docker compose down && docker compose up -d --build"
echo ""

echo -e "${YELLOW}💡 If local works but production doesn't, it's likely:${NC}"
echo "   - Docker socket permissions on production server"
echo "   - Different Docker group IDs between local and production"
echo "   - Missing environment variables"
echo "   - Network/firewall restrictions on production" 