# API Monitor - Multi-Server Container Log Monitoring

A modern web application for monitoring Docker container logs across multiple servers in real-time. Built with Node.js, React, and Socket.IO for seamless multi-server container log monitoring.

## Features

### 🚀 Multi-Server Support
- **Server Management**: Add, remove, and manage multiple Docker servers
- **Cross-Server Monitoring**: Monitor containers across different servers from a single interface
- **Server Health**: Real-time server status and connection monitoring

### 📊 Container Monitoring
- **Real-time Log Streaming**: Live container log monitoring with WebSocket connections
- **Log Analysis**: Intelligent log parsing and health status detection
- **Resource Usage**: Container-specific CPU, memory, network, and I/O statistics
- **Container Stats**: Real-time container performance metrics

### 🖥️ System Resource Monitoring
- **CPU Usage**: Real-time server CPU utilization with core count
- **Memory Usage**: Server RAM usage with total, used, free, and percentage
- **Storage Usage**: Server disk space monitoring with total, used, free, and percentage
- **Cross-Platform**: Works on Linux and macOS servers

### 🔍 Advanced Features
- **API Route Discovery**: Automatic detection of container API endpoints
- **Health Analysis**: Intelligent log parsing for error detection and health status
- **Real-time Updates**: Live updates via WebSocket connections
- **Responsive Design**: Modern, responsive UI that works on all devices

## Architecture

### Backend (Node.js + Express)
- **Docker API Integration**: Direct integration with Docker Engine API
- **System Monitoring**: Real system resource monitoring (CPU, RAM, Storage)
- **WebSocket Support**: Real-time log streaming and updates
- **Multi-Server Support**: Monitor multiple Docker servers simultaneously

### Frontend (React + Vite)
- **Modern UI**: Built with React and Tailwind CSS
- **Real-time Updates**: WebSocket integration for live data
- **Server Management**: Add and manage multiple servers
- **Container Selection**: Browse and select containers per server
- **Log Monitoring**: Real-time log display with health analysis

## API Endpoints

### System Monitoring
- `GET /api/docker/system/stats` - Get server system statistics (CPU, RAM, Storage)
- `GET /api/docker/containers` - List all containers
- `GET /api/docker/containers/:id/stats` - Get container statistics
- `GET /api/docker/containers/:id/resources` - Get container resource usage
- `GET /api/docker/containers-with-stats` - Get all containers with resource stats

### Log Monitoring
- `GET /api/docker/containers/:id/logs` - Get container logs
- `GET /api/docker/containers/:id/logs/stream` - Stream container logs (WebSocket)

### Server Management
- `GET /api/health` - Server health check
- `GET /api/routes` - Discover API routes in containers

## System Requirements

### Backend Server
- **OS**: Linux or macOS
- **Docker**: Docker Engine with API access
- **Node.js**: 18+ (for development)
- **Memory**: 512MB+ RAM
- **Storage**: 1GB+ free space

### Frontend
- **Browser**: Modern browser with WebSocket support
- **Network**: Access to backend API endpoints

## Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd API_monitor
```

### 2. Environment Setup
```bash
# Copy environment example
cp docker-compose.env.example .env

# Edit environment variables
nano .env
```

### 3. Deploy with Docker Compose

#### Option A: Standard Deployment (with user permissions)
```bash
# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

#### Option B: Privileged Container Deployment (recommended)
```bash
# Deploy with privileged API container (avoids permission issues)
./scripts/deploy-privileged.sh

# Or manually:
docker-compose up --build -d
```

**Note**: The privileged container approach runs the API container with elevated permissions, which automatically resolves Docker socket access issues without manual user/group configuration.

### 4. Access the Application
- **Frontend**: http://localhost:8888
- **API**: http://localhost:5555

## Configuration

### Environment Variables
```bash
# Server Configuration
PORT=5001
NODE_ENV=production

# Docker Configuration
DOCKER_HOST=unix:///var/run/docker.sock

# CORS Configuration
CORS_ORIGIN=http://localhost:8888

# Logging
LOG_LEVEL=info
```

### Docker Compose Configuration
The application uses Docker Compose for easy deployment:

```yaml
services:
  api-service:
    build: .
    ports:
      - "5555:5001"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      - NODE_ENV=production
    user: "${UID}:${GID}"

  frontend-service:
    build: ./client
    ports:
      - "8888:80"
    depends_on:
      - api-service
```

## Multi-Server Deployment

### Adding Servers
1. Deploy the backend API on each server you want to monitor
2. Add server URLs to the frontend
3. Monitor containers across all servers from a single interface

### Server Requirements
Each monitored server needs:
- Docker Engine running
- Backend API deployed
- Network access from frontend
- Proper Docker socket permissions

## Development

### Local Development
```bash
# Install dependencies
npm install
cd client && npm install

# Start backend
npm run dev

# Start frontend (in another terminal)
cd client && npm run dev
```

### Testing
```bash
# Test API endpoints
./scripts/test-api.sh

# Test full stack
./scripts/test-full-stack.sh

# Test WebSocket connections
./scripts/test-websocket.sh
```

## Troubleshooting

### Common Issues
1. **Docker Permission Errors**: 
   - **Solution 1**: Use privileged container deployment: `./scripts/deploy-privileged.sh`
   - **Solution 2**: Ensure proper user permissions for Docker socket
2. **WebSocket Connection Issues**: Check firewall and CORS settings
3. **System Stats Not Loading**: Verify system commands are available in container

### Debug Scripts
```bash
# Debug environment
./scripts/env-debug.sh

# Debug server
./scripts/server-debug.sh

# Troubleshoot issues
./scripts/troubleshoot.sh
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review the debug scripts
3. Check container logs
4. Open an issue on GitHub

---

**Note**: This application uses real Docker API endpoints for accurate container monitoring. It does not provide system-level CPU/memory stats as those are not available through the Docker API. Instead, it focuses on container-specific resource usage and Docker system information. 