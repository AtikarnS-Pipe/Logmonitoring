  const express = require('express');
  const http = require('http');
  const socketIo = require('socket.io');
  const cors = require('cors');
  require('dotenv').config();

  const dockerRoutes = require('./routes/docker');
  const logMonitorService = require('./services/logMonitorService');
  const systemRoutes = require('./routes/system');

  // Discord integration
  const systemService = require('./services/systemService');

  const app = express();
  const server = http.createServer(app);
  const io = socketIo(server, {
    cors: {
      origin: "*", // Allow all origins for cross-domain deployment
      methods: ["GET", "POST"],
      credentials: true
    },
    // WSS/Production optimizations
    transports: ['websocket', 'polling'],
    allowEIO3: true, // Backward compatibility
    pingTimeout: 60000,
    pingInterval: 25000,
    // Handle reverse proxy headers for WSS
    allowRequest: (req, callback) => {
      // Allow all connections but log for debugging
      console.log('Socket.IO connection attempt from:', req.headers.origin || 'unknown origin');
      callback(null, true);
    }
  });

  // Middleware
  app.use(cors({
    origin: "*", // Allow all origins for cross-domain deployment
    credentials: true
  }));
  app.use(express.json());

  // Make io available to routes
  app.use((req, res, next) => {
    req.io = io;
    next();
  });

  // API Routes - only Docker routes for container log monitoring
  app.use('/api/docker', dockerRoutes);
  app.use('/api/system', systemRoutes);

  systemService.checkDiskAndAlert();
  setInterval(() => {
    systemService.checkDiskAndAlert()
      .catch(err => console.error("❌ Error in checkDiskAndAlert:", err));
  }, 15 * 60 * 1000);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      message: 'Container Log Monitor API is running',
      timestamp: new Date().toISOString(),
      version: '1.0.1'
    });
  });

  // API-only mode - no static file serving
  // The frontend should be deployed separately

  // Socket.IO connection handling
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });

    // Send current monitoring status to new clients
    socket.on('get-monitoring-status', () => {
      const activeMonitors = logMonitorService.getActiveMonitors();
      socket.emit('monitoring-status', { 
        activeContainers: activeMonitors.length,
        containers: activeMonitors 
      });
    });
  });

  const PORT = process.env.PORT || 5001;
  const HOST = process.env.HOST || '0.0.0.0';

  server.listen(PORT, HOST, () => {
    console.log(`Container Log Monitor API running on ${HOST}:${PORT}`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('Received SIGTERM, shutting down gracefully...');
    logMonitorService.stopAllMonitoring();
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('Received SIGINT, shutting down gracefully...');
    logMonitorService.stopAllMonitoring();
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });

  module.exports = { app, io }; 