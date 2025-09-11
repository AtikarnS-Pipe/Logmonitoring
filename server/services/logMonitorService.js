const dockerService = require('./dockerService');

class LogMonitorService {
  constructor() {
    this.activeStreams = new Map(); // containerId -> stream info เก็บ log streams ที่กำลังทำงานอยู่
    this.logHistory = new Map(); // containerId -> log entries เก็บประวัติ log entries ล่าสุด (จำกัด 100 entries)
    this.healthStats = new Map(); // containerId -> health statistics เก็บสถิติสุขภาพของแต่ละ container (healthy/warning/error)
    this.socketConnections = new Map(); // containerId -> socket connections เก็บ WebSocket connections สำหรับส่งข้อมูล real-time
    this.requestGroups = new Map(); // containerId -> active request groups  จัดกลุ่ม logs ที่เกี่ยวข้องกับ HTTP request เดียวกัน
    this.requestCounter = new Map(); // containerId -> request counter   นับจำนวน request ใน container
    this.streamLocks = new Map(); // containerId -> lock status ป้องกันการสร้าง stream ซ้ำ (lock mechanism) - (containerId, Date)
  }

  async startLogMonitoring(containerId, socketIO) {
    try {
      console.log(`=== STARTING LOG MONITORING FOR CONTAINER: ${containerId} ===`);
      
      // Check if this container is already being processed (lock mechanism)
      if (this.streamLocks.has(containerId)) { // ตรวจสอบว่ามี lock ของ container นี้อยู่หรือไม่
        const lockTime = this.streamLocks.get(containerId);
        const lockAge = Date.now() - lockTime;
        
        // If lock is older than 30 seconds, consider it stale and clear it
        if (lockAge > 30000) {
          console.log(`🕐 STALE LOCK DETECTED: ${containerId} (${lockAge}ms old) - clearing stale lock`);
          this.streamLocks.delete(containerId);
        } else {
          console.log(`🔒 CONTAINER LOCKED: ${containerId} - rejecting duplicate request (lock age: ${lockAge}ms)`);
          throw new Error(`Container ${containerId} is already being processed (try again in a few seconds)`);
        }
      }
      
      // Set lock with timestamp to prevent duplicate processing
      this.streamLocks.set(containerId, Date.now());
      console.log(`🔐 LOCK SET for container: ${containerId}`);
      
      console.log(`Active streams before start:`, Array.from(this.activeStreams.keys()));
      
      // Always stop any existing monitoring first
      if (this.activeStreams.has(containerId)) {
        console.log(`⚠️  EXISTING STREAM FOUND! Stopping existing monitoring for container: ${containerId}`);
        this.stopLogMonitoring(containerId);
        
        // Wait a bit to ensure cleanup is complete
        await new Promise(resolve => setTimeout(resolve, 300));
      }

      // Double check no streams exist
      if (this.activeStreams.has(containerId)) {
        console.error(`❌ CRITICAL: Stream still exists after cleanup for container: ${containerId}`);
        this.streamLocks.delete(containerId); // Release lock
        throw new Error('Failed to cleanup existing stream');
      }

      // Initialize/reset log history, stats, and request tracking
      this.logHistory.set(containerId, []);
      this.healthStats.set(containerId, {
        healthy: 0,
        warning: 0,
        error: 0,
        total: 0,
        startTime: new Date().toISOString(),
        lastUpdate: new Date().toISOString()
      });
      
      // Reset request tracking
      this.requestGroups.set(containerId, new Map());
      this.requestCounter.set(containerId, 0);

      console.log(`🚀 Creating new log stream for container: ${containerId}`);
      
      // Start streaming logs
      const logStream = await dockerService.streamContainerLogs(containerId, (logLine) => {
        // console.log(`📝 CALLBACK TRIGGERED for ${containerId}: ${logLine.substring(0, 50)}...`);
        this.processLogLine(containerId, logLine, socketIO);
      });

      this.activeStreams.set(containerId, {
        stream: logStream,
        startTime: new Date().toISOString(),
        id: `stream-${Date.now()}-${Math.random()}`
      });

      // Release lock after successful creation
      this.streamLocks.delete(containerId);
      console.log(`🔓 LOCK RELEASED for container: ${containerId}`);

      console.log(`✅ Successfully started log monitoring for container: ${containerId}`);
      console.log(`Active streams after start:`, Array.from(this.activeStreams.keys()));
      return { success: true, message: 'Log monitoring started' };
    } catch (error) {
      // Release lock on error
      this.streamLocks.delete(containerId);
      console.log(`🔓 LOCK RELEASED (ERROR) for container: ${containerId}`);
      console.error('❌ Error starting log monitoring:', error);
      throw error;
    }
  }

  stopLogMonitoring(containerId) {
    console.log(`🛑 STOPPING LOG MONITORING for container: ${containerId}`);
    
    const streamInfo = this.activeStreams.get(containerId);
    if (streamInfo && streamInfo.stream) {
      console.log(`💥 Destroying stream ${streamInfo.id} for container: ${containerId}`);
      streamInfo.stream.destroy();
      streamInfo.stream.removeAllListeners();
      this.activeStreams.delete(containerId);
      
      // Clean up all related data
      this.logHistory.delete(containerId);
      this.healthStats.delete(containerId);
      this.requestGroups.delete(containerId);
      this.requestCounter.delete(containerId);
      
      console.log(`✅ Stopped log monitoring for container: ${containerId}`);
    } else {
      console.log(`❌ No active stream found for container: ${containerId}`);
    }
    
    // Also clean up any locks
    if (this.streamLocks.has(containerId)) {
      this.streamLocks.delete(containerId);
      console.log(`🔓 CLEANED UP LOCK for container: ${containerId}`);
    }
  }

  processLogLine(containerId, logLine, socketIO) {
    // Analyze the log line for API health indicators 
    const analysis = dockerService.analyzeLogForApiHealth(logLine); // ถ้าเจอ status < 400 ให้ถือว่า healthy

    console.log(`📅 TIMESTAMP: ${analysis.dockerTimestamp || 'N/A'} | LOG: ${analysis.logLine.substring(0, 50)}...`);
    
    // Get log history
    const history = this.logHistory.get(containerId) || [];
    
    // ถ้าข้อความ log ล่าสุด (rawLog) เหมือนกับอันก่อนหน้า เป๊ะ และอยู่ติดกัน → ไม่ต้องเก็บซ้ำ
    const isConsecutiveDuplicate = history.length > 0 && 
      history[history.length - 1].rawLog === analysis.rawLog;
    
    if (isConsecutiveDuplicate) {
      console.log(`🚫 CONSECUTIVE DUPLICATE: Skipping identical log`);
      return;
    }
    
    // Add log entry
    history.push(analysis);
    if (history.length > 100) {
      history.shift(); // ลบตัวเก่าสุดออก ลบหัว
    }
    this.logHistory.set(containerId, history);

    // Update health statistics
    const stats = this.healthStats.get(containerId);
    if (stats) {
      stats.total++;
      
      // Initialize counters if they don't exist
      if (!stats[analysis.healthStatus]) {
        stats[analysis.healthStatus] = 0;
      }
      stats[analysis.healthStatus]++;
      
      stats.lastUpdate = new Date().toISOString();
      
      // Calculate percentages for known health statuses
      const knownStatuses = ['healthy', 'warning', 'error', 'info'];
      knownStatuses.forEach(status => {
        if (!stats[status]) stats[status] = 0;
        stats[`${status}Percent`] = stats.total > 0 ? 
          ((stats[status] / stats.total) * 100).toFixed(1) : 0;
      });
    }

    // Emit real-time update via WebSocket
    console.log(`✅ EMITTING LOG: container ${containerId}, health: ${analysis.healthStatus}`);
    socketIO.emit('log-update', {
      containerId,
      analysis: analysis,
      stats: stats
    });
  //   {
  //   healthStatus: "healthy",
  //   apiInfo: { method: "GET", path: "/api/users", statusCode: 200 },
  //   timestamp: "2025-08-11T02:00:00.000Z",
  //   dockerTimestamp: "2025-08-11T02:00:00.000Z",
  //   logLine: "GET /api/users 200 OK",
  //   rawLog: "2025-08-11T02:00:00.000Z GET /api/users 200 OK"
  // }
  }

  // use  for?
  groupLogWithRequest(containerId, analysis) { 
    if (!this.requestGroups.has(containerId)) {
      this.requestGroups.set(containerId, new Map());
      this.requestCounter.set(containerId, 0);
    }

    const activeRequests = this.requestGroups.get(containerId);
    let counter = this.requestCounter.get(containerId);

    // Generate request identifier based on available information
    const requestKey = this.generateRequestKey(analysis);
    
    // Check if this is a new request start
    const isNewRequest = this.isRequestStart(analysis);
    const isRequestEnd = this.isRequestEnd(analysis);

    let groupedRequest = null;

    if (isNewRequest || !activeRequests.has(requestKey)) {
      // Create new request group
      counter++;
      this.requestCounter.set(containerId, counter);
      
      groupedRequest = {
        requestId: `req_${containerId}_${counter}`,
        requestKey: requestKey,
        method: analysis.httpMethod || 'UNKNOWN',
        path: analysis.path || '/',
        clientIp: analysis.clientIp || 'unknown',
        startTime: analysis.timestamp,
        endTime: null,
        status: 'active',
        healthStatus: analysis.healthStatus,
        httpStatus: analysis.httpStatus,
        logEntries: [analysis],
        duration: null,
        summary: this.generateRequestSummary(analysis)
      };

      activeRequests.set(requestKey, groupedRequest);
    } else {
      // Add to existing request group
      groupedRequest = activeRequests.get(requestKey);
      groupedRequest.logEntries.push(analysis);
      
      // Update request status and health
      if (analysis.httpStatus) {
        groupedRequest.httpStatus = analysis.httpStatus;
      }
      
      // Update health status (errors override everything, warnings override healthy)
      if (analysis.healthStatus === 'error' || 
          (analysis.healthStatus === 'warning' && groupedRequest.healthStatus !== 'error') ||
          (analysis.healthStatus === 'healthy' && groupedRequest.healthStatus === 'unknown')) {
        groupedRequest.healthStatus = analysis.healthStatus;
      }

      groupedRequest.summary = this.generateRequestSummary(analysis, groupedRequest.logEntries);
    }

    // Check if request is completed
    if (isRequestEnd || groupedRequest.logEntries.length >= 10) {
      groupedRequest.status = 'completed';
      groupedRequest.endTime = analysis.timestamp;
      groupedRequest.duration = new Date(analysis.timestamp) - new Date(groupedRequest.startTime);
      
      // Remove from active requests
      activeRequests.delete(requestKey);
    }

    // Clean up old active requests (older than 30 seconds)
    const now = new Date();
    for (const [key, request] of activeRequests.entries()) {
      if (now - new Date(request.startTime) > 30000) {
        request.status = 'timeout';
        request.endTime = now.toISOString();
        activeRequests.delete(key);
      }
    }

    return groupedRequest;
  }

  // use  for?
  generateRequestKey(analysis) {
    // Generate a key to group related log entries
    const timestamp = new Date(analysis.timestamp);
    const timeWindow = Math.floor(timestamp.getTime() / 1000); // 1-second window
    
    return `${analysis.clientIp || 'unknown'}_${analysis.httpMethod || 'UNKNOWN'}_${analysis.path || '/'}_${timeWindow}`;
  }

  isRequestStart(analysis) {
    // Patterns that indicate start of a new request
    const startPatterns = [
      /started\s+(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)/i,
      /incoming\s+request/i,
      /processing\s+request/i,
      /^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\s+/i
    ];

    return startPatterns.some(pattern => pattern.test(analysis.logLine)) || 
           (analysis.httpMethod && analysis.path);
  }

  isRequestEnd(analysis) {
    // Patterns that indicate end of a request
    const endPatterns = [
      /completed\s+in\s+\d+/i,
      /response\s+sent/i,
      /request\s+(completed|finished|processed)/i,
      /status\s+\d{3}/i
    ];

    return endPatterns.some(pattern => pattern.test(analysis.logLine)) || 
           (analysis.httpStatus && analysis.httpStatus >= 200);
  }

  generateRequestSummary(analysis, allEntries = null) {
    const entries = allEntries || [analysis];
    
    // Create a summary of the request
    const summary = {
      totalLogLines: entries.length,
      hasError: entries.some(e => e.healthStatus === 'error'),
      hasWarning: entries.some(e => e.healthStatus === 'warning'),
      lastLogLine: entries[entries.length - 1].logLine.substring(0, 100) + '...'
    };

    return summary;
  }

  getLogHistory(containerId, limit = 100) {
    const history = this.logHistory.get(containerId) || [];
    return history.slice(-limit);
  }

  getHealthStats(containerId) {
    return this.healthStats.get(containerId) || {
      healthy: 0,
      warning: 0,
      error: 0,
      total: 0,
      healthyPercent: 0,
      warningPercent: 0,
      errorPercent: 0,
      startTime: new Date().toISOString(),
      lastUpdate: new Date().toISOString()
    };
  }

  isMonitoring(containerId) {
    return this.activeStreams.has(containerId);
  }

  getActiveMonitors() {
    return Array.from(this.activeStreams.keys());
  }

  stopAllMonitoring() {
    for (const containerId of this.activeStreams.keys()) {
      this.stopLogMonitoring(containerId);
    }
    this.logHistory.clear();
    this.healthStats.clear();
    this.streamLocks.clear(); // Clear all locks
  }

  // Force stop and cleanup for a specific container (clears locks)
  forceStopMonitoring(containerId) {
    console.log(`🔨 FORCE STOPPING monitoring for container: ${containerId}`);
    
    // Stop normal monitoring
    this.stopLogMonitoring(containerId);
    
    // Force clear lock
    if (this.streamLocks.has(containerId)) {
      this.streamLocks.delete(containerId);
      console.log(`🔓 FORCE CLEARED LOCK for container: ${containerId}`);
    }
    
    // Clear all data for this container
    this.logHistory.delete(containerId);
    this.healthStats.delete(containerId);
    this.requestGroups.delete(containerId);
    this.requestCounter.delete(containerId);
    
    console.log(`✅ Force cleanup completed for container: ${containerId}`);
  }

  // Get detailed status including locks
  getDetailedStatus() {
    return {
      activeStreams: Array.from(this.activeStreams.keys()),
      lockedContainers: Array.from(this.streamLocks.keys()),
      monitoredContainers: Array.from(this.logHistory.keys()),
      totalLocks: this.streamLocks.size,
      totalActiveStreams: this.activeStreams.size
    };
  }

  // Clear all locks (useful for debugging)
  clearAllLocks() {
    const lockedContainers = Array.from(this.streamLocks.keys());
    this.streamLocks.clear();
    console.log(`🧹 CLEARED ALL LOCKS for containers: ${lockedContainers.join(', ')}`);
    return lockedContainers;
  }

  // Check if container is locked
  isLocked(containerId) {
    return this.streamLocks.has(containerId);
  }

  // Get recent API activity summary
  getApiActivitySummary(containerId, minutes = 5) {
    const history = this.logHistory.get(containerId) || [];
    const cutoffTime = new Date(Date.now() - (minutes * 60 * 1000));
    
    const recentLogs = history.filter(log => 
      new Date(log.timestamp) > cutoffTime && 
      (log.httpMethod || log.httpStatus)
    );

    const summary = {
      totalRequests: recentLogs.length,
      methods: {},
      statusCodes: {},
      paths: {},
      errors: recentLogs.filter(log => log.healthStatus === 'error').length,
      warnings: recentLogs.filter(log => log.healthStatus === 'warning').length
    };

    // Aggregate data
    recentLogs.forEach(log => {
      if (log.httpMethod) {
        summary.methods[log.httpMethod] = (summary.methods[log.httpMethod] || 0) + 1;
      }
      if (log.httpStatus) {
        summary.statusCodes[log.httpStatus] = (summary.statusCodes[log.httpStatus] || 0) + 1;
      }
      if (log.path) {
        summary.paths[log.path] = (summary.paths[log.path] || 0) + 1;
      }
    });

    return summary;
  }
}

module.exports = new LogMonitorService(); 