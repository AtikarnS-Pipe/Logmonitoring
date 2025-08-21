#!/usr/bin/env node

const http = require('http');
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');

const PORT = 9110;
const HOST = '0.0.0.0';

// Function to get host stats using Node.js and Linux proc filesystem
function getHostStats() {
  try {
    const stats = {
      cpu: getCpuStats(),
      memory: getMemoryStats(),
      storage: getStorageStats()
    };
    
    console.log('Generated stats:', JSON.stringify(stats, null, 2));
    return stats;
  } catch (error) {
    console.error('Error getting host stats:', error);
    console.error('Error message:', error.message);
    return {
      cpu: { usage: 0, cores: 0 },
      memory: { total: 0, used: 0, free: 0, percentage: 0 },
      storage: { total: 0, used: 0, free: 0, percentage: 0 }
    };
  }
}

function getCpuStats() {
  try {
    // Get CPU count
    const cores = os.cpus().length;
    
    // Try to get CPU usage from /proc/loadavg
    let usage = 0;
    try {
      const loadavg = os.loadavg();
      // Use 1-minute load average as a rough CPU usage indicator
      usage = Math.min(Math.round((loadavg[0] / cores) * 100), 100);
    } catch (error) {
      console.warn('Could not get CPU usage:', error.message);
    }
    
    return { usage, cores };
  } catch (error) {
    console.error('Error getting CPU stats:', error);
    return { usage: 0, cores: os.cpus().length };
  }
}

function getMemoryStats() {
  try {
    // Use Node.js os module for memory stats
    const totalBytes = os.totalmem();
    const freeBytes = os.freemem();
    const usedBytes = totalBytes - freeBytes;
    
    const total = +(totalBytes / (1024 ** 3)).toFixed(2);
    const used = +(usedBytes / (1024 ** 3)).toFixed(2);
    const free = +(freeBytes / (1024 ** 3)).toFixed(2);
    const percentage = Math.round((usedBytes / totalBytes) * 100);
    
    return { total, used, free, percentage };
  } catch (error) {
    console.error('Error getting memory stats:', error);
    return { total: 0, used: 0, free: 0, percentage: 0 };
  }
}

function getStorageStats() {
  try {
    // Try to use df command to get storage stats for root filesystem
    const output = execSync('df -h / | tail -1', { encoding: 'utf8' });
    const parts = output.trim().split(/\s+/);
    
    if (parts.length >= 4) {
      // Parse df output: Filesystem Size Used Avail Use% Mounted
      const sizeStr = parts[1];
      const usedStr = parts[2];
      const availStr = parts[3];
      const percentStr = parts[4];
      
      const total = parseSize(sizeStr);
      const used = parseSize(usedStr);
      const free = parseSize(availStr);
      const percentage = parseInt(percentStr.replace('%', ''));
      
      return { 
        total: +total.toFixed(2), 
        used: +used.toFixed(2), 
        free: +free.toFixed(2), 
        percentage 
      };
    }
  } catch (error) {
    console.warn('Could not get storage stats via df:', error.message);
  }
  
  // Fallback: return zero stats
  return { total: 0, used: 0, free: 0, percentage: 0 };
}

// Helper function to parse size strings like "10G", "512M", etc.
function parseSize(sizeStr) {
  const match = sizeStr.match(/^(\d+(?:\.\d+)?)(.*)?$/);
  if (!match) return 0;
  
  const size = parseFloat(match[1]);
  const unit = (match[2] || '').toUpperCase();
  
  switch (unit) {
    case 'T': return size;
    case 'G': return size;
    case 'M': return size / 1024;
    case 'K': return size / (1024 * 1024);
    default: return size / (1024 ** 3); // Assume bytes
  }
}

// Create HTTP server
const server = http.createServer((req, res) => {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/metrics' && req.method === 'GET') {
    try {
      const stats = getHostStats();
      
      // Format as Prometheus-style metrics
      let metrics = '';
      
      // CPU metrics
      metrics += `# HELP host_cpu_usage_percent CPU usage percentage\n`;
      metrics += `# TYPE host_cpu_usage_percent gauge\n`;
      metrics += `host_cpu_usage_percent ${stats.cpu.usage}\n`;
      metrics += `# HELP host_cpu_cores Number of CPU cores\n`;
      metrics += `# TYPE host_cpu_cores gauge\n`;
      metrics += `host_cpu_cores ${stats.cpu.cores}\n`;
      
      // Memory metrics
      metrics += `# HELP host_memory_total_bytes Total memory in bytes\n`;
      metrics += `# TYPE host_memory_total_bytes gauge\n`;
      metrics += `host_memory_total_bytes ${stats.memory.total * 1024 * 1024 * 1024}\n`;
      metrics += `# HELP host_memory_used_bytes Used memory in bytes\n`;
      metrics += `# TYPE host_memory_used_bytes gauge\n`;
      metrics += `host_memory_used_bytes ${stats.memory.used * 1024 * 1024 * 1024}\n`;
      metrics += `# HELP host_memory_free_bytes Free memory in bytes\n`;
      metrics += `# TYPE host_memory_free_bytes gauge\n`;
      metrics += `host_memory_free_bytes ${stats.memory.free * 1024 * 1024 * 1024}\n`;
      metrics += `# HELP host_memory_usage_percent Memory usage percentage\n`;
      metrics += `# TYPE host_memory_usage_percent gauge\n`;
      metrics += `host_memory_usage_percent ${stats.memory.percentage}\n`;
      
      // Storage metrics
      metrics += `# HELP host_storage_total_bytes Total storage in bytes\n`;
      metrics += `# TYPE host_storage_total_bytes gauge\n`;
      metrics += `host_storage_total_bytes ${stats.storage.total * 1024 * 1024 * 1024}\n`;
      metrics += `# HELP host_storage_used_bytes Used storage in bytes\n`;
      metrics += `# TYPE host_storage_used_bytes gauge\n`;
      metrics += `host_storage_used_bytes ${stats.storage.used * 1024 * 1024 * 1024}\n`;
      metrics += `# HELP host_storage_free_bytes Free storage in bytes\n`;
      metrics += `# TYPE host_storage_free_bytes gauge\n`;
      metrics += `host_storage_free_bytes ${stats.storage.free * 1024 * 1024 * 1024}\n`;
      metrics += `# HELP host_storage_usage_percent Storage usage percentage\n`;
      metrics += `# TYPE host_storage_usage_percent gauge\n`;
      metrics += `host_storage_usage_percent ${stats.storage.percentage}\n`;
      
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(metrics);
    } catch (error) {
      console.error('Error generating metrics:', error);
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Error generating metrics');
    }
  } else if (req.url === '/stats' && req.method === 'GET') {
    try {
      const stats = getHostStats();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(stats, null, 2));
    } catch (error) {
      console.error('Error getting stats:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to get stats' }));
    }
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Host stats server running at http://${HOST}:${PORT}`);
  console.log('Available endpoints:');
  console.log('  GET /metrics - Prometheus-style metrics');
  console.log('  GET /stats   - JSON format stats');
});

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down host stats server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
}); 