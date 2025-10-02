const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User Schema สำหรับ Authentication
 * เก็บข้อมูล username และ password ที่เข้ารหัสแล้ว
 */
const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'กรุณาระบุ username'],
    unique: true,
    trim: true,
    minlength: [3, 'username ต้องมีอย่างน้อย 3 ตัวอักษร'],
    maxlength: [50, 'username ต้องไม่เกิน 50 ตัวอักษร']
  },
  password: {
    type: String,
    required: [true, 'กรุณาระบุ password'],
    minlength: [6, 'password ต้องมีอย่างน้อย 6 ตัวอักษร']
  },
  role: {
    type: String,
    enum: ['admin', 'user'],
    default: 'user'
  },
  lastLogin: {
    type: Date,
    default: new Date()
  },
  otp: {
    code: {
        type: String,
        default: null,
    },
    expireAt: {
        type: Date,
        default: null,
    },
    used: {
        type: Boolean,
        default: false,
    }
  }
}, {
  timestamps: true // เพิ่ม createdAt และ updatedAt อัตโนมัติ
});

// เข้ารหัส password ก่อน save
userSchema.pre('save', async function(next) {
  // ถ้า password ไม่ได้แก้ไข ให้ข้ามไป
  if (!this.isModified('password')) return next();
  
  // เข้ารหัส password
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Method สำหรับเปรียบเทียบ password const isMatch = await user.comparePassword('123456'); 
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// เวลาแปลงเป็น JSON → ลบ password ออกไปไม่ให้หลุดออกมา res.json(user);
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  delete userObject.password;
  return userObject;
};

module.exports = mongoose.model('User', userSchema);
