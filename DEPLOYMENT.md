# API Monitor - Deployment Guide

This guide covers deploying the API Monitor application to a production server using Docker.

## Prerequisites

- Docker Engine installed on your server
- Docker Compose installed
- Git (to clone the repository)
- Sufficient permissions to access Docker socket

## Quick Deployment

### 1. Clone the Repository
```bash
git clone <repository-url>
cd API_monitor
```

### 2. Deploy with Docker Compose
```bash
# Build and start the application
docker-compose up -d

# View logs
docker-compose logs -f api-monitor

# Check status
docker-compose ps
```

### 3. Access the Application
- **Application URL**: `http://your-server-ip:5001`
- **API Endpoints**: `http://your-server-ip:5001/api/`

## Manual Docker Build

If you prefer to build and run manually:

```bash
# Build the Docker image
docker build -t api-monitor .

# Run the container
docker run -d \
  --name api-monitor \
  -p 5001:5001 \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  -e NODE_ENV=production \
  -e PORT=5001 \
  --restart unless-stopped \
  api-monitor
```

## Environment Variables

You can customize the deployment by setting these environment variables:

```bash
# In docker-compose.yml or .env file
NODE_ENV=production
PORT=5001

# Optional: Set custom timeouts and limits
DOCKER_TIMEOUT=30000
MAX_CONTAINERS=50
MONITORING_INTERVAL=5000
```

## Security Considerations

### Docker Socket Access
The application requires access to the Docker socket to monitor containers. This is mounted as read-only:
```yaml
volumes:
  - /var/run/docker.sock:/var/run/docker.sock:ro
```

### Firewall Configuration
Ensure port 5001 is open in your firewall:
```bash
# Ubuntu/Debian
sudo ufw allow 5001

# CentOS/RHEL
sudo firewall-cmd --add-port=5001/tcp --permanent
sudo firewall-cmd --reload
```

### Reverse Proxy Setup (Nginx)

For production, consider setting up Nginx as a reverse proxy:

```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://localhost:5001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket support
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

## Monitoring and Maintenance

### Health Checks
The application includes built-in health checks:
```bash
# Check application health
curl http://localhost:5001/api/docker/containers

# View container status
docker-compose ps
```

### Log Management
```bash
# View application logs
docker-compose logs api-monitor

# Follow logs in real-time
docker-compose logs -f api-monitor

# Limit log size in docker-compose.yml
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

### Updates and Maintenance
```bash
# Pull latest code
git pull origin main

# Rebuild and restart
docker-compose down
docker-compose up -d --build

# Cleanup old images
docker system prune -f
```

## Troubleshooting

### Common Issues

1. **Permission Denied (Docker Socket)**
   ```bash
   # Add user to docker group
   sudo usermod -aG docker $USER
   # Logout and login again
   ```

2. **Port Already in Use**
   ```bash
   # Check what's using port 5001
   sudo netstat -tulpn | grep :5001
   # Kill the process or change port in docker-compose.yml
   ```

3. **Container Won't Start**
   ```bash
   # Check logs for errors
   docker-compose logs api-monitor
   
   # Check Docker daemon status
   sudo systemctl status docker
   ```

4. **Can't Access Docker Containers**
   ```bash
   # Verify Docker socket permissions
   ls -la /var/run/docker.sock
   
   # Test Docker access
   docker ps
   ```

### Performance Tuning

For high-load environments:

```yaml
# In docker-compose.yml
deploy:
  resources:
    limits:
      memory: 512M
      cpus: '0.5'
    reservations:
      memory: 256M
      cpus: '0.25'
```

## Backup and Recovery

### Data Backup
The application is stateless, but you may want to backup:
- Docker containers being monitored
- Any custom configuration files
- Nginx configuration (if used)

### Disaster Recovery
```bash
# Stop services
docker-compose down

# Restore from backup
git clone <repository-url>
cd API_monitor

# Rebuild and start
docker-compose up -d --build
```

## Production Checklist

- [ ] Docker and Docker Compose installed
- [ ] Firewall configured (port 5001 open)
- [ ] Docker socket accessible
- [ ] Nginx reverse proxy configured (optional)
- [ ] SSL certificate installed (optional)
- [ ] Monitoring and alerting set up
- [ ] Backup strategy implemented
- [ ] Log rotation configured

## Support

For issues and questions:
1. Check the application logs: `docker-compose logs api-monitor`
2. Verify Docker access: `docker ps`
3. Check network connectivity: `curl http://localhost:5001/api/docker/containers`
4. Review this deployment guide
5. Check the main README.md for application-specific help 