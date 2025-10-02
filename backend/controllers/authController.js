const jwt = require('jsonwebtoken');
const User = require('../models/User');
require('dotenv').config({ path: './config/.env' });

/**
 * สร้าง JWT Token
 */
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN
  });
};

/**
 * ลงทะเบียนผู้ใช้ใหม่ (Admin Only)
 */
const register = async (req, res) => {
  try {
    const { username, password } = req.body;

    // ตรวจสอบข้อมูลที่จำเป็น
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'กรุณาระบุ username และ password'
      });
    }

    // ตรวจสอบว่า username ซ้ำหรือไม่
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username นี้มีผู้ใช้แล้ว'
      });
    }

    // สร้าง user ใหม่
    const user = await User.create({
      username,
      password,
      role: 'user'
    });

    // สร้าง token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'ลงทะเบียนสำเร็จ',
      data: {
        user: {
          id: user._id,
          username: user.username,
          role: user.role
        },
        token
      }
    });

  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการลงทะเบียน',
      error: error.message
    });
  }
};

/**
 * เข้าสู่ระบบ
 */
const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // ตรวจสอบข้อมูลที่จำเป็น
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'กรุณาระบุ username และ password'
      });
    }

    // หา user และรวม password field
    const user = await User.findOne({ username }).select('+password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Username หรือ password ไม่ถูกต้อง'
      });
    }

    // ตรวจสอบ password
    const isPasswordValid = await user.comparePassword(password);
    
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Username หรือ password ไม่ถูกต้อง'
      });
    }

    // อัพเดท lastLogin
    user.lastLogin = new Date();
    await user.save();

    // สร้าง token
    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          lastLogin: user.lastLogin
        },
        token
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal Server Error',
      error: error.message
    });
  }
};

/**
 * ดึงข้อมูลผู้ใช้ปัจจุบัน
 */
const getProfile = async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        user: req.user
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลผู้ใช้'
    });
  }
};

/**
 * เปลี่ยนรหัสผ่าน
 */
const changePassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    const user = req.user;
    if (!newPassword ) {
      return res.status(400).json({
        success: false,
        message: 'New password is missing'
      });
    }
    // หา user พร้อม password
    // เปลี่ยนรหัสผ่าน
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal Server Error',
      error: error.message
    });
  }
};

// input username before sending OTP in discord
async function sendOtp(req, res) {
  try {
    const { username } = req.body;
    const { user, otpCode } = await require('../services/authService').generateOtp(username);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    await require('../services/authService').sendOtpToDiscord(user.username, otpCode);

    res.json({
      success: true,
      message: 'OTP sent successfully'
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal Server Error',
      error: error.message
    });
  }
}

async function CheckOtp(req, res) {
  try {
    const { username, input_otp } = req.body;

    const { user } = await require('../services/authService').verifyOtp(username, input_otp);
    req.otpuser = user;
    const resetToken = jwt.sign({ id: user._id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '10m' });
    // ✅ 5. Response success
    return res.json({
      success: true,
      resetToken,
      message: 'OTP verified successfully'
    });

  } catch (error) {
    console.error('Verify OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error',
      error: error.message
    });
  }
}

module.exports = {
  register,
  login,
  getProfile,
  changePassword,
  sendOtp, CheckOtp
};
