#!/bin/bash

# Test script for full-stack deployment
set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

API_PORT=${1:-5001}
FRONTEND_PORT=${2:-3000}

echo -e "${BLUE}🧪 Testing Full-Stack Deployment${NC}"
echo "=================================="
echo -e "${YELLOW}API Port:${NC} $API_PORT"
echo -e "${YELLOW}Frontend Port:${NC} $FRONTEND_PORT"
echo

# Test 1: Docker Compose Configuration
echo -e "${BLUE}1. Testing Docker Compose Configuration...${NC}"
if docker compose config > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Docker Compose configuration is valid${NC}"
else
    echo -e "${RED}❌ Docker Compose configuration is invalid${NC}"
    exit 1
fi

# Test 2: Build Services
echo -e "${BLUE}2. Testing Service Builds...${NC}"
if docker compose build > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Both services build successfully${NC}"
else
    echo -e "${RED}❌ Service build failed${NC}"
    exit 1
fi

# Test 3: Start Services
echo -e "${BLUE}3. Starting Services...${NC}"
API_PORT=$API_PORT FRONTEND_PORT=$FRONTEND_PORT docker compose up -d

# Test 4: Wait for Services
echo -e "${BLUE}4. Waiting for services to be ready...${NC}"

# Wait for API
for i in {1..20}; do
    if curl -sf http://localhost:$API_PORT/api/health > /dev/null 2>&1; then
        echo -e "${GREEN}✅ API service is healthy${NC}"
        break
    fi
    if [ $i -eq 20 ]; then
        echo -e "${RED}❌ API service failed to start${NC}"
        docker compose logs api-service
        exit 1
    fi
    sleep 2
done

# Wait for Frontend
for i in {1..20}; do
    if curl -sf http://localhost:$FRONTEND_PORT > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Frontend service is healthy${NC}"
        break
    fi
    if [ $i -eq 20 ]; then
        echo -e "${RED}❌ Frontend service failed to start${NC}"
        docker compose logs frontend-service
        exit 1
    fi
    sleep 2
done

# Test 5: API Endpoints
echo -e "${BLUE}5. Testing API Endpoints...${NC}"
API_HEALTH=$(curl -s http://localhost:$API_PORT/api/health)
if echo "$API_HEALTH" | grep -q '"success":true'; then
    echo -e "${GREEN}✅ API health endpoint working${NC}"
else
    echo -e "${RED}❌ API health endpoint failed${NC}"
    exit 1
fi

# Test 6: Frontend Proxy
echo -e "${BLUE}6. Testing Frontend API Proxy...${NC}"
PROXY_HEALTH=$(curl -s http://localhost:$FRONTEND_PORT/api/health)
if echo "$PROXY_HEALTH" | grep -q '"success":true'; then
    echo -e "${GREEN}✅ Frontend API proxy working${NC}"
else
    echo -e "${RED}❌ Frontend API proxy failed${NC}"
    exit 1
fi

# Test 7: Container Status
echo -e "${BLUE}7. Container Status:${NC}"
docker compose ps

# Success
echo
echo "=================================="
echo -e "${GREEN}🎉 All tests passed!${NC}"
echo
echo -e "${BLUE}🌐 Service URLs:${NC}"
echo -e "  • ${YELLOW}Frontend:${NC} http://localhost:$FRONTEND_PORT"
echo -e "  • ${YELLOW}API:${NC}      http://localhost:$API_PORT"
echo

# Cleanup
echo -e "${YELLOW}🧹 Cleaning up test deployment...${NC}"
docker compose down > /dev/null 2>&1
echo -e "${GREEN}✅ Cleanup complete${NC}" 