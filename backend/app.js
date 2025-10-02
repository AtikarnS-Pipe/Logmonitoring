const express = require('express');
const cors = require('cors');
const {connectToDatabase} = require('./database/mongodb')
const mongoose = require('mongoose') ;

require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const serverRoutes = require('./routes/servers');
const logRoutes = require('./routes/logs');
const loginRoutes = require('./routes/login');

const app = express();
// ✅ Server Start
const PORT = process.env.PORT;

// ✅ Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-frontend-domain.com'] 
    : ['http://localhost:3000', 'http://localhost:5173'],
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ✅ Routes
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Monitoring Backend API',
    version: '1.0.1',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/backapi/auth', authRoutes);
app.use('/backapi/servers', serverRoutes);
app.use('/backapi/logs', logRoutes);
app.use('/backapi/login', loginRoutes);

// Health Check
app.get('/backapi/health', (req, res) => {
  res.json({
    success: true,
    message: 'Backend is healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    env: process.env.NODE_ENV
  });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 Handler
app.use('*', (req, res) => {
  res.status(404).json({    
    success: false,
    message: 'ไม่พบหน้าที่ต้องการ'
  });
});


const startServer = async () => {
  try {
    // เชื่อมต่อ Database
    await connectToDatabase();
    
    // เริ่มต้น Express Server
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`📊 API Health: http://localhost:${PORT}/backapi/health`);
    });
    
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

// Graceful Shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 SIGTERM received, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 SIGINT received, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

// ✅ เริ่มต้น Server
startServer();

module.exports = app;
