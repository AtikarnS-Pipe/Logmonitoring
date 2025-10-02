const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
  getPlaywrightToLogin,
  getPlaywrightServers,
  createLoginServer,
  updateLoginServer,
  deleteLoginURL
} = require('../controllers/serverController');

/**
 * @route   GET /backapi/login/
 * @desc    ดึงรายการ server ทั้งหมด for playwright services
 */ 
// router.get('/', authMiddleware, getServers);
router.get('/',  getPlaywrightToLogin);

/**
 * @route   GET /backapi/login/sse
 * @desc    ดึงรายการ server ที่ Login ทั้งหมด for frontend by SSE
 */ 
router.get('/sse',  getPlaywrightServers);

/**
 * @route   POST /backapi/login/
 * @desc    สร้าง login url ใหม่ 
 */
router.post('/', authMiddleware, createLoginServer);

/**
 * @route   PUT /backapi/login/
 * @desc    แก้ไขข้อมูล server
 */
router.put('/', authMiddleware, updateLoginServer);

/**
 * @route   DELETE /api/login/:id
 * @desc    ลบ login url by id
 */
router.delete('/:id', authMiddleware, deleteLoginURL);

module.exports = router;

