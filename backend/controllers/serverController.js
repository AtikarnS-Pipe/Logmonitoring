const LoginServer = require('../models/LoginServer');
const MonitorServer =require('../models/MonitorServer');
const {steamMonitor, steamLoginMonitor} = require('../services/monitorDBService'); 
 
const getPlaywrightToLogin = async (req, res) => {
  try {
    const servers = await LoginServer.find().sort({ createdAt: -1 });

    res.json({
      success: true,
      count: servers.length,
      data: servers.map(s => ({
        id: s._id,
        name: s.server_login_name,
        login_test_url: s.login_test_url,
        local_login: s.local_login,
        assertAfterLogin: s.assertAfterLogin,
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching servers',
      error: error.message
    });
  }
};

const getPlaywrightServers = async (req, res) => {
  let intervalId, serverList;
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Origin': '*'
  });

  try {
      serverList = await steamLoginMonitor();
      res.write(`event: LoginList\ndata: ${JSON.stringify(serverList)}\n\n`);
      intervalId = setInterval(async () => {
          serverList = await steamLoginMonitor();
          res.write(`event: LoginList\ndata: ${JSON.stringify(serverList)}\n\n`);
      }, 5000);
      
      // จัดการเมื่อ connection ปิด
      req.on('close', () => {
          clearInterval(intervalId);
          console.log(`SSE connection closed by Steaming Login List`);
      });

      req.on('error', (err) => {
          clearInterval(intervalId);
          console.error('SSE request error:', err);
      });

      res.on('finish', () => {
          clearInterval(intervalId);
      });

  } catch (error) {
      console.error("Error steaming server lists:", error)
      if (!res.writableEnded) {
          res.write(`event: LoginList\ndata: ${JSON.stringify({
              error: `LoginListSchedule is error.`
          })}\n\n`); 
      }
      return;
  }
};

async function getMonitorServers(req, res) {
  let intervalId, serverList;
  res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Origin': '*'
  });

  try {
      serverList = await steamMonitor();
      res.write(`event: ServerList\ndata: ${JSON.stringify(serverList)}\n\n`);
      intervalId = setInterval(async () => {
          serverList = await steamMonitor();
          res.write(`event: ServerList\ndata: ${JSON.stringify(serverList)}\n\n`);
      }, 5000);
      
      // จัดการเมื่อ connection ปิด
      req.on('close', () => {
          clearInterval(intervalId);
          console.log(`SSE connection closed by Steaming Server List`);
      });

      req.on('error', (err) => {
          clearInterval(intervalId);
          console.error('SSE request error:', err);
      });

      res.on('finish', () => {
          clearInterval(intervalId);
      });

  } catch (error) {
      console.error("Error steaming server lists:", error)
      if (!res.writableEnded) {
          res.write(`event: ServerList\ndata: ${JSON.stringify({
              error: `ServerListSchedule is error.`
          })}\n\n`); 
      }
      return;
  }
}


const getServer = async (req, res) => {
  try {
    const servers = await MonitorServer.find().sort({ addedAt: -1 });
    
    res.json({
      success: true,
      count: servers.length,
      data: servers.map(s => ({
        _id: s._id,
        id: s._id, // เพิ่ม id เพื่อ backward compatibility
        server_name: s.server_name,
        monitor_url: s.monitor_url,
        addedAt: s.addedAt
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching servers',
      error: error.message
    });
  }
};


const createMonitorServer = async (req, res) => {
  try {
    const { server_name, monitor_url } = req.body;
    console.log("called create monitor server", server_name, monitor_url);
    if (!server_name || !monitor_url) {
      return res.status(400).json({
        success: false,
        message: 'Data is required'
      });
    }

    const existing = await MonitorServer.findOne({ monitor_url });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Server already exists'
      });
    }

    const newServer = new MonitorServer({
      server_name,        
      monitor_url,
      addedAt: new Date()
    });

    const saved = await newServer.save();

    res.status(201).json({
      success: true,
      data:{
        server_id: saved._id,
        newServer
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating monitor server',
      error: error.message
    });
  }
};


const createLoginServer = async (req, res) => {
  try {
    const { server_login_name, login_test_url, local_login, assertAfterLogin } = req.body;

    if (!server_login_name || !login_test_url || !local_login || !assertAfterLogin) {
      return res.status(400).json({
        success: false,
        message: 'Data is required'
      });
    }

    const existing = await LoginServer.findOne({ login_test_url });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Server already exists'
      });
    }

    const newServer = new LoginServer({
      server_login_name,        
      login_test_url,
      local_login,
      assertAfterLogin,
    });
    const saved = await newServer.save();

    res.status(201).json({
      success: true,
      data:{
        server_id: saved._id,
        newServer
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating server',
      error: error.message
    });
  }
};

/**
 * PUT /api/servers/:id
 * อัพเดท server
 */
// const updateServer = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { serverName, ipAddress, port, description, status } = req.body;
    
//     const server = await Server.findById(id);
//     if (!server) {
//       return res.status(404).json({
//         success: false,
//         message: 'Server not found'
//       });
//     }
    
//     // ตรวจสอบว่า IP และ Port ซ้ำกับ server อื่นหรือไม่ (ยกเว้นตัวเอง)
//     if (ipAddress && port !== undefined) {
//       const existingServer = await Server.findOne({ 
//         ipAddress, 
//         port,
//         _id: { $ne: id } // ยกเว้นตัวเอง
//       });
      
//       if (existingServer) {
//         return res.status(409).json({
//           success: false,
//           message: 'Another server with this IP and port already exists'
//         });
//       }
//     }
    
//     // อัพเดทข้อมูล
//     const updateData = {};
//     if (serverName !== undefined) updateData.serverName = serverName;
//     if (ipAddress !== undefined) updateData.ipAddress = ipAddress;
//     if (port !== undefined) updateData.port = port;
//     if (description !== undefined) updateData.description = description;
//     if (status !== undefined) updateData.status = status;
    
//     const updatedServer = await Server.findByIdAndUpdate(
//       id,
//       updateData,
//       { new: true, runValidators: true }
//     );
    
//     res.json({
//       success: true,
//       message: 'Server updated successfully',
//       data: updatedServer
//     });
//   } catch (error) {
//     console.error('Error updating server:', error);
//     res.status(500).json({
//       success: false,
//       message: 'Error updating server',
//       error: error.message
//     });
//   }
// };


const deleteLoginURL = async (req, res) => {
  try {
    const { id } = req.params;
    const server = await LoginServer.findById(id);

    if (!server) {
      return res.status(404).json({
        success: false,
        message: 'Server not found'
      });
    }

    await server.deleteOne();

    res.json({
      success: true,
      message: 'Server deleted',
      data: { id: server._id }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting server',
      error: error.message
    });
  }
};

const deleteMonitorServer = async (req, res) => {
  try {
    const { id } = req.params;
    const server = await MonitorServer.findById(id);

    if (!server) {
      return res.status(404).json({
        success: false,
        message: 'Server not found'
      });
    }

    await server.deleteOne();

    res.json({
      success: true,
      message: 'Server deleted',
      data: { id: server._id }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting server',
      error: error.message
    });
  }
};

const updateMonitorServer = async (req, res) => {
  const { update_data } = req.body; // id , server_name, monitor_url

  if (!update_data || Object.keys(update_data).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No data provided for update'
    });
  }
  try {
    const updatedServer = await MonitorServer.findOneAndUpdate(
      { _id: update_data.id }, // หา document ตาม id
      { 
        $set: { 
          monitor_name: update_data.monitor_name,
          monitor_url: update_data.monitor_url
        }
      },
      { new: true, runValidators: true } // คืนค่าที่อัปเดตแล้ว
    );

    if (!updatedServer) {
      return res.status(404).json({
        success: false,
        message: 'Server not found'
      });
    }

    return res.json({
      success: true,
      message: 'Server updated successfully',
      data: updatedServer
    });
  } catch (error) {
    console.error('Error finding server:', error);
    return res.status(500).json({
      success: false,
      message: 'Error finding server',
      error: error.message
    });
  }
}

const updateLoginServer = async (req, res) => {
  const { update_data } = req.body; // id , server_name, monitor_url

  if (!update_data || Object.keys(update_data).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No data provided for update'
    });
  }
  try {
    const updatedServer = await LoginServer.findOneAndUpdate(
      { _id: update_data.id }, // หา document ตาม id
      { 
        $set: { 
          server_login_name: update_data.server_login_name,
          login_test_url: update_data.login_test_url,
          local_login: update_data.local_login,
          assertAfterLogin: update_data.assertAfterLogin
        }
      },
      { new: true, runValidators: true } // คืนค่าที่อัปเดตแล้ว
    );

    if (!updatedServer) {
      return res.status(404).json({
        success: false,
        message: 'Login url data not found'
      });
    }

    return res.json({
      success: true,
      message: 'Login url data updated successfully',
      data: updatedServer
    });
  } catch (error) {
    console.error('Error finding login data:', error);
    return res.status(500).json({
      success: false,
      message: 'Error finding login data',
      error: error.message
    });
  }
}

module.exports = {
  getPlaywrightToLogin,
  getPlaywrightServers,
  getMonitorServers,
  getServer,
  createLoginServer,
  createMonitorServer,
  updateMonitorServer,
  updateLoginServer,
  deleteMonitorServer,
  deleteLoginURL
};