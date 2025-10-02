// การตั้งค่าสำหรับการวิเคราะห์ Log แต่ละประเภท container
const LOG_ANALYSIS_CONFIG = {
  // การตั้งค่าพื้นฐาน (ใช้กับทุก container หากไม่มีการตั้งค่าเฉพาะ)
  default: {
    structured: true,        // ลองหา JSON logs ก่อน
    httpAnalysis: true,      // ลองหา HTTP status codes
    logLevelAnalysis: true,  // ลองหา log levels (ERROR, WARN, INFO)
    patternFallback: true    // ใช้ pattern matching เป็นทางเลือกสุดท้าย
  },
  
  // การตั้งค่าเฉพาะสำหรับแต่ละประเภท container
  containers: {
    // Node.js API (Express, Fastify, etc.)
    'node-api': {
      logFormat: 'json',
      httpStatusField: 'statusCode',
      levelField: 'level',
      messageField: 'message',
      // คำที่มักพบใน Node.js logs
      keywords: ['express', 'server', 'api', 'middleware']
    },
    
    // Python Flask/Django
    'python-flask': {
      logFormat: 'text',
      httpPattern: /(\w+)\s+([^\s]+)\s+(\d{3})/,
      levelPattern: /\[(ERROR|WARN|INFO|DEBUG)\]/,
      keywords: ['flask', 'django', 'werkzeug', 'gunicorn']
    },
    
    // Java Spring Boot
    'java-spring': {
      logFormat: 'text',
      httpPattern: /(\w+)\s+"([^"]+)"\s+(\d{3})/,
      levelPattern: /(ERROR|WARN|INFO|DEBUG)\s+\d+/,
      keywords: ['spring', 'tomcat', 'boot', 'hibernate']
    },
    
    // Nginx Web Server
    'nginx': {
      logFormat: 'access_log',
      // Nginx access log format: IP - - [timestamp] "METHOD /path HTTP/1.1" status size
      pattern: /(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"(\w+)\s+([^\s]+)\s+[^"]*"\s+(\d{3})/,
      keywords: ['nginx', 'access_log', 'error_log']
    },
    
    // Database containers
    'mysql': {
      logFormat: 'text',
      levelPattern: /\[(ERROR|Warning|Note)\]/,
      keywords: ['mysql', 'innodb', 'query']
    },
    
    'postgresql': {
      logFormat: 'text',
      levelPattern: /(ERROR|WARNING|INFO|LOG):/,
      keywords: ['postgres', 'postgresql', 'connection']
    },
    
    // Redis
    'redis': {
      logFormat: 'text',
      levelPattern: /\* (ERROR|WARNING|NOTICE)/,
      keywords: ['redis', 'server', 'memory']
    }
  },

  // การแปลง HTTP Status Code เป็น Health Status
  httpStatusMapping: {
    // 2xx = successful
    ranges: [
      { min: 200, max: 299, status: 'healthy' },
      { min: 300, max: 399, status: 'info' },     // redirects และ 304 Not Modified
      { min: 400, max: 499, status: 'warning' },  // client errors
      { min: 500, max: 599, status: 'error' }     // server errors
    ]
  },

  // การแปลง Log Level เป็น Health Status
  logLevelMapping: {
    'ERROR': 'error',
    'FATAL': 'error',
    'CRITICAL': 'error',
    'WARN': 'warning',
    'WARNING': 'warning',
    'SUCCESS': 'healthy',
    'INFO': 'info',
    'DEBUG': 'info',
    'TRACE': 'info'
  },

  // คะแนนความเชื่อมั่นสำหรับแต่ละวิธีการวิเคราะห์
  confidenceScores: {
    httpStatus: 0.9,      // HTTP status codes เชื่อถือได้มากที่สุด
    structured: 0.8,      // JSON logs เชื่อถือได้สูง
    logLevel: 0.7,        // Log levels เชื่อถือได้ปานกลาง
    pattern: 0.4,         // Pattern matching เชื่อถือได้น้อย
    default: 0.1          // ไม่สามารถวิเคราะห์ได้
  }
};

module.exports = LOG_ANALYSIS_CONFIG;
