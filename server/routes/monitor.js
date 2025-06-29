const express = require('express');
const router = express.Router();
const logMonitorService = require('../services/logMonitorService');

// Start log monitoring for a container
router.post('/start/:containerId', async (req, res) => {
  try {
    const { containerId } = req.params;
    
    const result = await logMonitorService.startLogMonitoring(containerId, req.io);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Stop log monitoring for a container
router.post('/stop/:containerId', async (req, res) => {
  try {
    const { containerId } = req.params;
    logMonitorService.stopLogMonitoring(containerId);
    
    res.json({
      success: true,
      data: { message: 'Log monitoring stopped' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get monitoring status for all containers
router.get('/status', async (req, res) => {
  try {
    const activeMonitors = logMonitorService.getActiveMonitors();
    const status = {
      activeContainers: activeMonitors.length,
      containers: activeMonitors.map(containerId => ({
        containerId,
        isMonitoring: logMonitorService.isMonitoring(containerId)
      }))
    };
    
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get log history for a specific container
router.get('/logs/:containerId', async (req, res) => {
  try {
    const { containerId } = req.params;
    const { limit = 100 } = req.query;
    
    const logs = logMonitorService.getLogHistory(containerId, parseInt(limit));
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
router.get('/stats/:containerId', async (req, res) => {
  try {
    const { containerId } = req.params;
    const stats = logMonitorService.getHealthStats(containerId);
    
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
router.get('/activity/:containerId', async (req, res) => {
  try {
    const { containerId } = req.params;
    const { minutes = 5 } = req.query;
    
    const activity = logMonitorService.getApiActivitySummary(containerId, parseInt(minutes));
    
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

// Check if container is being monitored
router.get('/status/:containerId', async (req, res) => {
  try {
    const { containerId } = req.params;
    const isMonitoring = logMonitorService.isMonitoring(containerId);
    const stats = logMonitorService.getHealthStats(containerId);
    
    res.json({
      success: true,
      data: {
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

module.exports = router; 