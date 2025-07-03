#!/bin/bash

# Deploy Container Log Monitor with Privileged API Container
# This setup uses a privileged container for the API to avoid Docker socket permission issues

set -e

echo "🚀 Deploying Container Log Monitor (Privileged Mode)..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Check if .env file exists
if [ ! -f .env ]; then
    echo "⚠️  No .env file found. Creating from example..."
    if [ -f docker-compose.env.example ]; then
        cp docker-compose.env.example .env
        echo "✅ Created .env from example"
    else
        echo "❌ No .env example file found. Please create .env manually."
        exit 1
    fi
fi

# Load environment variables
source .env

# Set default port if not set
export PORT=${PORT:-5555}

echo "📋 Configuration:"
echo "   - API Port: $PORT"
echo "   - Privileged Container: Enabled"

# Stop and remove existing containers
echo "🛑 Stopping existing containers..."
docker-compose down --remove-orphans

# Build and start containers
echo "🔨 Building and starting containers..."
docker-compose up --build -d

# Wait for containers to be ready
echo "⏳ Waiting for containers to be ready..."
sleep 10

# Check container status
echo "🔍 Checking container status..."
docker-compose ps

# Test API health
echo "🏥 Testing API health..."
if curl -f http://localhost:$PORT/api/health > /dev/null 2>&1; then
    echo "✅ API is healthy!"
else
    echo "⚠️  API health check failed, but container might still be starting..."
fi

# Show logs
echo "📋 Recent logs:"
docker-compose logs --tail=20

echo ""
echo "🎉 Deployment complete!"
echo "📊 API available at: http://localhost:$PORT"
echo "🌐 Frontend available at: http://localhost:8888"
echo ""
echo "📝 Useful commands:"
echo "   View logs: docker-compose logs -f"
echo "   Stop: docker-compose down"
echo "   Restart: docker-compose restart"
echo "   Rebuild: docker-compose up --build -d" 