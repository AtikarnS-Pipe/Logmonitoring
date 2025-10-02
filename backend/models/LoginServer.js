const mongoose = require('mongoose');

/**
 * Server Schema สำหรับเก็บข้อมูล Server ที่ต้องการ Monitor
 * เก็บ server name, URL และการตั้งค่าต่างๆ
 */
const serverSchema = new mongoose.Schema({
  server_login_name: {
    type: String,
    required: [true, 'กรุณาระบุชื่อ server'],
    unique: true,
    trim: true,
    maxlength: [100, 'ชื่อ server ต้องไม่เกิน 100 ตัวอักษร']
  },
  login_test_url: {
    type: String,
    required: [true, 'กรุณาระบุ URL สำหรับทดสอบการ login'],
    trim: true,
    validate: {
      validator: v => /^https?:\/\/.+/.test(v),
      message: 'URL ต้องเริ่มต้นด้วย http:// หรือ https://'
    }
  },
  local_login: {
    tag_user: { type: String, default: 'input[name="email"]' },
    tag_pass: { type: String, default: 'input[name="password"]' },
    username: { type: String, required: [true, 'กรุณาระบุ username สำหรับ Test Login'] },
    password: { type: String, required: [true, 'กรุณาระบุ password สำหรับ Test Login'] },  // encrypt
    submit: { type: String, default: 'button:has-text("Sign in"), button[type="submit"]' }
  },
  assertAfterLogin: {
    text: { type: String } // เก็บ string แล้ว convert เป็น RegExp ทีหลัง
  }
}, {
  timestamps: true
});


module.exports = mongoose.model('LoginServer', serverSchema);
