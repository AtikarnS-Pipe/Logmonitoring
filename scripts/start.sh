#!/bin/sh

# Docker socket permission handler for Container Log Monitor

echo "🚀 Starting Container Log Monitor..."

# Check if Docker socket exists
if [ ! -S /var/run/docker.sock ]; then
    echo "❌ Docker socket not found at /var/run/docker.sock"
    echo "   Make sure Docker is running and the socket is mounted"
    exit 1
fi

# Get Docker socket group ID
DOCKER_SOCKET_GID=$(stat -c %g /var/run/docker.sock 2>/dev/null)

if [ -n "$DOCKER_SOCKET_GID" ]; then
    echo "🔧 Docker socket group ID: $DOCKER_SOCKET_GID"
    
    # Create docker group with the same GID as the socket
    if ! getent group docker > /dev/null 2>&1; then
        echo "📦 Creating docker group with GID $DOCKER_SOCKET_GID"
        addgroup -g "$DOCKER_SOCKET_GID" docker
    fi
    
    # Add current user to docker group
    if [ "$(id -u)" != "0" ]; then
        # Running as non-root user
        CURRENT_USER=$(whoami)
        echo "👤 Adding user $CURRENT_USER to docker group"
        addgroup "$CURRENT_USER" docker 2>/dev/null || true
    fi
fi

# Test Docker access
echo "🔍 Testing Docker access..."
if node -e "
const Docker = require('dockerode');
const docker = new Docker({ socketPath: '/var/run/docker.sock' });
docker.ping()
  .then(() => { console.log('✅ Docker access OK'); process.exit(0); })
  .catch(err => { console.log('❌ Docker access failed:', err.message); process.exit(1); });
" 2>/dev/null; then
    echo "🎉 Docker connection successful!"
else
    echo "⚠️  Docker connection test failed, but continuing anyway..."
    echo "   The application may not be able to list containers"
fi

echo "🚀 Starting Node.js application..."
exec node server/index.js 