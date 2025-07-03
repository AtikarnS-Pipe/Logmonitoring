#!/bin/sh

# Startup script for Container Log Monitor (Privileged Container)

echo "🚀 Starting Container Log Monitor (Privileged Mode)..."

# Check if Docker socket exists
if [ ! -S /var/run/docker.sock ]; then
    echo "❌ Docker socket not found at /var/run/docker.sock"
    echo "   Make sure Docker is running and the socket is mounted"
    exit 1
fi

# Test Docker access (privileged container should have full access)
echo "🔍 Testing Docker access..."
if node -e "
const Docker = require('dockerode');
const docker = new Docker({ socketPath: '/var/run/docker.sock' });
docker.ping()
  .then(() => { console.log('✅ Docker access OK'); process.exit(0); })
  .catch(err => { console.log('❌ Docker access failed:', err.message); process.exit(1); })
" 2>/dev/null; then
    echo "🎉 Docker connection successful!"
else
    echo "⚠️  Docker connection test failed, but continuing anyway..."
    echo "   The application may not be able to list containers"
fi

echo "🚀 Starting Node.js application..."
exec node server/index.js 