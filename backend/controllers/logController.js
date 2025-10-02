const LogMonitor = require('../models/LogMonitor');
// const LoginServer = require('../models/LoginServer');
const { fetchLogs } = require('../services/monitorDBService'); 


const postLogs = async (req, res) => {  
  const data = req.body;

  try {
    const newLog = new LogMonitor(data);
    await newLog.save();

    res.status(201).json({
      success: true,
      data: newLog
    });
  } catch (error) {
    console.error('Post logs error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการบันทึก logs',
      error: error.message
    });
  }
}

/**
 * ดึงรายการ log monitor
 */
// const getLogs = async (req, res) => {
//   const { 
//     page = 1, 
//     limit = 20, 
//     serverId, 
//     status, 
//     dateFrom, 
//     dateTo,
//     search 
//   } = req.query;

//   try {
//     // ตั้งค่า SSE header
//     res.setHeader('Content-Type', 'text/event-stream');
//     res.setHeader('Cache-Control', 'no-cache');
//     res.setHeader('Connection', 'keep-alive');
//     res.flushHeaders(); // บังคับส่ง header ทันที

//     // สร้าง filter
//     const filter = {};
//     if (serverId) filter.serverId = serverId;
//     if (status) filter.status = status;
//     if (dateFrom || dateTo) {
//       filter.createdAt = {};
//       if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
//       if (dateTo) filter.createdAt.$lte = new Date(dateTo);
//     }
//     if (search) {
//       filter.$or = [
//         { serverName: { $regex: search, $options: 'i' } },
//         { serverUrl: { $regex: search, $options: 'i' } },
//         { 'error_message': { $regex: search, $options: 'i' } },
//         { 'failedStep': { $regex: search, $options: 'i' } }
//       ];
//     }

//     const skip = (parseInt(page) - 1) * parseInt(limit);

//     // ฟังก์ชันดึง log
//     const fetchLogs = async () => {
//       const logs = await LogMonitor.find(filter)
//         .populate('serverId', 'server_login_name login_test_url')
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(parseInt(limit));

//       const total = await LogMonitor.countDocuments(filter);

//       return {
//         logs,
//         pagination: {
//           page: parseInt(page),
//           limit: parseInt(limit),
//           total,
//           pages: Math.ceil(total / parseInt(limit))
//         }
//       };
//     };

//     // ส่งข้อมูลครั้งแรก
//     const initialData = await fetchLogs();
//     res.write(`event: logs\ndata: ${JSON.stringify(initialData)}\n\n`);

//     // interval ส่งทุก ๆ 5 วินาที
//     const intervalId = setInterval(async () => {
//       const data = await fetchLogs();
//       res.write(`event: logs\ndata: ${JSON.stringify(data)}\n\n`);
//     }, 5000);

//     req.on('close', () => {
//       clearInterval(intervalId);
//     });

//     req.on('error', (err) => {
//       clearInterval(intervalId);
//     });

//     res.on('finish', () => {
//       clearInterval(intervalId);
//     }); 
//   } catch (error) {
//     console.error("Error streaming logs:", error);
//     if (!res.writableEnded) {
//       res.write(`event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`);
//       res.end();
//     }
//   }
// };
const getLogs = async (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) { throw new Error("Missing projectId in query"); }
    // ตั้งค่า SSE header
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // บังคับส่ง header ทันที

    // ส่งข้อมูลครั้งแรก
    const initialData = await fetchLogs(projectId);
    res.write(`event: logs\ndata: ${JSON.stringify(initialData)}\n\n`);

    // interval ส่งทุก ๆ 5 วินาที
    const intervalId = setInterval(async () => {
      const data = await fetchLogs(projectId);
      res.write(`event: logs\ndata: ${JSON.stringify(data)}\n\n`);
    }, 5000);

    req.on('close', () => {
      clearInterval(intervalId);
    });

    req.on('error', (err) => {
      clearInterval(intervalId);
    });

    res.on('finish', () => {
      clearInterval(intervalId);
    }); 
  } catch (error) {
    console.error("Error streaming logs:", error);
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`);
      res.end();
    }
  }
};

/**
 * ดึงข้อมูล log ตาม ID
 */
const getLog = async (req, res) => {
  try {
    const log = await LogMonitor.findById(req.params.id)
      .populate('serverId', 'name url description');
    
    if (!log) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบ log ที่ระบุ'
      });
    }

    res.json({
      success: true,
      data: { log }
    });

  } catch (error) {
    console.error('Get log error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูล log',
      error: error.message
    });
  }
};

/**
 * ดึงสถิติ monitoring
 */
const getStatistics = async (req, res) => {
  try {
    const { days = 7, serverId } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));
    
    // สร้าง match condition
    const matchCondition = {
      createdAt: { $gte: startDate }
    };
    
    if (serverId) {
      matchCondition.serverId = new mongoose.Types.ObjectId(serverId);
    }

    // รวมสถิติ
    const statistics = await LogMonitor.aggregate([
      { $match: matchCondition },
      {
        $group: {
          _id: null,
          totalRuns: { $sum: 1 },
          successCount: {
            $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
          },
          failedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
          },
          errorCount: {
            $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] }
          },
          timeoutCount: {
            $sum: { $cond: [{ $eq: ['$status', 'timeout'] }, 1, 0] }
          },
          avgDuration: { $avg: '$duration' },
          maxDuration: { $max: '$duration' },
          minDuration: { $min: '$duration' }
        }
      }
    ]);

    // สถิติรายวัน
    const dailyStats = await LogMonitor.aggregate([
      { $match: matchCondition },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          date: { $first: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } } },
          totalRuns: { $sum: 1 },
          successCount: {
            $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
          },
          failedCount: {
            $sum: { $cond: [{ $ne: ['$status', 'success'] }, 1, 0] }
          },
          avgDuration: { $avg: '$duration' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    // สถิติรายเซิร์ฟเวอร์
    const serverStats = await LogMonitor.aggregate([
      { $match: matchCondition },
      {
        $group: {
          _id: '$serverId',
          serverName: { $first: '$serverName' },
          totalRuns: { $sum: 1 },
          successCount: {
            $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
          },
          failedCount: {
            $sum: { $cond: [{ $ne: ['$status', 'success'] }, 1, 0] }
          },
          avgDuration: { $avg: '$duration' },
          lastRun: { $max: '$createdAt' }
        }
      },
      {
        $addFields: {
          successRate: {
            $multiply: [
              { $divide: ['$successCount', '$totalRuns'] },
              100
            ]
          }
        }
      },
      { $sort: { successRate: -1 } }
    ]);

    const result = statistics[0] || {
      totalRuns: 0,
      successCount: 0,
      failedCount: 0,
      errorCount: 0,
      timeoutCount: 0,
      avgDuration: 0,
      maxDuration: 0,
      minDuration: 0
    };

    // คำนวณ success rate
    result.successRate = result.totalRuns > 0 
      ? (result.successCount / result.totalRuns) * 100 
      : 0;

    res.json({
      success: true,
      data: {
        overview: result,
        dailyStats,
        serverStats
      }
    });

  } catch (error) {
    console.error('Get statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงสถิติ',
      error: error.message
    });
  }
};

/**
 * ลบ log (สำหรับ admin)
 */
const deleteLog = async (req, res) => {
  try {
    const { id } = req.params;
    
    const log = await LogMonitor.findByIdAndDelete(id);
    
    if (!log) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบ log ที่ระบุ'
      });
    }
    
    res.json({
      success: true,
      message: 'ลบ log สำเร็จ'
    });

  } catch (error) {
    console.error('Delete log error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการลบ log',
      error: error.message
    });
  }
};

/**
 * ลบ logs เก่า
 */
const cleanupOldLogs = async (req, res) => {
  try {
    const { days = 30 } = req.body;
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
    
    const result = await LogMonitor.deleteMany({
      createdAt: { $lt: cutoffDate }
    });
    
    res.json({
      success: true,
      message: `ลบ logs เก่าสำเร็จ จำนวน ${result.deletedCount} รายการ`,
      data: {
        deletedCount: result.deletedCount,
        cutoffDate
      }
    });

  } catch (error) {
    console.error('Cleanup logs error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการลบ logs เก่า',
      error: error.message
    });
  }
};

module.exports = {
  getLogs,
  postLogs, 
  getLog,
  getStatistics,
  deleteLog,
  cleanupOldLogs
};
