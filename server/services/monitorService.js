const axios = require('axios');

class MonitorService {
  constructor() {
    this.monitoringJobs = new Map();
    this.results = new Map();
  }

  startMonitoring(containerId, routes, interval = 5000, io) {
    // Stop existing monitoring for this container
    this.stopMonitoring(containerId);

    const monitorJob = {
      containerId,
      routes,
      interval,
      intervalId: null,
      active: true,
      startTime: Date.now()
    };

    const monitorFunction = async () => {
      if (!monitorJob.active) return;

      const results = [];
      
      for (const route of routes) {
        const startTime = Date.now();
        
        try {
          const response = await axios({
            method: route.method || 'GET',
            url: route.url,
            timeout: 10000,
            validateStatus: () => true // Accept any status code
          });

          const responseTime = Date.now() - startTime;
          
          const result = {
            url: route.url,
            method: route.method || 'GET',
            status: response.status,
            responseTime,
            timestamp: new Date().toISOString(),
            success: response.status >= 200 && response.status < 400,
            contentLength: response.headers['content-length'] || 0,
            contentType: response.headers['content-type'] || 'unknown',
            responseBody: response.data ? JSON.stringify(response.data).substring(0, 1000) : null, // Limit response body to 1000 chars
            headers: {
              'content-type': response.headers['content-type'],
              'content-length': response.headers['content-length'],
              'server': response.headers['server']
            }
          };

          results.push(result);
        } catch (error) {
          const responseTime = Date.now() - startTime;
          
          const result = {
            url: route.url,
            method: route.method || 'GET',
            status: 'error',
            responseTime,
            timestamp: new Date().toISOString(),
            success: false,
            error: error.message,
            errorCode: error.code
          };

          results.push(result);
        }
      }

      // Store results
      if (!this.results.has(containerId)) {
        this.results.set(containerId, []);
      }
      
      const containerResults = this.results.get(containerId);
      containerResults.push({
        timestamp: new Date().toISOString(),
        results
      });

      // Keep only last 100 monitoring cycles
      if (containerResults.length > 100) {
        containerResults.splice(0, containerResults.length - 100);
      }

      // Emit to connected clients
      if (io) {
        io.emit('monitoring-update', {
          containerId,
          timestamp: new Date().toISOString(),
          results
        });
      }
    };

    // Run immediately
    monitorFunction();

    // Schedule recurring monitoring
    monitorJob.intervalId = setInterval(monitorFunction, interval);
    
    this.monitoringJobs.set(containerId, monitorJob);
    
    return {
      success: true,
      message: `Monitoring started for container ${containerId}`,
      routeCount: routes.length,
      interval
    };
  }

  stopMonitoring(containerId) {
    const job = this.monitoringJobs.get(containerId);
    if (job) {
      job.active = false;
      if (job.intervalId) {
        clearInterval(job.intervalId);
      }
      this.monitoringJobs.delete(containerId);
      return { success: true, message: `Monitoring stopped for container ${containerId}` };
    }
    return { success: false, message: `No active monitoring found for container ${containerId}` };
  }

  getMonitoringStatus() {
    const status = [];
    
    for (const [containerId, job] of this.monitoringJobs) {
      status.push({
        containerId,
        active: job.active,
        routeCount: job.routes.length,
        interval: job.interval,
        startTime: job.startTime,
        uptime: Date.now() - job.startTime
      });
    }
    
    return status;
  }

  getResults(containerId, limit = 50) {
    const containerResults = this.results.get(containerId) || [];
    return containerResults.slice(-limit);
  }

  getAllResults() {
    const allResults = {};
    for (const [containerId, results] of this.results) {
      allResults[containerId] = results.slice(-10); // Last 10 results for overview
    }
    return allResults;
  }

  getContainerStats(containerId) {
    const results = this.results.get(containerId) || [];
    if (results.length === 0) return null;

    const latestResults = results[results.length - 1]?.results || [];
    const successCount = latestResults.filter(r => r.success).length;
    const totalCount = latestResults.length;
    const avgResponseTime = latestResults.reduce((sum, r) => sum + (r.responseTime || 0), 0) / totalCount;

    return {
      containerId,
      successRate: totalCount > 0 ? (successCount / totalCount) * 100 : 0,
      averageResponseTime: Math.round(avgResponseTime),
      totalEndpoints: totalCount,
      healthyEndpoints: successCount,
      lastChecked: results[results.length - 1]?.timestamp
    };
  }
}

module.exports = new MonitorService(); 