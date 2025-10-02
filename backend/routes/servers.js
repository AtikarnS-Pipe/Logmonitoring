const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
  getMonitorServers,
  getServer,
  createMonitorServer,
  updateMonitorServer,
  deleteMonitorServer
} = require('../controllers/serverController');


/**
 * @route   GET /backapi/servers/sse
 * @desc    ดึงรายการ server ทั้งหมด for frontend by SSE
 */ 
router.get('/sse', getMonitorServers);

/**
 * @route   GET /backapi/servers/
 * @desc    ดึงข้อมูล server 
 */
// router.get('/', authMiddleware, getServer);
router.get('/', getServer);

/**
 * @route   POST /backapi/servers/
 * @desc    สร้าง server ใหม่
 */
// router.post('/monitor', authMiddleware, createMonitorServer);
router.post('/', createMonitorServer);

/**
 * @route   PUT /backapi/servers/
 * @desc    แก้ไขข้อมูล server
 */
router.put('/', authMiddleware, updateMonitorServer);

/**
 * @route   DELETE /backapi/servers/:id
 * @desc    ลบ Server url by id
 */
// router.delete('/:id', authMiddleware, deleteMonitorServer);
router.delete('/:id', deleteMonitorServer);

module.exports = router;
