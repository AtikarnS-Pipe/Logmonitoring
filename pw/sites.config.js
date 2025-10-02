// module.exports.sites = [
//   {
//     name: 'BangNa Server SmartConf App - local form + Microsoft SSO',
//     entryUrl: 'https://smartconf.tcc-technology.com/admin',
//     ms: { enabled: true },
//     local: {
//       user: 'input[name="email"]', username: process.env.SENSETIME_CONF_EMAIL,
//       pass: 'input[name="password"]', password: process.env.SENSETIME_CONF_PASSWORD,
//       submit: 'button:has-text("Sign in"), button[type="submit"]',
//       // จะใส่อะไรลง user/pass เดี๋ยว poc จะเอาจาก .env
//     },
//     assertAfterLogin: {
//       url: 'https://smartconf.tcc-technology.com/admin/admin/api',
//       text: /Dashboard/i
//     }
//   },
//   // {
//   //   name: 'BangNa Server SmartConf App - local form + Microsoft SSO',
//   //   entryUrl: 'http://10.5.13.70/admin',
//   //   trigger: { // เริ่ม flow ยังไงเมื่อเข้า /login
//   //     // ถ้ามีปุ่ม Sign in with Microsoft กดปุ่มนี้:
//   //     click: 'text=/sign in with microsoft/i'
//   //   },
//   //   local: {
//   //     user: 'input[name="email"]', username: process.env.SENSETIME_CONF_EMAIL,
//   //     pass: 'input[name="password"]', password: process.env.SENSETIME_CONF_PASSWORD,
//   //     submit: 'button:has-text("Sign in"), button[type="submit"]',
//   //     // จะใส่อะไรลง user/pass เดี๋ยว poc จะเอาจาก .env
//   //   },
//   //   ms: { enabled: true },
//   //   assertAfterLogin: {
//   //     url: 'http://10.5.13.70/admin/admin/api',
//   //     text: /Schedule/i
//   //   }
//   // },
//   // {
//   //   name: 'SenseTime Server SmartConf App - local form + Microsoft SSO',
//   //   entryUrl: 'https://smartconf.tcctech.work/',
//   //   trigger: { // เริ่ม flow ยังไงเมื่อเข้า /login
//   //     // ถ้ามีปุ่ม Sign in with Microsoft กดปุ่มนี้:
//   //     click: 'text=/sign in with microsoft/i'
//   //   },
//   //   local: {
//   //     user: 'input[name="email"]', username: process.env.SENSETIME_CONF_EMAIL,
//   //     pass: 'input[name="password"]', password: process.env.SENSETIME_CONF_PASSWORD,
//   //     submit: 'button:has-text("Sign in"), button[type="submit"]',
//   //     // จะใส่อะไรลง user/pass เดี๋ยว poc จะเอาจาก .env
//   //   },
//   //   ms: { enabled: true },
//   //   assertAfterLogin: {
//   //     url: 'https://smartconf.tcctech.work/admin/api',
//   //     text: /Schedule/i
//   //   }
//   // },
//   {
//     name: 'App P7\'Khung - pure local login (ไม่มี MS)',
//     entryUrl: 'https://eurekavision.awc-ast.org/login',
//     local: {
//       user: 'input[id="email"]', username: process.env.EUREKA_EMAIL,
//       pass: 'input[id="password"]', password: process.env.EUREKA_PASSWORD,
//       submit: 'button:has-text("Sign in"), button[type="submit"]',
//       // จะใส่อะไรลง user/pass เดี๋ยว poc จะเอาจาก .env
//     },
//     ms: { enabled: false },
//     assertAfterLogin: {
//       url: 'https://eurekavision.awc-ast.org/system-management/user-management',
//       text: /User Management/i
//     }
//   },
//   //   {
//   //     name: 'App C - local form ก่อน แล้วค่อยเด้งไป Microsoft',
//   //     entryUrl: 'https://appC.example.com/login',
//   //     trigger: null,
//   //     local: {
//   //       user: 'input[name="email"]',
//   //       pass: 'input[name="password"]',
//   //       submit: 'button:has-text("Continue"), button:has-text("Next")'
//   //     },
//   //     ms: { enabled: true }, // หลังกดจะถูก redirect ไป MS
//   //     assertAfterLogin: {
//   //       url: 'https://appC.example.com/home',
//   //       text: /welcome|ยินดีต้อนรับ/i
//   //     }
//   //   }
// ];