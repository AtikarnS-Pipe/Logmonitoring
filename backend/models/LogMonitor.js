const mongoose = require('mongoose');

/**
 * LogMonitor Schema สำหรับเก็บผลการ Monitor จาก Playwright
 * เก็บ log การ login success/fail 
 */
const logMonitorSchema = new mongoose.Schema({
  serverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LoginServer',
    required: [true, 'กรุณาระบุ server ID']
  },
  status: {
    type: String,
    enum: ['success', 'failed'],
    required: true
  },
  // ข้อมูล error (ถ้ามี)
  error_message: {
    type: String
  },
  failedStep: {
    type: String,
    default: "N/A"
  },
  duration: {
    type: Number,
    default: 0
  }

}, {
  timestamps: true
});



// // Virtual สำหรับดูความสำเร็จ success rate 
// logMonitorSchema.virtual('successRate').get(function() {
//   return this.status === 'success' ? 100 : 0;
// });

// Static method สำหรับหา success rate ของ server ex. const stat = await LogMonitor.getSuccessRate("66c5f1aaf312ab22a9c20a33", 7);
logMonitorSchema.statics.getSuccessRate = async function(serverId, days = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const result = await this.aggregate([
    {
      $match: {
        serverId: new mongoose.Types.ObjectId(serverId),
        createdAt: { $gte: startDate } //createdAt ≥ startDate
      }
    },
    {
      $group: { 
        _id: null, // ไม่แบ่งกลุ่ม ใช้กลุ่มเดียว
        total: { $sum: 1 }, // นับจำนวน document ทั้งหมด
        success: {
          $sum: {
            $cond: [{ $eq: ['$status', 'success'] }, 1, 0] //if-else expression status=success get 1
          }
        }
      }
    },
    {
      $project: {
        successRate: {
          $cond: [
            { $eq: ['$total', 0] }, // if total = 0 get 0% and if not then success/total x 100
            0,
            { $multiply: [{ $divide: ['$success', '$total'] }, 100] }
          ]
        },
        total: 1,
        success: 1
      }
    }
  ]);

  return result[0] || { successRate: 0, total: 0, success: 0 }; 
};
// // Instance method สำหรับสร้าง summary
// logMonitorSchema.methods.getSummary = function() {
//   return {
//     id: this._id,
//     serverName: this.serverName,
//     status: this.status,
//     duration: this.duration,
//     timestamp: this.createdAt,
//     hasScreenshot: !!(this.screenshot?.success || this.screenshot?.error),
//     errorMessage: this.error?.message
//   };
// };

module.exports = mongoose.model('LogMonitor', logMonitorSchema);
