const express = require('express');
const router = express.Router();
const dockerService = require('../services/dockerService');
const logMonitorService = require('../services/logMonitorService');

// Get all containers
router.get('/containers', async (req, res) => {
  try {
    const containers = await dockerService.getContainers();
    res.json({
      success: true,
      data: containers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get container details
router.get('/containers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const containerDetails = await dockerService.getContainerDetails(id);
    res.json({
      success: true,
      data: containerDetails
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get container logs
router.get('/containers/:id/logs', async (req, res) => {
  try {
    const { id } = req.params;
    const { tail = 100 } = req.query;
    const logs = await dockerService.getContainerLogs(id, parseInt(tail));
    
    res.json({
      success: true,
      data: {
        logs,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Start log monitoring for a container
router.post('/containers/:id/monitor/start', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await logMonitorService.startLogMonitoring(id, req.io);
    
    res.json({
      success: true,
      data: result,
      message: `Started monitoring logs for container ${id}`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Stop log monitoring for a container
router.post('/containers/:id/monitor/stop', async (req, res) => {
  try {
    const { id } = req.params;
    logMonitorService.stopLogMonitoring(id);
    
    res.json({
      success: true,
      message: `Stopped monitoring logs for container ${id}`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get monitoring status for all containers
router.get('/monitor/status', async (req, res) => {
  try {
    const activeMonitors = logMonitorService.getActiveMonitors();
    res.json({
      success: true,
      data: {
        activeContainers: activeMonitors.length,
        containers: activeMonitors
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get monitoring status for a specific container
router.get('/containers/:id/monitor/status', async (req, res) => {
  try {
    const { id } = req.params;
    const isMonitoring = logMonitorService.isMonitoring(id);
    const stats = logMonitorService.getHealthStats(id);
    
    res.json({
      success: true,
      data: {
        containerId: id,
        isMonitoring,
        stats
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get log history for a container
router.get('/containers/:id/monitor/logs', async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 100 } = req.query;
    const logs = logMonitorService.getLogHistory(id, parseInt(limit));
    
    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get health statistics for a container
router.get('/containers/:id/monitor/stats', async (req, res) => {
  try {
    const { id } = req.params;
    const stats = logMonitorService.getHealthStats(id);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get API activity summary for a container
router.get('/containers/:id/monitor/activity', async (req, res) => {
  try {
    const { id } = req.params;
    const { minutes = 5 } = req.query;
    const activity = logMonitorService.getApiActivitySummary(id, parseInt(minutes));
    
    res.json({
      success: true,
      data: activity
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Force stop monitoring for a container (clears locks)
router.post('/containers/:id/monitor/force-stop', async (req, res) => {
  try {
    const { id } = req.params;
    logMonitorService.forceStopLogMonitoring(id);
    
    res.json({
      success: true,
      message: `Force stopped monitoring logs for container ${id}`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get detailed monitoring status including locks
router.get('/monitor/status/detailed', async (req, res) => {
  try {
    const detailedStatus = logMonitorService.getDetailedStatus();
    res.json({
      success: true,
      data: detailedStatus
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Clear all locks (emergency use)
router.post('/monitor/clear-locks', async (req, res) => {
  try {
    const clearedContainers = logMonitorService.clearAllLocks();
    res.json({
      success: true,
      message: `Cleared locks for ${clearedContainers.length} containers`,
      data: {
        clearedContainers: clearedContainers
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Check if specific container is locked
router.get('/containers/:id/monitor/lock-status', async (req, res) => {
  try {
    const { id } = req.params;
    const isLocked = logMonitorService.isLocked(id);
    const isMonitoring = logMonitorService.isMonitoring(id);
    
    res.json({
      success: true,
      data: {
        containerId: id,
        isLocked: isLocked,
        isMonitoring: isMonitoring,
        canStart: !isLocked && !isMonitoring
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get Docker system statistics (containers, images, volumes, etc.)
router.get('/system/stats', async (req, res) => {
  try {
    const stats = await dockerService.getSystemStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get container stats (real Docker API)
router.get('/containers/:id/stats', async (req, res) => {
  try {
    const { id } = req.params;
    const stats = await dockerService.getContainerStats(id);
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get container resource usage summary
router.get('/containers/:id/resources', async (req, res) => {
  try {
    const { id } = req.params;
    const resourceUsage = await dockerService.getContainerResourceUsage(id);
    res.json({
      success: true,
      data: resourceUsage
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get all containers with their resource usage
router.get('/containers-with-stats', async (req, res) => {
  try {
    const containersWithStats = await dockerService.getContainersWithStats();
    res.json({
      success: true,
      data: containersWithStats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router; 