const mongoose = require('mongoose');

/**
 * Server Schema สำหรับเก็บข้อมูล Server ที่ต้องการ Monitor
 * เก็บ server name, URL และการตั้งค่าต่างๆ
 */
const serverSchema = new mongoose.Schema({
  server_name: {
    type: String,
    required: [true, 'กรุณาระบุชื่อ server'],
    unique: true,
    trim: true,
    maxlength: [100, 'ชื่อ server ต้องไม่เกิน 100 ตัวอักษร']
  },
  monitor_url: {
    type: String,
    required: [true, 'กรุณาระบุ URL ของ server ที่ monitor'],
    unique: true,
    trim: true,
    validate: {
      validator: v => /^https?:\/\/.+/.test(v),
      message: 'URL ต้องเริ่มต้นด้วย http:// หรือ https://'
    }
  },
  addedAt: { type: Date, default: Date.now },
}, {
  timestamps: true
});


module.exports = mongoose.model('MonitorServer', serverSchema);
