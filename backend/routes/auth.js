const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
  register,
  login,
  getProfile,
  changePassword, sendOtp, CheckOtp
} = require('../controllers/authController');

/**
 * @route   POST /backapi/auth/register
 * @desc    ลงทะเบียนผู้ใช้ใหม่
 * @access  Private (Admin Only)
 */
router.post('/register', authMiddleware, requireRole('admin'), register);

/**
 * @route   POST /backapi/auth/login
 * @desc    เข้าสู่ระบบ
 * @access  Public
 */
router.post('/login', login);

/**
 * @route   GET /backapi/auth/profile
 * @desc    ดึงข้อมูลผู้ใช้ปัจจุบัน
 * @access  Private
 */
router.get('/profile', authMiddleware, getProfile);

// /**
//  * @route   PUT /backapi/auth/change-password
//  * @desc    เปลี่ยนรหัสผ่าน
//  * @access  Private
//  */
// router.put('/change-password', authMiddleware, changePassword);

/**
 * @route   POST /backapi/auth/send-otp
 * @desc    ส่ง OTP ไปยังผู้ใช้
 * @access  Private
 */
router.post('/send-otp', sendOtp);

/**
 * @route   PUT /backapi/auth/verify-otp
 * @desc    Verify OTP for user
 * @access  Private
 */
router.post('/verify-otp', CheckOtp);

/**
 * @route   PUT /backapi/auth/reset-password
 * @desc    Reset user password with token
 * @access  Private
 */
router.put('/reset-password', authMiddleware, changePassword);

module.exports = router;
