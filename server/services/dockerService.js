const Docker = require('dockerode');
const axios = require('axios');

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
  }

  async getContainerLogs(containerId, tail = 100) {
    try {
      const container = this.docker.getContainer(containerId);
      const logs = await container.logs({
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

  analyzeLogForApiHealth(logLine) {
    // Extract Docker timestamp if present (format: 2024-01-01T12:00:00.000000000Z)
    const dockerTimestampPattern = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)/;
    const dockerTimestampMatch = dockerTimestampPattern.exec(logLine);
    const dockerTimestamp = dockerTimestampMatch ? dockerTimestampMatch[1] : null;
    
    // Remove timestamp from log line for analysis
    const logContent = dockerTimestamp ? logLine.replace(dockerTimestamp, '').trim() : logLine;

    // Patterns for different types of health indicators
    const healthPatterns = {
      healthy: [
        /200\s+OK/i,
        /\b200\b/i,
        /started/i,
        /listening on/i,
        /server running/i,
        /ready to accept connections/i,
        /health check passed/i,
        /success/i
      ],
      warning: [
        /4\d{2}/i, // 4xx HTTP codes
        /slow/i,
        /timeout/i,
        /retry/i,
        /warning/i,
        /deprecated/i,
        /warn/i
      ],
      error: [
        /5\d{2}/i, // 5xx HTTP codes
        /error/i,
        /exception/i,
        /fatal/i,
        /crash/i,
        /fail/i,
        /connection refused/i
      ]
    };

    // Check for API request patterns
    const httpRequestPattern = /(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\s+([^\s]+)/i;
    const httpStatusPattern = /\b(\d{3})\b/;
    
    let healthStatus = 'info'; // Default to 'info' instead of 'unknown' so all logs show
    let apiInfo = null;

    // Extract HTTP method and path
    const requestMatch = httpRequestPattern.exec(logContent);
    const statusMatch = httpStatusPattern.exec(logContent);

    if (requestMatch) {
      apiInfo = {
        method: requestMatch[1].toUpperCase(),
        path: requestMatch[2],
        statusCode: statusMatch ? parseInt(statusMatch[1]) : null
      };
    }

    // Determine health status
    for (const [status, patterns] of Object.entries(healthPatterns)) {
      if (patterns.some(pattern => pattern.test(logContent))) {
        healthStatus = status;
        break;
      }
    }

    return {
      healthStatus,
      apiInfo,
      timestamp: new Date().toISOString(),
      dockerTimestamp: dockerTimestamp,
      logLine: logContent,
      rawLog: logLine
    };
  }

  async getSystemStats() {
    try {
      // Get container counts
      const containers = await this.getContainers();
      const runningCount = containers.filter(c => c.state === 'running').length;
      const stoppedCount = containers.length - runningCount;

      // Get system info
      const systemInfo = await this.docker.info();
      
      // Get system CPU and memory stats
      const cpuStats = await this.getCpuUsage();
      const memoryStats = await this.getMemoryUsage();
      const storageStats = await this.getStorageUsage();

      return {
        containers: {
          running: runningCount,
          stopped: stoppedCount,
          total: containers.length
        },
        cpu: cpuStats,
        memory: memoryStats,
        storage: storageStats,
        system: {
          dockerVersion: systemInfo.ServerVersion,
          architecture: systemInfo.Architecture,
          operatingSystem: systemInfo.OperatingSystem,
          kernelVersion: systemInfo.KernelVersion
        }
      };
    } catch (error) {
      console.error('Error fetching system stats:', error);
      throw error;
    }
  }

  async getCpuUsage() {
    try {
      // Get CPU stats from system
      const fs = require('fs');
      const os = require('os');

      // For Linux systems, read from /proc/stat
      if (process.platform === 'linux') {
        try {
          const cpuinfo = fs.readFileSync('/proc/stat', 'utf8');
          const lines = cpuinfo.split('\n');
          const cpuLine = lines[0];
          const cpuTimes = cpuLine.split(/\s+/).slice(1).map(Number);
          
          const idle = cpuTimes[3];
          const total = cpuTimes.reduce((acc, time) => acc + time, 0);
          const usage = Math.round(((total - idle) / total) * 100);
          
          return {
            usage: usage,
            cores: os.cpus().length
          };
        } catch {
          // Fallback to OS module
          const cpus = os.cpus();
          let totalIdle = 0;
          let totalTick = 0;
          
          cpus.forEach(cpu => {
            for (const type in cpu.times) {
              totalTick += cpu.times[type];
            }
            totalIdle += cpu.times.idle;
          });
          
          const usage = Math.round(100 - ~~(100 * totalIdle / totalTick));
          
          return {
            usage: usage,
            cores: cpus.length
          };
        }
      } else {
        // For other platforms, use load average as approximation
        const loadAvg = os.loadavg()[0];
        const cpuCount = os.cpus().length;
        const usage = Math.min(Math.round((loadAvg / cpuCount) * 100), 100);
        
        return {
          usage: usage,
          cores: cpuCount
        };
      }
    } catch (error) {
      console.error('Error getting CPU usage:', error);
      return {
        usage: 0,
        cores: require('os').cpus().length
      };
    }
  }

  async getMemoryUsage() {
    try {
      const os = require('os');
      const totalMemory = os.totalmem();
      const freeMemory = os.freemem();
      const usedMemory = totalMemory - freeMemory;
      
      return {
        total: Math.round(totalMemory / (1024 * 1024 * 1024) * 100) / 100, // GB
        used: Math.round(usedMemory / (1024 * 1024 * 1024) * 100) / 100, // GB
        free: Math.round(freeMemory / (1024 * 1024 * 1024) * 100) / 100, // GB
        percentage: Math.round((usedMemory / totalMemory) * 100)
      };
    } catch (error) {
      console.error('Error getting memory usage:', error);
      return {
        total: 0,
        used: 0,
        free: 0,
        percentage: 0
      };
    }
  }

  async getStorageUsage() {
    try {
      const fs = require('fs');
      const path = require('path');
      
      // Get disk usage for the root filesystem
      if (process.platform === 'linux' || process.platform === 'darwin') {
        const { execSync } = require('child_process');
        try {
          const dfOutput = execSync('df / --output=size,used,avail', { encoding: 'utf8' });
          const lines = dfOutput.trim().split('\n');
          if (lines.length > 1) {
            const [, size, used, available] = lines[1].split(/\s+/).map(Number);
            
            // Convert from KB to GB
            const totalGB = Math.round(size / (1024 * 1024) * 100) / 100;
            const usedGB = Math.round(used / (1024 * 1024) * 100) / 100;
            const freeGB = Math.round(available / (1024 * 1024) * 100) / 100;
            const percentage = Math.round((used / size) * 100);
            
            return {
              total: totalGB,
              used: usedGB,
              free: freeGB,
              percentage: percentage
            };
          }
        } catch {
          // Fallback method
        }
      }
      
      // Windows or fallback method
      const stats = fs.statSync('/');
      return {
        total: 0,
        used: 0,
        free: 0,
        percentage: 0
      };
    } catch (error) {
      console.error('Error getting storage usage:', error);
      return {
        total: 0,
        used: 0,
        free: 0,
        percentage: 0
      };
    }
  }
}

module.exports = new DockerService(); 