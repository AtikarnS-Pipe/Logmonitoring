const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
  getLogs,
  postLogs,
  getLog,
  getStatistics,
  deleteLog,
  cleanupOldLogs
} = require('../controllers/logController');

/**
 * @route   GET /api/logs
 * @desc    ดึงรายการ log monitor
 * @access  Private
 */
router.get('/', getLogs);
/**
 * @route   GET /api/logs
 * @desc    ดึงรายการ log monitor
 * @access  Private
 */
router.post('/',  postLogs);

/**
 * @route   GET /api/logs/statistics
 * @desc    ดึงสถิติ monitoring
 * @access  Private
 */
// router.get('/statistics', authMiddleware, getStatistics);

/**
 * @route   GET /api/logs/:id
 * @desc    ดึงข้อมูล log ตาม ID
 * @access  Private
 */
// router.get('/:id', authMiddleware, getLog);

/**
 * @route   DELETE /api/logs/:id
 * @desc    ลบ log
 * @access  Private (Admin only)
 */
// router.delete('/:id', authMiddleware, requireRole('admin'), deleteLog);

/**
 * @route   POST /api/logs/cleanup
 * @desc    ลบ logs เก่า
 * @access  Private (Admin only)
 */
// router.post('/cleanup', authMiddleware, requireRole('admin'), cleanupOldLogs);

module.exports = router;
