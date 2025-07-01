# Container Log Monitor

A real-time Docker container log monitoring system with API health analysis and multi-server management.

## 🎯 **Architecture**

- **Backend API**: Standalone container log monitoring service  
- **Frontend**: Separate deployment that connects to multiple backend servers
- **Multi-Server**: Deploy backends on different servers, manage all from one frontend

## 🚀 **Quick Start**

### **Full-Stack Deployment (Frontend + API)**

Deploy both frontend and API services together:

```bash
# Clone and deploy with default ports
git clone <repository>
cd API_monitor

# Deploy with default ports (API: 5001, Frontend: 3000)
./scripts/deploy-full-stack.sh

# Deploy with custom ports
./scripts/deploy-full-stack.sh 8080 3001
```

### **API-Only Deployment**

Deploy just the backend API on any port:

```bash
# Deploy on custom port
API_PORT=5555 docker compose up -d api-service

# Or use the deployment script
./scripts/deploy-api-only.sh 5555
```

### **Frontend-Only Deployment (Separate)**

Run the frontend locally or deploy it separately:

```bash
cd client
npm install
npm start  # Runs on port 3001
```

The frontend can connect to multiple backend servers through the server management interface.

## 🔧 **Configuration**

### **Environment Variables**

The system supports separate configuration for frontend and API services:

```bash
# Full-stack deployment
API_PORT=5001 FRONTEND_PORT=3000 docker compose up -d

# API-only deployment
API_PORT=8080 docker compose up -d api-service

# Frontend-only deployment
FRONTEND_PORT=3001 docker compose up -d frontend-service
```

### **Docker Compose Services**

The `docker-compose.yml` includes two services:

- **`api-service`**: Backend API (Node.js + Socket.IO)
- **`frontend-service`**: Frontend (React + Nginx)

```bash
# Start both services
docker compose up -d

# Start only API service
docker compose up -d api-service

# Start only frontend service  
docker compose up -d frontend-service
```

### **Production Setup**

1. **Create `.env` file** (copy from example):
   ```bash
   cp docker-compose.env.example .env
   # Edit .env with your preferred ports
   ```

2. **Deploy services**:
   ```bash
   # Full-stack deployment
   ./scripts/deploy-full-stack.sh
   
   # Or manually with docker compose
   docker compose up -d --build
   ```

3. **Configure your domains**:
   - **Frontend**: Point your domain to the frontend port (e.g., `app.example.com:3000`)
   - **API**: Point your API domain to the API port (e.g., `api.example.com:5001`)
   - Set up reverse proxy/load balancer if needed

## 📋 **API Endpoints**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check |
| `/api/docker/containers` | GET | List all containers |
| `/api/docker/containers/:id/monitor/start` | POST | Start log monitoring |
| `/api/docker/containers/:id/monitor/stop` | POST | Stop log monitoring |
| `/api/docker/monitor/status` | GET | Monitoring status |

## 🧪 **Testing**

```bash
# Test API endpoints
./scripts/test-api.sh http://localhost:5555

# Environment diagnostics
./scripts/env-debug.sh

# Server debugging
./scripts/server-debug.sh
```

## 🛠️ **Multi-Server Setup**

1. **Deploy backend APIs** on multiple servers:
   ```bash
   # Server 1 (port 5555)
   PORT=5555 docker compose up -d
   
   # Server 2 (port 6666)  
   PORT=6666 docker compose up -d
   ```

2. **Run frontend** locally:
   ```bash
   cd client && npm start
   ```

3. **Add servers** in the frontend:
   - Server 1: `https://api1.example.com:5555`
   - Server 2: `https://api2.example.com:6666`

## 🔍 **Monitoring Features**

- **Real-time log streaming** with WebSocket
- **Log analysis** with health indicators  
- **API activity monitoring** and statistics
- **Multi-container support** with lock management
- **Health status tracking** (healthy/warning/error)

## 🌐 **WebSocket & Cloudflare Support**

The system includes optimized WebSocket connectivity for Cloudflare deployments:

- **Automatic Protocol Detection**: HTTPS domains use WSS, HTTP uses WS
- **Cloudflare Optimized**: Enhanced Socket.IO configuration for Cloudflare proxy
- **Multi-Server WebSocket**: Maintains separate connections to each backend server
- **Connection Resilience**: Automatic reconnection with fallback to polling

### **Testing WebSocket Connectivity**

```bash
# Test WebSocket connection to your server
./scripts/test-websocket.sh https://demo.tcctech.uk

# Test localhost development
./scripts/test-websocket.sh http://localhost:5555
```

### **Cloudflare Configuration**

For optimal performance with Cloudflare:
1. Ensure **WebSocket support** is enabled in Cloudflare dashboard
2. Use **HTTPS** for your domain (auto-converts to WSS)
3. Frontend automatically handles protocol conversion

## 📂 **Project Structure**

```
API_monitor/
├── server/                    # Backend API (Node.js + Socket.IO)
├── client/                    # Frontend (React)
│   ├── Dockerfile            # Frontend container build
│   └── nginx.conf            # Nginx configuration
├── scripts/                   # Deployment and diagnostic tools
│   ├── deploy-full-stack.sh  # Full-stack deployment
│   └── deploy-api-only.sh    # API-only deployment
├── docker-compose.yml         # Multi-service deployment
├── docker-compose.env.example # Environment variables example
└── docs/                     # Documentation
```

## 🔧 **Troubleshooting**

1. **500 Errors**: Run `./scripts/server-debug.sh` to diagnose
2. **Port Conflicts**: Change PORT and restart container  
3. **Docker Access**: Check Docker socket permissions
4. **Log Parsing**: Check container logs for timestamp extraction
5. **WebSocket Issues**: 
   - Run `./scripts/test-websocket.sh [your-domain]` to test connectivity
   - Check browser console for connection errors
   - Verify Cloudflare WebSocket support is enabled
   - For HTTPS domains, ensure certificates are valid

## 🌐 **Production Deployment**

For production with custom domain:

```bash
# 1. Set up server
git clone <repository>
cd API_monitor

# 2. Configure environment
echo 'PORT=5555' > .env
echo 'NODE_ENV=production' >> .env

# 3. Deploy
docker compose up -d --build

# 4. Test
curl https://your-domain.com:5555/api/health
```

## 📝 **Development**

```bash
# Backend development
cd server && npm run dev

# Frontend development  
cd client && npm start

# Full stack development
npm run dev
```

## 📖 **Documentation**

- [Environment Variables](docs/ENVIRONMENT_VARIABLES.md)
- [Deployment Guide](DEPLOYMENT.md)
- [API Reference](docs/API.md)

---

**🎯 Focus**: This project is optimized for **API-only backend deployment** with **external frontend management**. Perfect for multi-server container monitoring setups. 