const express = require('express');
const router = express.Router();
const systemService = require('../services/systemService');

// GET /api/system/stats
// Returns CPU, memory and storage statistics for the host machine.
router.get('/stats', async (req, res) => {
  try {
    const stats = await systemService.getSystemStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error fetching system stats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;