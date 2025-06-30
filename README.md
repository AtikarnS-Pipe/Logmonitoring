# Container Log Monitor

A full-stack application for monitoring Docker container logs across multiple servers. The frontend can connect to multiple backend instances deployed on different servers to provide centralized log monitoring.

## Architecture

- **Backend**: Standalone API service that monitors Docker container logs on a server
- **Frontend**: Web application that can connect to multiple backend servers
- **Hierarchy**: Server → Container → Logs

## Features

- **Multi-server support**: Connect to multiple backend servers from a single frontend
- **Real-time log monitoring**: Live streaming of container logs with health analysis
- **Server management**: Add, remove, and test server connections
- **Health analysis**: Automatic analysis of logs for API health indicators
- **Dark mode**: Complete dark theme support
- **Responsive design**: Works on desktop and mobile devices

## Quick Start

### Backend Deployment

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the backend**:
   ```bash
   cd server
   npm start
   ```

The backend will run on port 5001 by default and provide APIs for Docker container monitoring.

### Frontend Development

1. **Install dependencies**:
   ```bash
   cd client
   npm install
   ```

2. **Start the frontend**:
   ```bash
   npm start
   ```

The frontend will run on port 3001 and can connect to multiple backend servers.

## Deployment

### Backend Deployment (Production)

Deploy the backend on each server where you want to monitor Docker containers:

1. **Build for production**:
   ```bash
   npm run build
   ```

2. **Start with PM2** (recommended):
   ```bash
   pm2 start server/index.js --name "container-log-monitor"
   ```

3. **Expose via reverse proxy** (Nginx example):
   ```nginx
   server {
       listen 443 ssl;
       server_name api-monitor.yourdomain.com;
       
       location / {
           proxy_pass http://localhost:5001;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

4. **Use Cloudflare** to map your domain to the server.

### Frontend Deployment

Deploy the frontend once and use it to connect to multiple backend servers:

1. **Build for production**:
   ```bash
   cd client
   npm run build
   ```

2. **Deploy to hosting service** (Vercel, Netlify, etc.) or serve statically.

## Usage

1. **Add Servers**: In the frontend, add your backend server URLs (e.g., `https://api-monitor-server1.yourdomain.com`)
2. **Select Server**: Choose a server to view its containers
3. **Select Container**: Choose a running container to monitor its logs
4. **Monitor Logs**: View real-time log analysis with health indicators

## API Endpoints

### Container Management
- `GET /api/docker/containers` - List all containers
- `GET /api/docker/containers/:id` - Get container details
- `GET /api/docker/containers/:id/logs` - Get container logs

### Log Monitoring
- `POST /api/docker/containers/:id/monitor/start` - Start log monitoring
- `POST /api/docker/containers/:id/monitor/stop` - Stop log monitoring
- `GET /api/docker/monitor/status` - Get monitoring status
- `GET /api/docker/containers/:id/monitor/logs` - Get log history
- `GET /api/docker/containers/:id/monitor/stats` - Get health statistics

### Health Check
- `GET /api/health` - Backend health check

## Environment Variables

### Backend
- `PORT` - Server port (default: 5001)
- `NODE_ENV` - Environment (development/production)

### Frontend
- `REACT_APP_API_URL` - Default backend URL (optional)

## Docker Support

### Backend Dockerfile
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY server/ ./server/
EXPOSE 5001
CMD ["node", "server/index.js"]
```

### Docker Compose
```yaml
version: '3.8'
services:
  container-log-monitor:
    build: .
    ports:
      - "5001:5001"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      - NODE_ENV=production
```

## Quick Deploy

Use the deployment script for easy setup:

```bash
# Make script executable
chmod +x scripts/deploy.sh

# Deploy with default settings (port 5001)
./scripts/deploy.sh

# Deploy with custom port
PORT=8080 ./scripts/deploy.sh
```

## Troubleshooting

### Docker Socket Permission Error

If you see `Error: connect EACCES /var/run/docker.sock`, try these solutions:

**Option 1: Use the deployment script (Recommended)**
```bash
./scripts/deploy.sh
```

**Option 2: Fix permissions manually**
```bash
# On Linux/macOS
sudo chmod 666 /var/run/docker.sock

# Or add your user to docker group
sudo usermod -aG docker $USER
newgrp docker
```

**Option 3: Run without Docker Compose**
```bash
# Build the image
docker build -t container-log-monitor .

# Run with proper Docker socket access
docker run -d \
  --name container-log-monitor \
  -p 5001:5001 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  --privileged \
  container-log-monitor
```

### Common Issues

1. **Port already in use**
   ```bash
   # Check what's using the port
   lsof -i :5001
   
   # Use different port
   PORT=8080 ./scripts/deploy.sh
   ```

2. **Docker not running**
   ```bash
   # Start Docker daemon
   sudo systemctl start docker  # Linux
   # or open Docker Desktop on macOS/Windows
   ```

3. **Container can't access Docker socket**
   ```bash
   # Check Docker socket permissions
   ls -la /var/run/docker.sock
   
   # Fix permissions (Linux)
   sudo chmod 666 /var/run/docker.sock
   ```

## Security Considerations

- The backend requires access to Docker socket (`/var/run/docker.sock`)
- Use HTTPS in production
- Consider implementing authentication for production deployments
- Restrict network access to backend APIs
- The container runs with elevated privileges to access Docker socket

## Development

### Prerequisites
- Node.js 18+
- Docker (for container monitoring)
- npm or yarn

### Project Structure
```
├── server/                 # Backend API
│   ├── index.js           # Express server
│   ├── routes/            # API routes
│   └── services/          # Business logic
├── client/                # Frontend React app
│   ├── src/
│   │   ├── components/    # React components
│   │   └── services/      # API services
├── package.json           # Root package.json
└── README.md
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License. 