#!/bin/bash

# Deploy from Docker Hub Images
# Usage: ./scripts/deploy-from-dockerhub.sh [dockerhub-username] [version]

set -e

DOCKERHUB_USERNAME=${1:-your-dockerhub-username}
VERSION=${2:-latest}

if [ "$DOCKERHUB_USERNAME" = "your-dockerhub-username" ]; then
    echo "Error: Please provide your Docker Hub username"
    echo "Usage: $0 [dockerhub-username] [version]"
    echo "Example: $0 myusername v1.0.0"
    exit 1
fi

echo "Deploying from Docker Hub..."
echo "Docker Hub Username: $DOCKERHUB_USERNAME"
echo "Version: $VERSION"

# Create .env file for docker-compose
cat > .env << EOF
DOCKERHUB_USERNAME=$DOCKERHUB_USERNAME
VERSION=$VERSION
EOF

# Pull latest images
echo "Pulling latest images..."
docker-compose -f docker-compose.prod.yml pull

# Stop existing containers
echo "Stopping existing containers..."
docker-compose -f docker-compose.prod.yml down

# Start containers
echo "Starting containers..."
docker-compose -f docker-compose.prod.yml up -d

# Show status
echo "Deployment completed!"
echo "Container status:"
docker-compose -f docker-compose.prod.yml ps

echo ""
echo "Services available at:"
echo "- Frontend: http://localhost:8888"
echo "- API: http://localhost:5555"
echo "- Host Stats: http://localhost:9110"
