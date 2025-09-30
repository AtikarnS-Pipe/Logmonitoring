const Docker = require('dockerode');
const axios = require('axios');
const LOG_ANALYSIS_CONFIG = require('../config/logAnalysisConfig');

class DockerService {
  constructor() {
    this.docker = new Docker();
  }

  async getContainers() {
    try {
      // Get all containers (including stopped ones) by passing all: true 
      const containers = await this.docker.listContainers({ all: true });
      return containers.map(container => ({
        id: container.Id,
        name: container.Names[0].replace('/', ''),
        image: container.Image,
        state: container.State,
        status: container.Status,
        ports: container.Ports.map(port => ({
          privatePort: port.PrivatePort,
          publicPort: port.PublicPort,
          type: port.Type
        }))
      }));
    } catch (error) {
      console.error('Error fetching containers:', error);
      throw error;
    }
  }

  async getContainerDetails(containerId) {
    try {
      const container = this.docker.getContainer(containerId);
      const info = await container.inspect();
      
      return {
        id: info.Id,
        name: info.Name.replace('/', ''),
        image: info.Config.Image,
        state: info.State,
        networkSettings: info.NetworkSettings,
        ports: info.NetworkSettings.Ports,
        env: info.Config.Env
      };
    } catch (error) {
      console.error('Error fetching container details:', error);
      throw error;
    }
  }

  async discoverApiRoutes(containerInfo) { 
//  containerInfo   {
//   id: 'abc123',
//   name: 'my-api-service',
//   ports: {
//     '5000/tcp': [{ HostIp: '0.0.0.0', HostPort: '5000' }]
//   }
// }
    const routes = [];
    
    // Extract potential API ports
    const apiPorts = [];
    
    if (containerInfo.ports) {
      Object.keys(containerInfo.ports).forEach(portKey => {
        if (containerInfo.ports[portKey]) {
          const port = containerInfo.ports[portKey][0];
          if (port && port.HostPort) {
            apiPorts.push({
              containerPort: portKey.split('/')[0],
              hostPort: port.HostPort,
              protocol: portKey.split('/')[1] || 'tcp'
            });
          }
        }
      });
    }

    // Try to discover routes on each port
    for (const port of apiPorts) {
      if (port.protocol === 'tcp') {
        const baseUrl = `http://localhost:${port.hostPort}`;
        
        // Common API discovery endpoints
        const discoveryEndpoints = [
          '/health',
          '/status',
          '/ping',
          '/api',
          '/api/v1',
          '/docs',
          '/swagger',
          '/openapi.json',
          '/api-docs',
          '/'
        ];

        for (const endpoint of discoveryEndpoints) {
          try {
            const response = await axios.get(`${baseUrl}${endpoint}`, {
              timeout: 2000,
              validateStatus: () => true // Accept any status code
            });

            routes.push({
              url: `${baseUrl}${endpoint}`,
              method: 'GET',
              status: response.status,
              responseTime: response.headers['x-response-time'] || 'N/A',
              contentType: response.headers['content-type'] || 'unknown',
              discovered: true
            });
          } catch (error) {
            // Route not accessible, but we still want to include it for monitoring
            routes.push({
              url: `${baseUrl}${endpoint}`,
              method: 'GET',
              status: 'unreachable',
              error: error.message,
              discovered: false
            });
          }
        }
      }
    }

    return {
      containerInfo,
      routes,
      discoveredAt: new Date().toISOString()
    };
  //   {
  // containerInfo: {...},
  // routes: [
  //   { url: 'http://localhost:5000/health', status: 200, discovered: true },
  //   { url: 'http://localhost:5000/docs', status: 404, discovered: true },
  //   { url: 'http://localhost:5000/openapi.json', status: 'unreachable', discovered: false }
  // ],
  // discoveredAt: '2025-08-06T10:00:00Z'
// }
  }

  async getContainerLogs(containerId, tail = 100) {
    try {
      const container = this.docker.getContainer(containerId);
      const logs = await container.logs({ // pull logs from the container
        stdout: true,
        stderr: true,
        tail: tail,
        timestamps: true
      });
      
      return logs.toString();
    } catch (error) {
      console.error('Error fetching container logs:', error);
      throw error;
    }
  }

  async streamContainerLogs(containerId, callback) {
    try {
      console.log(`🌊 DOCKER: Creating log stream for container: ${containerId}`);
      
      const container = this.docker.getContainer(containerId);
      const logStream = await container.logs({
        stdout: true,
        stderr: true,
        follow: true,
        timestamps: true,
        tail: 50
      });

      // Generate unique callback ID for tracking
      const callbackId = `callback-${Date.now()}-${Math.random()}`;
      console.log(`🔗 DOCKER: Setting up data callback ${callbackId} for container: ${containerId}`);

      logStream.on('data', (chunk) => {
        const rawData = chunk.toString();
        console.log(`📦 RAW CHUNK [${callbackId}]: ${rawData.substring(0, 100)}...`);
        
        // Split on newlines and filter out empty lines
        const lines = rawData.split(/\r?\n/).filter(line => line.trim());
        
        console.log(`📝 FOUND ${lines.length} LOG LINES`);
        
        // Process each line
        lines.forEach((line, index) => {
          // Remove Docker header bytes (first 8 bytes) if present
          let cleanedLine = line;
          if (line.length > 8) {
            // Check if line starts with Docker header pattern (8 bytes)
            const possibleHeader = line.substring(0, 8);
            if (/^[\u0000-\u0008]/.test(possibleHeader)) {
              cleanedLine = line.substring(8);
            }
          }
          
          // Remove any remaining control characters and trim
          cleanedLine = cleanedLine.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
          
          if (cleanedLine) {
            console.log(`📄 LOG LINE ${index + 1}: ${cleanedLine.substring(0, 80)}...`);
            callback(cleanedLine);
          }
        });
      });

      logStream.on('end', () => {
        console.log(`🔚 DOCKER: Log stream ended [${callbackId}] for container: ${containerId}`);
      });

      logStream.on('error', (error) => {
        console.error(`❌ DOCKER: Stream error [${callbackId}] for container ${containerId}:`, error);
      });

      console.log(`✅ DOCKER: Log stream created successfully [${callbackId}] for container: ${containerId}`);
      return logStream;
    } catch (error) {
      console.error(`❌ DOCKER: Error creating stream for container ${containerId}:`, error);
      throw error;
    }
  }

  // วิเคราะห์ HTTP Status Code (วิธีที่เชื่อถือได้มากที่สุด)
  analyzeHttpStatus(logContent, config = {}) {
    // รูปแบบสำหรับ Nginx access log
    // Format: IP - - [timestamp] "METHOD /path HTTP/1.1" status size "referer" "user-agent"
    const nginxPattern = /(\S+)\s+\S+\s+\S+\s+\[[^\]]+\]\s+"(\w+)\s+([^\s]+)\s+[^"]*"\s+(\d{3})/;
    
    // รูปแบบสำหรับ HTTP requests ทั่วไป
    const httpRequestPattern = /(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\s+([^\s]+).*?(\d{3})/i;
    
    // รูปแบบสำหรับหา status code เฉยๆ
    const statusOnlyPattern = /\b([1-5]\d{2})\b/g;
    
    // 1. ลอง Nginx format ก่อน
    const nginxMatch = nginxPattern.exec(logContent);
    if (nginxMatch) {
      const ip = nginxMatch[1];
      const method = nginxMatch[2].toUpperCase();
      const path = nginxMatch[3];
      const statusCode = parseInt(nginxMatch[4]);
      
      return {
        found: true,
        status: this.getStatusFromHttpCode(statusCode),
        apiInfo: { method, path, statusCode, ip, logFormat: 'nginx' },
        confidence: LOG_ANALYSIS_CONFIG.confidenceScores.httpStatus
      };
    }
    
    // 2. ลอง HTTP request ทั่วไป
    const requestMatch = httpRequestPattern.exec(logContent);
    if (requestMatch) {
      const method = requestMatch[1].toUpperCase();
      const path = requestMatch[2];
      const statusCode = parseInt(requestMatch[3]);
      
      return {
        found: true,
        status: this.getStatusFromHttpCode(statusCode),
        apiInfo: { method, path, statusCode, logFormat: 'standard' },
        confidence: LOG_ANALYSIS_CONFIG.confidenceScores.httpStatus
      };
    }

    // 3. ลองหา status code เฉยๆ
    const statusMatches = [...logContent.matchAll(statusOnlyPattern)];
    if (statusMatches.length > 0) {
      const statusCode = parseInt(statusMatches[0][1]);
      return {
        found: true,
        status: this.getStatusFromHttpCode(statusCode),
        apiInfo: { statusCode, logFormat: 'status_only' },
        confidence: LOG_ANALYSIS_CONFIG.confidenceScores.httpStatus * 0.8
      };
    }

    return { found: false };
  }

  // วิเคราะห์ Structured JSON Logs
  analyzeStructuredLog(logContent, config = {}) {
    let structuredLog = null;
    
    try {
      // ลองหา JSON ใน log line
      const jsonMatch = logContent.match(/\{.*\}/);
      if (jsonMatch) {
        structuredLog = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      // ไม่ใช่ JSON ให้ข้ามไป
      return null;
    }

    if (!structuredLog) return null;

    // หาฟิลด์ที่เกี่ยวข้องใน JSON

    // MongoDB Log Format: {"s":"I", "c":"COMMAND", ...}
    if (structuredLog.s) {
      const mongoLogLevel = this.getMongoDbLogLevel(structuredLog.s);
      return {
        status: mongoLogLevel,
        apiInfo: {
          level: structuredLog.s,
          component: structuredLog.c,
          message: structuredLog.msg,
          logFormat: 'mongodb'
        },
        confidence: LOG_ANALYSIS_CONFIG.confidenceScores.structured
      };
    }

    // Standard JSON Log Fields
    const levelField = structuredLog.level || structuredLog.severity || structuredLog.loglevel;
    const statusField = structuredLog.status || structuredLog.statusCode || structuredLog.status_code;
    const messageField = structuredLog.message || structuredLog.msg;
    
    // ถ้ามี status code ใน JSON
    if (statusField) {
      const statusCode = parseInt(statusField);
      if (!isNaN(statusCode)) {
        return {
          status: this.getStatusFromHttpCode(statusCode),
          apiInfo: {
            statusCode,
            method: structuredLog.method,
            path: structuredLog.path || structuredLog.url,
            message: messageField,
            logFormat: 'json_with_status'
          },
          confidence: LOG_ANALYSIS_CONFIG.confidenceScores.structured
        };
      }
    }

    // ถ้ามี log level ใน JSON
    if (levelField) {
      return {
        status: this.getStatusFromLogLevel(levelField),
        apiInfo: {
          level: levelField,
          message: messageField,
          logFormat: 'json_with_level'
        },
        confidence: LOG_ANALYSIS_CONFIG.confidenceScores.structured
      };
    }

    return null;
  }

  // วิเคราะห์ Log Level (ERROR, WARN, INFO, etc.)
  analyzeLogLevel(logContent, config = {}) {
    const logLevelPatterns = [
      { pattern: /\b(ERROR|FATAL|CRITICAL)\b/i, status: 'error' },
      { pattern: /\b(WARN|WARNING)\b/i, status: 'warning' },
      { pattern: /\b(INFO|INFORMATION)\b/i, status: 'info' },
      { pattern: /\b(DEBUG|TRACE)\b/i, status: 'info' },
      { pattern: /\b(SUCCESS|OK)\b/i, status: 'healthy' }
    ];

    for (const { pattern, status } of logLevelPatterns) {
      if (pattern.test(logContent)) {
        return { 
          found: true, 
          status,
          confidence: LOG_ANALYSIS_CONFIG.confidenceScores.logLevel
        };
      }
    }

    return { found: false };
  }

  // แปลง HTTP Status Code เป็น Health Status
  getStatusFromHttpCode(statusCode) {
    const ranges = LOG_ANALYSIS_CONFIG.httpStatusMapping.ranges;
    
    for (const range of ranges) {
      if (statusCode >= range.min && statusCode <= range.max) {
        return range.status;
      }
    }
    
    return 'info'; // default
  }

  // แปลง Log Level เป็น Health Status
  getStatusFromLogLevel(level) {
    const normalizedLevel = level.toUpperCase();
    return LOG_ANALYSIS_CONFIG.logLevelMapping[normalizedLevel] || 'info';
  }

  // แปลง MongoDB Log Level เป็น Health Status
  getMongoDbLogLevel(mongoLevel) {
    const mongoMapping = {
      'F': 'error',    // Fatal
      'E': 'error',    // Error  
      'W': 'warning',  // Warning
      'I': 'info',     // Info
      'D': 'info'      // Debug
    };
    
    return mongoMapping[mongoLevel] || 'info';
  }

  // รูปแบบเก่า - ใช้เป็นทางเลือกสุดท้าย (Fallback Pattern Analysis)
  analyzeWithPatterns(logContent) {
    const patterns = {
      error: [
        /\b(exception|fatal|crash|failed)\b/i,
        /connection refused/i,
        /uncaught exception/i,
        /stack trace/i
      ],
      warning: [
        /\b(timeout|retry|slow|deprecated)\b/i
      ],
      healthy: [
        /\b(started|ready|listening|connected)\b/i,
        /server running/i
      ]
    };

    for (const [status, patternList] of Object.entries(patterns)) {
      if (patternList.some(pattern => pattern.test(logContent))) {
        return { 
          found: true, 
          status,
          confidence: LOG_ANALYSIS_CONFIG.confidenceScores.pattern
        };
      }
    }

    return { found: false };
  }

  analyzeLogForApiHealth(logLine, containerId = null) {
    // Extract Docker timestamp if present (format: 2024-01-01T12:00:00.000000000Z)
    const dockerTimestampPattern = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)/;
    const dockerTimestampMatch = dockerTimestampPattern.exec(logLine);
    const dockerTimestamp = dockerTimestampMatch ? dockerTimestampMatch[1] : null;
    
    // Remove timestamp from log line for analysis
    const logContent = dockerTimestamp ? logLine.replace(dockerTimestamp, '').trim() : logLine;

    // ลำดับการวิเคราะห์: 1. HTTP Status → 2. JSON → 3. Log Level → 4. Pattern
    const analyses = [];

    // 1. HTTP Status Code Analysis (เชื่อถือได้มากที่สุด 90%)
    const httpAnalysis = this.analyzeHttpStatus(logContent);
    if (httpAnalysis.found) {
      analyses.push({ ...httpAnalysis, priority: 1, method: 'http_status' });
    }

    // 2. Structured JSON Log Analysis (เชื่อถือได้ 80%)
    const structuredAnalysis = this.analyzeStructuredLog(logContent);
    if (structuredAnalysis) {
      analyses.push({ ...structuredAnalysis, priority: 2, method: 'structured' });
    }

    // 3. Log Level Analysis (เชื่อถือได้ 70%)
    const levelAnalysis = this.analyzeLogLevel(logContent);
    if (levelAnalysis.found) {
      analyses.push({ ...levelAnalysis, priority: 3, method: 'log_level' });
    }

    // 4. Pattern Analysis - ใช้เป็นทางเลือกสุดท้าย (เชื่อถือได้ 40%)
    if (analyses.length === 0) {
      const patternAnalysis = this.analyzeWithPatterns(logContent);
      if (patternAnalysis.found) {
        analyses.push({ ...patternAnalysis, priority: 4, method: 'pattern' });
      }
    }

    // เลือกผลการวิเคราะห์ที่ดีที่สุด (priority ต่ำสุด = ดีที่สุด)
    let healthStatus = 'info'; // default
    let confidence = LOG_ANALYSIS_CONFIG.confidenceScores.default;
    let apiInfo = null;
    let analysisMethod = 'default';

    if (analyses.length > 0) {
      const bestAnalysis = analyses.sort((a, b) => a.priority - b.priority)[0];
      healthStatus = bestAnalysis.status;
      confidence = bestAnalysis.confidence;
      apiInfo = bestAnalysis.apiInfo;
      analysisMethod = bestAnalysis.method;
    }

    return {
      healthStatus,
      confidence,
      apiInfo,
      timestamp: new Date().toISOString(),
      dockerTimestamp: dockerTimestamp,
      logLine: logContent,
      rawLog: logLine,
      containerId: containerId,
      analysisMethod: analysisMethod
    };
    
    // ตัวอย่าง output:
    // {
    //   healthStatus: "healthy",
    //   confidence: 0.9,
    //   apiInfo: {
    //     method: "GET",
    //     path: "/health",
    //     statusCode: 200
    //   },
    //   timestamp: "2025-09-14T10:05:00.000Z",
    //   dockerTimestamp: "2025-09-14T10:01:30.123456789Z",
    //   logLine: "GET /health 200 OK",
    //   rawLog: "2025-09-14T10:01:30.123456789Z GET /health 200 OK",
    //   containerId: "abc123",
    //   analysisMethod: "http_status"
    // }
  }









  async getSystemStats() { // ดูว่า container, image รันอยู่กี่ตัว เวอร์ชันอะไร
    try {
      // Get container counts
      const containers = await this.getContainers();
      const runningCount = containers.filter(c => c.state === 'running').length;
      const stoppedCount = containers.length - runningCount; // ไม่ได้รันกี่ตัว

      // Get Docker system info (this is a real Docker API endpoint)
      const systemInfo = await this.docker.info();
      
      // Get Docker system df (disk usage for Docker objects)
      const systemDf = await this.docker.df();

      return {                                            
        containers: {
          running: runningCount,
          stopped: stoppedCount,
          total: containers.length
        },
        docker: {
          version: systemInfo.ServerVersion,
          architecture: systemInfo.Architecture,
          operatingSystem: systemInfo.OperatingSystem,
          kernelVersion: systemInfo.KernelVersion
        },
        storage: {
          layersSize: systemDf.LayersSize,
          images: systemDf.Images.length,
          containers: systemDf.Containers.length,
          volumes: systemDf.Volumes.length,
          buildCache: systemDf.BuildCache.length
        }
      };

//       {
      //   "containers": {
      //     "running": 3,
      //     "stopped": 2,
      //     "total": 5
      //   },
      //   "docker": {
      //     "version": "24.0.7",
      //     "architecture": "x86_64",
      //     "operatingSystem": "Ubuntu 22.04",
      //     "kernelVersion": "5.15.0-91-generic"
      //   },
      //   "storage": {
      //     "layersSize": 1234567890,
      //     "images": 4,
      //     "containers": 5,
      //     "volumes": 2,
      //     "buildCache": 6
      //   }
      // }

    } catch (error) {
      console.error('Error fetching system stats:', error);
      throw error;
    }
  }

  // Get container stats (real Docker API endpoint)
  async getContainerStats(containerId) {
    try {
      const container = this.docker.getContainer(containerId); // Get the container instance
      const stats = await container.stats({ stream: false });
      
      // Calculate CPU percentage
      const cpuDelta = stats.cpu_stats.cpu_usage.total_usage - stats.precpu_stats.cpu_usage.total_usage; // container CPU usage delta
      const systemDelta = stats.cpu_stats.system_cpu_usage - stats.precpu_stats.system_cpu_usage; // system CPU usage delta
      const cpuPercentage = systemDelta > 0 ? (cpuDelta / systemDelta) * stats.cpu_stats.online_cpus * 100 : 0; // CPU usage percentage
      
      // Calculate memory usage
      const memoryUsage = stats.memory_stats.usage || 0; // ใช้ mem ไปเท่าไหร่
      const memoryLimit = stats.memory_stats.limit || 0; // mem ทั้งหมดที่มี
      const memoryPercentage = memoryLimit > 0 ? (memoryUsage / memoryLimit) * 100 : 0;
      
      // Calculate network stats
      const networkStats = {};
      if (stats.networks) {
        Object.keys(stats.networks).forEach(interfaceName => {
          const net = stats.networks[interfaceName];
          networkStats[interfaceName] = {
            rxBytes: net.rx_bytes,
            txBytes: net.tx_bytes,
            rxPackets: net.rx_packets,
            txPackets: net.tx_packets,
            rxErrors: net.rx_errors,
            txErrors: net.tx_errors,
            rxDropped: net.rx_dropped,
            txDropped: net.tx_dropped
          };
        });
      }
      
      // Calculate block I/O stats
      const blockStats = stats.blkio_stats || {};
      const blockRead = blockStats.io_service_bytes_recursive?.find(s => s.op === 'Read')?.value || 0;
      const blockWrite = blockStats.io_service_bytes_recursive?.find(s => s.op === 'Write')?.value || 0;
      
      return {
        timestamp: new Date().toISOString(),
        cpu: {
          usage: Math.round(cpuPercentage * 100) / 100,
          cores: stats.cpu_stats.online_cpus,
          totalUsage: stats.cpu_stats.cpu_usage.total_usage,
          systemUsage: stats.cpu_stats.system_cpu_usage
        },
        memory: {
          usage: memoryUsage,
          limit: memoryLimit,
          percentage: Math.round(memoryPercentage * 100) / 100,
          maxUsage: stats.memory_stats.max_usage || 0,
          stats: stats.memory_stats.stats || {}
        },
        network: networkStats,
        blockIO: {
          read: blockRead,
          write: blockWrite
        },
        pids: stats.pids_stats.current || 0
      };
    } catch (error) {
      console.error(`Error getting stats for container ${containerId}:`, error);
      throw error;
    }
  }

  // Get container resource usage summary
  async getContainerResourceUsage(containerId) {
    try {
      const stats = await this.getContainerStats(containerId);
      
      return {
        containerId,
        timestamp: stats.timestamp,
        cpu: {  
          usage: stats.cpu.usage,
          cores: stats.cpu.cores
        },
        memory: {
          usage: Math.round(stats.memory.usage / (1024 * 1024) * 100) / 100, // MB
          limit: Math.round(stats.memory.limit / (1024 * 1024) * 100) / 100, // MB
          percentage: stats.memory.percentage
        },
        network: {
          totalRx: Object.values(stats.network).reduce((sum, net) => sum + net.rxBytes, 0),
          totalTx: Object.values(stats.network).reduce((sum, net) => sum + net.txBytes, 0)
        },
        blockIO: {
          read: Math.round(stats.blockIO.read / (1024 * 1024) * 100) / 100, // MB
          write: Math.round(stats.blockIO.write / (1024 * 1024) * 100) / 100 // MB
        },
        pids: stats.pids
      };
    } catch (error) {
      console.error(`Error getting resource usage for container ${containerId}:`, error);
      throw error;
    }
  }

  // Get all containers with their resource usage
  async getContainersWithStats() {
    try {
      const containers = await this.getContainers();
      const containersWithStats = [];
      
      for (const container of containers) {
        try {
          if (container.state === 'running') {
            const resourceUsage = await this.getContainerResourceUsage(container.id);
            containersWithStats.push({
              ...container,
              resourceUsage
            });
          } else {
            containersWithStats.push({
              ...container,
              resourceUsage: null
            });
          }
        } catch (error) {
          console.error(`Error getting stats for container ${container.id}:`, error);
          containersWithStats.push({
            ...container,
            resourceUsage: null
          });
        }
      }
      
      return containersWithStats;
    } catch (error) {
      console.error('Error getting containers with stats:', error);
      throw error;
    }
  }
}

module.exports = new DockerService(); 

/**
 * getContainers - Fetches all containers, including stopped ones, and returns their details.
 * getContainerDetails - Retrieves detailed information about a SPECTIFIC container.
 * discoverApiRoutes - Attempts to discover API routes by checking common endpoints on exposed ports.
 */