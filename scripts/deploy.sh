#!/bin/bash

# Container Log Monitor Deployment Script

set -e

echo "🚀 Container Log Monitor Deployment Script"
echo "=========================================="

# Check if Docker is running
if ! docker info >/dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

echo "✅ Docker is running"

# Check if Docker Compose is available
if ! command -v docker-compose >/dev/null 2>&1 && ! docker compose version >/dev/null 2>&1; then
    echo "❌ Docker Compose is not available. Please install Docker Compose."
    exit 1
fi

echo "✅ Docker Compose is available"

# Set default port if not specified
export PORT=${PORT:-5001}

echo "🔧 Configuration:"
echo "   - Port: $PORT"
echo "   - Docker Socket: /var/run/docker.sock"
echo ""

# Build and start the service
echo "🏗️  Building Container Log Monitor..."

if docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD="docker compose"
else
    COMPOSE_CMD="docker-compose"
fi

# Stop existing containers
echo "🛑 Stopping existing containers..."
$COMPOSE_CMD down

# Build and start
echo "🚀 Starting Container Log Monitor..."
$COMPOSE_CMD up --build -d

# Wait for service to be healthy
echo "⏳ Waiting for service to be ready..."
sleep 10

# Test the service
if curl -s -f http://localhost:$PORT/api/health >/dev/null; then
    echo "✅ Container Log Monitor is running successfully!"
    echo ""
    echo "🌐 Access URLs:"
    echo "   - Health Check: http://localhost:$PORT/api/health"
    echo "   - Containers API: http://localhost:$PORT/api/docker/containers"
    echo ""
    echo "📊 View logs with:"
    echo "   $COMPOSE_CMD logs -f container-log-monitor"
    echo ""
    echo "🛑 Stop with:"
    echo "   $COMPOSE_CMD down"
else
    echo "❌ Service health check failed. Checking logs..."
    $COMPOSE_CMD logs container-log-monitor
    echo ""
    echo "🔧 Troubleshooting:"
    echo "   1. Check if Docker socket has correct permissions"
    echo "   2. Ensure port $PORT is not in use"
    echo "   3. Check container logs: $COMPOSE_CMD logs container-log-monitor"
    exit 1
fi 