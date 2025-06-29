const express = require('express');
const router = express.Router();
const dockerService = require('../services/dockerService');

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

// Discover API routes for a container
router.post('/containers/:id/discover', async (req, res) => {
  try {
    const { id } = req.params;
    const containerDetails = await dockerService.getContainerDetails(id);
    const discoveryResult = await dockerService.discoverApiRoutes(containerDetails);
    
    res.json({
      success: true,
      data: discoveryResult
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

module.exports = router; 