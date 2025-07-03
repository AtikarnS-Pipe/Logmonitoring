const os = require('os');
const http = require('http');
let systeminformation = null;

// Try to load the optional `systeminformation` library. If it is not installed the
// service will gracefully fall back to the built-in `os` module. The package is
// already a production dependency of this project, but this extra guard makes
// the service more robust when code is reused elsewhere.
try {
  // eslint-disable-next-line global-require, import/no-extraneous-dependencies
  systeminformation = require('systeminformation');
  console.log('📊 systeminformation module loaded – will use it for host metrics.');
} catch (err) {
  console.warn('⚠️  systeminformation module not installed – falling back to Node.js os module.');
}

// Check if we're running inside Docker
const isRunningInDocker = () => {
  try {
    const fs = require('fs');
    return fs.existsSync('/.dockerenv') || 
           fs.readFileSync('/proc/self/cgroup', 'utf8').includes('docker');
  } catch (error) {
    return false;
  }
};

class SystemService {
  constructor() {
    this.inDocker = isRunningInDocker();
    if (this.inDocker) {
      console.log('🐳 Running inside Docker - will use external host-stats server for system metrics');
    } else {
      console.log('🖥️  Running natively - will use systeminformation/os module for system metrics');
    }
  }

  // Fetch stats from external stats servers (when running in Docker)
  async fetchHostStats() {
    // Prefer Node.js host-stats server first (requested behavior)
    try {
      const nodeStats = await this.fetchFromServer('host-stats', 9110, '/stats');
      if (nodeStats) {
        console.log('✅ Using Node.js host-stats server');
        return nodeStats;
      }
    } catch (error) {
      console.warn('⚠️  host-stats server not available, trying Python stats fallback:', error.message);
    }

    // Fallback to Python stats server (still useful on some hosts)
    try {
      const pythonStats = await this.fetchFromServer('python-stats', 9111, '/stats');
      if (pythonStats) {
        console.log('✅ Using Python stats server (psutil) as fallback');
        return this.transformPythonStats(pythonStats);
      }
    } catch (error) {
      console.error('❌ Both stats servers failed:', error.message);
      throw error;
    }
  }

  // Generic method to fetch from any stats server
  async fetchFromServer(hostname, port, path) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: this.inDocker ? hostname : 'localhost',
        port: port,
        path: path,
        method: 'GET',
        timeout: 5000
      };
      
      const req = http.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const stats = JSON.parse(data);
            // Handle both direct stats and wrapped responses
            resolve(stats.data || stats);
          } catch (error) {
            reject(new Error('Failed to parse stats JSON'));
          }
        });
      });
      
      req.on('error', (error) => {
        reject(error);
      });
      
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      req.end();
    });
  }

  // Transform Python stats to match our expected format
  transformPythonStats(pythonStats) {
    return {
      cpu: {
        usage: pythonStats.cpu.usage,
        cores: pythonStats.cpu.cores
      },
      memory: {
        total: pythonStats.memory.total,
        used: pythonStats.memory.used,
        free: pythonStats.memory.free,
        percentage: pythonStats.memory.percentage
      },
      storage: {
        total: pythonStats.storage.total,
        used: pythonStats.storage.used,
        free: pythonStats.storage.free,
        percentage: pythonStats.storage.percentage
      }
    };
  }

  // Return CPU usage (percentage) and number of cores
  async getCpuUsage() {
    // If running in Docker, use external host-stats server
    if (this.inDocker) {
      try {
        const stats = await this.fetchHostStats();
        if (stats && stats.cpu) {
          return {
            usage: Math.round(stats.cpu.usage),
            cores: stats.cpu.cores
          };
        }
      } catch (error) {
        console.error('Error fetching CPU stats from host-stats server:', error);
      }
    }

    // Use systeminformation if available (native execution)
    if (systeminformation) {
      try {
        const load = await systeminformation.currentLoad();
        return {
          usage: Math.round(load.currentLoad),
          cores: load.cpus.length
        };
      } catch (error) {
        console.error('Error getting CPU stats from systeminformation:', error);
      }
    }

    // Fallback using os module – provides an approximate snapshot
    const cpus = os.cpus();
    let idleTime = 0;
    let totalTime = 0;

    cpus.forEach((cpu) => {
      Object.values(cpu.times).forEach((time) => {
        totalTime += time;
      });
      idleTime += cpu.times.idle;
    });

    const usage = totalTime > 0 ? Math.round(((totalTime - idleTime) / totalTime) * 100) : 0;
    return {
      usage,
      cores: cpus.length
    };
  }

  // Return memory stats in gigabytes
  async getMemoryUsage() {
    // If running in Docker, use external host-stats server
    if (this.inDocker) {
      try {
        const stats = await this.fetchHostStats();
        if (stats && stats.memory) {
          return {
            total: stats.memory.total,
            used: stats.memory.used,
            free: stats.memory.free,
            percentage: stats.memory.percentage
          };
        }
      } catch (error) {
        console.error('Error fetching memory stats from host-stats server:', error);
      }
    }

    // Use systeminformation if available (native execution)
    if (systeminformation) {
      try {
        const mem = await systeminformation.mem();
        const total = mem.total;
        const used = mem.used;
        const free = mem.free;
        return {
          total: +(total / 1024 ** 3).toFixed(2),
          used: +(used / 1024 ** 3).toFixed(2),
          free: +(free / 1024 ** 3).toFixed(2),
          percentage: Math.round((used / total) * 100)
        };
      } catch (error) {
        console.error('Error getting memory stats from systeminformation:', error);
      }
    }

    // Fallback – limited information but still useful
    const total = os.totalmem();
    const free = os.freemem();
    const used = total - free;
    return {
      total: +(total / 1024 ** 3).toFixed(2),
      used: +(used / 1024 ** 3).toFixed(2),
      free: +(free / 1024 ** 3).toFixed(2),
      percentage: Math.round((used / total) * 100)
    };
  }

  // Return disk usage aggregated across all mounted file-systems
  async getStorageUsage() {
    // If running in Docker, use external host-stats server
    if (this.inDocker) {
      try {
        const stats = await this.fetchHostStats();
        if (stats && stats.storage) {
          return {
            total: stats.storage.total,
            used: stats.storage.used,
            free: stats.storage.free,
            percentage: stats.storage.percentage
          };
        }
      } catch (error) {
        console.error('Error fetching storage stats from host-stats server:', error);
      }
    }

    // Use systeminformation if available (native execution)
    if (systeminformation) {
      try {
        const fsData = await systeminformation.fsSize();
        const totalBytes = fsData.reduce((sum, d) => sum + (d.size || 0), 0);
        const usedBytes = fsData.reduce((sum, d) => sum + (d.used || 0), 0);
        const freeBytes = totalBytes - usedBytes;

        return {
          total: +(totalBytes / 1024 ** 3).toFixed(2),
          used: +(usedBytes / 1024 ** 3).toFixed(2),
          free: +(freeBytes / 1024 ** 3).toFixed(2),
          percentage: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 100) : 0
        };
      } catch (error) {
        console.error('Error getting storage stats from systeminformation:', error);
      }
    }

    // No reliable cross-platform fallback for storage without external libs.
    // Return zeroed stats to indicate unavailability.
    return {
      total: 0,
      used: 0,
      free: 0,
      percentage: 0
    };
  }

  // Aggregate stats into a single object
  async getSystemStats() {
    const [cpu, memory, storage] = await Promise.all([
      this.getCpuUsage(),
      this.getMemoryUsage(),
      this.getStorageUsage()
    ]);

    return {
      timestamp: new Date().toISOString(),
      uptime: os.uptime(),
      platform: os.platform(),
      architecture: os.arch(),
      loadAverage: os.loadavg(),
      runningInDocker: this.inDocker,
      cpu,
      memory,
      storage
    };
  }
}

module.exports = new SystemService();
