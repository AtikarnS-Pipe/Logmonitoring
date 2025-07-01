#!/bin/bash

# Full-stack deployment script for Container Log Monitor
# Deploys both frontend and API services

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default ports
DEFAULT_API_PORT=5001
DEFAULT_FRONTEND_PORT=3000

# Parse command line arguments
API_PORT=${1:-$DEFAULT_API_PORT}
FRONTEND_PORT=${2:-$DEFAULT_FRONTEND_PORT}

echo -e "${BLUE}🚀 Full-Stack Container Log Monitor Deployment${NC}"
echo "=================================================="
echo -e "${YELLOW}API Port:${NC} $API_PORT"
echo -e "${YELLOW}Frontend Port:${NC} $FRONTEND_PORT"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo -e "${YELLOW}📝 Creating .env file...${NC}"
    cat > .env << EOF
API_PORT=$API_PORT
FRONTEND_PORT=$FRONTEND_PORT
NODE_ENV=production
EOF
    echo -e "${GREEN}✅ .env file created${NC}"
else
    echo -e "${BLUE}📄 Using existing .env file${NC}"
fi

# Stop any existing containers
echo -e "${YELLOW}🛑 Stopping existing containers...${NC}"
docker compose down --remove-orphans 2>/dev/null || true

# Build and start services
echo -e "${YELLOW}🔨 Building and starting services...${NC}"
docker compose up -d --build

# Wait for services to be ready
echo -e "${YELLOW}⏳ Waiting for services to be ready...${NC}"

# Wait for API service
echo -e "${BLUE}🔍 Checking API service health...${NC}"
for i in {1..30}; do
    if curl -sf http://localhost:$API_PORT/api/health > /dev/null 2>&1; then
        echo -e "${GREEN}✅ API service is healthy${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}❌ API service failed to start${NC}"
        exit 1
    fi
    sleep 2
done

# Wait for Frontend service
echo -e "${BLUE}🔍 Checking Frontend service health...${NC}"
for i in {1..30}; do
    if curl -sf http://localhost:$FRONTEND_PORT > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Frontend service is healthy${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}❌ Frontend service failed to start${NC}"
        exit 1
    fi
    sleep 2
done

# Display status
echo "=================================================="
echo -e "${GREEN}🎉 Deployment successful!${NC}"
echo ""
echo -e "${BLUE}📊 Service URLs:${NC}"
echo -e "  • ${YELLOW}Frontend:${NC} http://localhost:$FRONTEND_PORT"
echo -e "  • ${YELLOW}API:${NC}      http://localhost:$API_PORT"
echo ""
echo -e "${BLUE}🔧 Management Commands:${NC}"
echo -e "  • ${YELLOW}View logs:${NC}    docker compose logs -f"
echo -e "  • ${YELLOW}Stop services:${NC} docker compose down"
echo -e "  • ${YELLOW}Restart:${NC}      docker compose restart"
echo ""
echo -e "${BLUE}🧪 Test URLs:${NC}"
echo -e "  • ${YELLOW}API Health:${NC}   curl http://localhost:$API_PORT/api/health"
echo -e "  • ${YELLOW}Frontend:${NC}     curl http://localhost:$FRONTEND_PORT"
echo ""

# Show container status
echo -e "${BLUE}📦 Container Status:${NC}"
docker compose ps 