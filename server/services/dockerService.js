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
        
        // Split on control characters and newlines
        const potentialLines = rawData.split(/[\u0000-\u001F\u007F-\u009F\n\r]+/).filter(line => line.trim());
        
        // More flexible timestamp pattern - looks for timestamp anywhere in the line
        const timestampPattern = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z/;
        const logLines = potentialLines.filter(line => timestampPattern.test(line));
        
        console.log(`📝 FOUND ${logLines.length} VALID LOG LINES out of ${potentialLines.length} potential lines`);
        
        if (logLines.length > 0) {
          // Process each individual log line
          logLines.forEach((logLine, index) => {
            // Clean the line by removing any leading non-printable characters
            const cleanedLine = logLine.replace(/^[^\x20-\x7E]*/, '').trim();
            console.log(`📄 LOG LINE ${index + 1}: ${cleanedLine.substring(0, 80)}...`);
            callback(cleanedLine);
          });
        } else {
          // Fallback: clean and use the raw data
          const cleanedData = rawData.replace(/^[^\x20-\x7E]*/, '').trim();
          console.log(`⚠️  FALLBACK: No valid log lines found, using cleaned raw chunk: ${cleanedData.substring(0, 50)}...`);
          if (cleanedData) {
            callback(cleanedData);
          }
        }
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
    // Extract Docker timestamp from the log line (format: 2025-06-29T16:33:53.236936083Z)
    // Look for timestamp anywhere in the line, not just at the beginning
    const dockerTimestampMatch = logLine.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)/);
    const dockerTimestamp = dockerTimestampMatch ? dockerTimestampMatch[1] : null;
    
    // Clean log line by removing the Docker timestamp and any leading characters
    let cleanLogLine = logLine;
    if (dockerTimestamp) {
      // Remove everything up to and including the timestamp
      cleanLogLine = logLine.replace(/^.*?(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)\s*/, '').trim();
    } else {
      // Remove any leading non-printable characters
      cleanLogLine = logLine.replace(/^[^\x20-\x7E]*/, '').trim();
    }
    
    const analysis = {
      timestamp: dockerTimestamp || new Date().toISOString(), // Use Docker timestamp if available
      dockerTimestamp: dockerTimestamp,
      receivedAt: new Date().toISOString(), // When we received it
      logLine: cleanLogLine, // Clean log without timestamp prefix
      originalLogLine: logLine.trim(), // Original with timestamp
      healthStatus: 'unknown',
      indicators: []
    };

    // Debug timestamp extraction
    if (dockerTimestamp) {
      console.log(`🕐 EXTRACTED TIMESTAMP: ${dockerTimestamp} | CLEAN LOG: ${cleanLogLine.substring(0, 50)}...`);
    } else {
      console.log(`⚠️  NO TIMESTAMP FOUND in: ${logLine.substring(0, 50)}...`);
    }

    // Extract HTTP status code first (more specific patterns) - use clean log line
    let httpStatus = null;
    
    // Common web server log formats: "GET /path HTTP/1.1" 200 1234
    const webServerStatusMatch = cleanLogLine.match(/"\s+(\d{3})\s+/);
    if (webServerStatusMatch) {
      httpStatus = parseInt(webServerStatusMatch[1]);
    } else {
      // Fallback: look for any 3-digit number that looks like HTTP status
      const statusMatches = cleanLogLine.match(/\b([2-5]\d{2})\b/g);
      if (statusMatches) {
        // Take the first valid HTTP status code (200-599)
        for (const match of statusMatches) {
          const code = parseInt(match);
          if (code >= 200 && code <= 599) {
            httpStatus = code;
            break;
          }
        }
      }
    }

    if (httpStatus) {
      analysis.httpStatus = httpStatus;
    }

    // Enhanced health pattern matching
    const healthPatterns = {
      // Positive indicators
      healthy: [
        /\b(started|listening|ready|running|online)\b/i,
        /\b(server|service)\s+(started|running|ready)\b/i,
        /\b(port|listening)\s+\d+/i,
        /\bhealth\s*(check)?\s+(passed|ok|success)/i,
        /\b(ready|alive)\b/i
      ],
      // Warning indicators  
      warning: [
        /\b(warning|warn)\b/i,
        /\b(slow|timeout|retry|throttle)\b/i,
        /\b(rate\s*limit|throttle)/i,
        /\b(deprecated|outdated)\b/i
      ],
      // Error indicators
      error: [
        /\b(error|err|exception|fail|crash|fatal)\b/i,
        /\b(refused|unreachable|unavailable)\b/i,
        /\b(down|offline|disconnected)\b/i,
        /\b(stack\s*trace|traceback)\b/i,
        /\b(panic|abort)\b/i
      ]
    };

    // Determine health status based on HTTP status code if available
    if (httpStatus) {
      if (httpStatus >= 200 && httpStatus < 300) {
        analysis.healthStatus = 'healthy';
        analysis.indicators.push({
          type: 'healthy',
          pattern: 'HTTP 2xx status',
          match: httpStatus.toString()
        });
      } else if (httpStatus >= 400 && httpStatus < 500) {
        analysis.healthStatus = 'warning';
        analysis.indicators.push({
          type: 'warning', 
          pattern: 'HTTP 4xx status',
          match: httpStatus.toString()
        });
      } else if (httpStatus >= 500) {
        analysis.healthStatus = 'error';
        analysis.indicators.push({
          type: 'error',
          pattern: 'HTTP 5xx status', 
          match: httpStatus.toString()
        });
      }
    }

    // Check text patterns (only override if no HTTP status found or for errors) - use clean log line
    for (const [status, patterns] of Object.entries(healthPatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(cleanLogLine)) {
          // Errors always override, or set if no status determined yet
          if (status === 'error' || analysis.healthStatus === 'unknown') {
            analysis.healthStatus = status;
          }
          analysis.indicators.push({
            type: status,
            pattern: pattern.source,
            match: cleanLogLine.match(pattern)?.[0]
          });
          
          // Stop at first error found
          if (status === 'error') break;
        }
      }
      if (analysis.healthStatus === 'error') break;
    }

    // Extract additional context - use clean log line
    const ipMatch = cleanLogLine.match(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/);
    if (ipMatch) {
      analysis.clientIp = ipMatch[1];
    }

    const methodMatch = cleanLogLine.match(/\b(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\b/);
    if (methodMatch) {
      analysis.httpMethod = methodMatch[1];
    }

    // Extract path from quoted request or standalone
    let pathMatch = cleanLogLine.match(/"[A-Z]+\s+(\/[^\s"]*)/);
    if (!pathMatch) {
      pathMatch = cleanLogLine.match(/\s(\/[^\s]*)/);
    }
    if (pathMatch) {
      analysis.path = pathMatch[1];
    }

    // Add timing information for better grouping
    if (dockerTimestamp) {
      const dockerTime = new Date(dockerTimestamp);
      analysis.timestampMs = dockerTime.getTime();
      analysis.timestampReadable = dockerTime.toLocaleTimeString();
    }

    return analysis;
  }
}

module.exports = new DockerService(); 