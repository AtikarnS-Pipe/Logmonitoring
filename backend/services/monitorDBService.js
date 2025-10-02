const MonitorServer = require('../models/MonitorServer'); 
const LogMonitor = require('../models/LogMonitor');
const LoginServer = require('../models/LoginServer');

async function steamMonitor() {
    try {
        const servers = await MonitorServer.find().sort({ createdAt: -1 });
        return {
            success: true,
            count: servers.length,
            data: servers
        };
    } catch (error) {
        console.error("Error fetching monitor servers:", error);
        return {    
            success: false,
            message: 'Error fetching monitored servers',
            error: error.message
        };
    }
}

async function steamLoginMonitor() {
     try {
      const servers = await LoginServer.aggregate([
        // 1) join logmonitors เข้ามา
        {
          $lookup: {
            from: "logmonitors",      // collection name ของ LogMonitor
            localField: "_id",        // _id ของ LoginServer
            foreignField: "serverId", // serverId ของ LogMonitor
            as: "logs"                // สร้าง field ใหม่ชื่อ logs เป็น array
          }
        },
        // 2) sort array logs โดย createdAt ล่าสุดมาก่อน
        {
          $addFields: {
            logs: { $sortArray: { input: "$logs", sortBy: { createdAt: -1 } } }
          }
        },
        // 3) ดึง log ตัวแรก (ล่าสุด) ออกมาเป็น field lastLog
        {
          $addFields: {
            lastLog: { $arrayElemAt: ["$logs", 0] }
          }
        },
        // 4) เลือก field ที่จะส่งออก
        {
          $project: {
            server_login_name: 1,
            login_test_url: 1,
            local_login: 1,
            assertAfterLogin: 1,
            "lastLog.status": 1,
            "lastLog.updatedAt": 1
          }
        },
        // 5) sort documents ของ LoginServer ตาม createdAt
        {
          $sort: { createdAt: -1 }
        }
      ]);

      return {
        data: servers.map(s => ({
          success: true,
          count: servers.length,
          id: s._id,
          name: s.server_login_name,
          login_test_url: s.login_test_url,
          local_login: s.local_login,
          assertAfterLogin: s.assertAfterLogin,
          lastStatus: s.lastLog ? s.lastLog.status : "N/A",
          lastUpdatedAt: s.lastLog ? s.lastLog.updatedAt : null
        }))
      };
  } catch (error) {
    console.error("Error fetching servers:", error);
    return {
      success: false,
      message: "Error fetching servers",
      error: error.message
    };
  }
}

async function fetchLogs(projectId){
    try{
        const log = await LogMonitor.find({ serverId: projectId }).sort({ createdAt: -1 });
        return {
            success: true,
            count: log.length,
            data: log
        };
    } catch(error){
        console.error("Error fetching logs:", error);
        return {
            success: false,
            message: 'Error fetching logs',
            error: error.message
        };
    }
}
module.exports = { steamMonitor, steamLoginMonitor, fetchLogs };