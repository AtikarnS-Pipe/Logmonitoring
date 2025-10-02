const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware สำหรับตรวจสอบ JWT Token
 * ใช้ป้องกัน routes ที่ต้องการ authentication
 */
const authMiddleware = async (req, res, next) => {
  try {
    // ดึง token จาก header
    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'ไม่พบ token หรือ format ไม่ถูกต้อง'
      });
    }

    const token = authHeader.replace('Bearer ', '');

    // ตรวจสอบ token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // หา user จาก database
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'ไม่พบ user หรือ token ไม่ถูกต้อง'
      });
    }

    // เพิ่ม user ข้อมูลเข้าไปใน req object
    req.user = user;
    next();
    
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token ไม่ถูกต้อง'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token หมดอายุ'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการตรวจสอบ authentication'
    });
  }
};

/**
 * Middleware สำหรับตรวจสอบ role
 * @param {...string} roles - roles ที่อนุญาต
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'ต้อง authenticate ก่อน'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'ไม่มีสิทธิ์เข้าถึง'
      });
    }

    next();
  };
};

module.exports = {
  authMiddleware,
  requireRole
};
