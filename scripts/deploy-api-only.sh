#!/bin/bash

# API-Only Deployment Script
# Deploy just the backend API with custom port

echo "🚀 CONTAINER LOG MONITOR - API-ONLY DEPLOYMENT"
echo "=============================================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Get port from command line or environment
DEPLOY_PORT=${1:-${PORT:-5001}}
export PORT=$DEPLOY_PORT

echo "📋 Deployment Configuration:"
echo "   - Mode: API-Only (Backend)"
echo "   - Port: $PORT"
echo "   - Frontend: External (not included)"
echo ""

# Check if port is available
if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  Port $PORT is currently in use${NC}"
    echo "Current process using port $PORT:"
    lsof -Pi :$PORT -sTCP:LISTEN
    echo ""
    read -p "Continue anyway? This will stop the existing container. (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Deployment cancelled."
        exit 1
    fi
fi

echo "🛑 Stopping existing containers..."
docker compose down

echo "🔨 Building and starting API container..."
docker compose up -d --build

echo "⏳ Waiting for container to be ready..."
sleep 10

# Test if the API is responding
echo "🧪 Testing API health..."
if curl -s -f "http://localhost:$PORT/api/health" >/dev/null 2>&1; then
    echo -e "${GREEN}✅ API is running successfully!${NC}"
    echo ""
    echo "📍 API Endpoints:"
    echo "   - Health: http://localhost:$PORT/api/health"
    echo "   - Containers: http://localhost:$PORT/api/docker/containers"
    echo "   - Monitor Status: http://localhost:$PORT/api/docker/monitor/status"
    echo ""
    echo "🌐 External Access:"
    echo "   If this server has a public domain, the API will be accessible at:"
    echo "   https://your-domain.com:$PORT/api/"
    echo ""
    echo "💻 Frontend Connection:"
    echo "   Add this server to your frontend with URL: http://your-server:$PORT"
    echo ""
else
    echo -e "${RED}❌ API health check failed${NC}"
    echo "Checking container logs..."
    docker logs container-log-monitor --tail 10
    echo ""
    echo "🔧 Troubleshooting:"
    echo "   1. Check container status: docker ps"
    echo "   2. View full logs: docker logs container-log-monitor"
    echo "   3. Check port binding: docker port container-log-monitor"
    exit 1
fi

echo "✅ API-only deployment complete!"
echo ""
echo "📝 Next Steps:"
echo "   1. Test the API: curl http://localhost:$PORT/api/health"
echo "   2. Add this server to your frontend server list"
echo "   3. Configure your domain/proxy to point to port $PORT" 