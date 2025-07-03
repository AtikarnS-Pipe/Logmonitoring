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
    } catch (error) {
      console.error('Error fetching system stats:', error);
      throw error;
    }
  }

  // Get container stats (real Docker API endpoint)
  async getContainerStats(containerId) {
    try {
      const container = this.docker.getContainer(containerId);
      const stats = await container.stats({ stream: false });
      
      // Calculate CPU percentage
      const cpuDelta = stats.cpu_stats.cpu_usage.total_usage - stats.precpu_stats.cpu_usage.total_usage;
      const systemDelta = stats.cpu_stats.system_cpu_usage - stats.precpu_stats.system_cpu_usage;
      const cpuPercentage = systemDelta > 0 ? (cpuDelta / systemDelta) * stats.cpu_stats.online_cpus * 100 : 0;
      
      // Calculate memory usage
      const memoryUsage = stats.memory_stats.usage || 0;
      const memoryLimit = stats.memory_stats.limit || 0;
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