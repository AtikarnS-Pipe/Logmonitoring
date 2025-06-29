# API Monitor

A web application for monitoring APIs running in Docker containers. Select containers, discover API routes, and monitor them in real-time with beautiful charts and status updates.

## Features

- 📦 **Container Discovery**: Automatically list and select Docker containers
- 🔍 **Route Discovery**: Automatically discover API endpoints in containers
- 📊 **Real-time Monitoring**: Live monitoring with WebSocket updates
- 📈 **Beautiful Charts**: Response time trends and status visualizations
- 🎯 **Custom Routes**: Add custom API endpoints to monitor
- 💾 **Historical Data**: Track performance over time
- 🚨 **Health Status**: Overall health indicators and alerts

## Prerequisites

- Node.js (v16 or higher)
- Docker
- Docker containers with exposed ports

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd API_monitor
   ```

2. **Install dependencies for both server and client**
   ```bash
   npm run install:all
   ```

3. **Set up environment variables**
   ```bash
   # Create a .env file in the root directory with:
   PORT=5001
   NODE_ENV=development
   CLIENT_URL=http://localhost:3001
   REACT_APP_API_URL=http://localhost:5001
   REACT_APP_SERVER_URL=http://localhost:5001
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

This will start both the backend server (port 5001) and the frontend development server (port 3001).

**Access the application:**
- Frontend: http://localhost:3001
- Backend API: http://localhost:5001

## Usage

### 1. Select Container
- The application will automatically discover running Docker containers
- Click on a container card to select it for monitoring
- Filter containers by status (running/stopped) or search by name

### 2. Discover Routes
- The app will automatically attempt to discover API routes in the selected container
- Common endpoints like `/health`, `/api`, `/status` are checked
- Add custom routes manually if needed
- Select which routes you want to monitor

### 3. Monitor APIs
- Start real-time monitoring with your preferred interval (1s to 1m)
- View live charts showing response times and success rates
- Monitor individual route status and health
- Get alerts for failed endpoints

## API Documentation

### Docker Endpoints

- `GET /api/docker/containers` - List all containers
- `GET /api/docker/containers/:id` - Get container details
- `POST /api/docker/containers/:id/discover` - Discover API routes
- `GET /api/docker/containers/:id/logs` - Get container logs

### Monitoring Endpoints

- `POST /api/monitor/start/:containerId` - Start monitoring
- `POST /api/monitor/stop/:containerId` - Stop monitoring
- `GET /api/monitor/status` - Get monitoring status
- `GET /api/monitor/results/:containerId` - Get monitoring results
- `GET /api/monitor/stats/:containerId` - Get container statistics

### WebSocket Events

- `monitoring-update` - Real-time monitoring data updates

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Client  │────│  Express Server │────│  Docker Engine  │
│                 │    │                 │    │                 │
│  • Dashboard    │    │  • API Routes   │    │  • Containers   │
│  • Real-time UI │    │  • WebSocket    │    │  • Logs         │
│  • Charts       │    │  • Monitoring   │    │  • Network      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Configuration

### Environment Variables

- `PORT`: Server port (default: 5001)
- `NODE_ENV`: Environment (development/production)
- `CLIENT_URL`: Frontend URL for CORS (http://localhost:3001)
- `REACT_APP_API_URL`: Backend API URL for frontend (http://localhost:5001)
- `REACT_APP_SERVER_URL`: WebSocket server URL (http://localhost:5001)

### Monitoring Settings

- **Intervals**: 1s, 5s, 10s, 30s, 1m
- **History**: Last 100 monitoring cycles per container
- **Timeout**: 10s per API request
- **Retry**: Automatic retry on connection errors

## Development

### Project Structure

```
API_monitor/
├── server/                 # Backend Express server
│   ├── index.js           # Main server file
│   ├── routes/            # API routes
│   └── services/          # Business logic
├── client/                # Frontend React app
│   ├── src/
│   │   ├── components/    # React components
│   │   └── services/      # API and Socket services
│   └── public/
└── package.json           # Root package.json
```

### Available Scripts

- `npm run dev` - Start both server and client in development
- `npm run server:dev` - Start only the server
- `npm run client:dev` - Start only the client
- `npm run build` - Build for production
- `npm start` - Start production server

## Docker Support

The application requires Docker to be running on the host machine. It uses the Docker API to:

- List containers
- Inspect container details
- Access container logs
- Discover exposed ports

Make sure your Docker daemon is accessible and the user has appropriate permissions.

## Troubleshooting

### Common Issues

1. **Docker Connection Failed**
   - Ensure Docker is running
   - Check Docker socket permissions
   - Verify Docker API access

2. **No Routes Discovered**
   - Container ports might not be exposed
   - APIs might not be running on standard ports
   - Add routes manually using custom route feature

3. **WebSocket Connection Issues**
   - Check firewall settings
   - Verify CORS configuration
   - Ensure ports are not blocked

4. **High Memory Usage**
   - Monitoring data is kept in memory
   - Restart application to clear data
   - Reduce monitoring frequency

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request 