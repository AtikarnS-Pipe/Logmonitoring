const cron = require('node-cron');
require('dotenv').config();
const { chromium } = require('playwright');
// const { sites } = require('./sites.config.js');
const { passCloudflareIfAny } = require('./helpers/cloudflare.js');
const { handleMicrosoftSignin } = require('./helpers/msSignin.js');
const axios = require('axios');
const configLoader = require('./helpers/configLoader.js');
const FormData = require('form-data');

const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;
const HEADLESS = (process.env.HEADLESS ?? 'true') !== 'false';
let startTime = new Date(); 

async function runMonitoring() {
  startTime = new Date(); // รีเซ็ต startTime ทุกครั้ง
  let textPattern = 'N/A';

  // Start auto-refresh in background
  configLoader.refreshSites();

  // ใช้ configLoader.getSites() แทน sites จาก config file
  const sitesFromAPI = configLoader.getSites();
  
  for (const siteData of sitesFromAPI) {
    // แปลงข้อมูลจาก API format ให้เป็น format ที่ app.js ใช้งาน
    const site = transformSiteData(siteData);
    
    const siteStartTime = new Date();
    console.log(`\n🔍 === Starting: ${site.name} ===`);
    console.log(`📊 Site ID: ${site.id || 'N/A'}`);
    console.log(`⏰ Site Test Started: ${siteStartTime.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);
    
    let currentStep = 'INITIALIZING';
    let stepDetails = '';
    let logData = {
      serverId: site.id,
      status: 'failed', // default to failed, will change to success if everything works
      error_message: '',
      failedStep: '',
      duration: 0
    };
    
    const browser = await chromium.launch({ headless: HEADLESS });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118 Safari/537.36',
      timezoneId: 'Asia/Bangkok',
    });

    const page = await context.newPage();

    try {
      // ✅ Step 1: Navigation
      currentStep = 'NAVIGATION';
      console.log(`📍 Step 1: Navigating to ${site.login_test_url}`);
      await page.goto(site.login_test_url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      const beforeLoginUrl = page.url();

      // เพิ่มการตรวจสอบว่า navigation สำเร็จหรือไม่
      if (!beforeLoginUrl || beforeLoginUrl === 'about:blank') {
        throw new Error('Navigation failed: Invalid URL or page not loaded');
      }

      // Cloudflare Check
      currentStep = 'CLOUDFLARE_CHECK';
      await passCloudflareIfAny(page);
      console.log(`✅ Step 2: Navigation completed: ${site.login_test_url}`);
      stepDetails += `✅ Navigation: OK\n`;

      // ✅ Step 2: Local login (if applicable)
      if (site.local?.user && site.local?.username) {
        currentStep = 'LOCAL_LOGIN';
        console.log(`🔐 Step 2: Performing local login`);
        
        console.log(`   → Finding username field: ${site.local.user}`);
        await ensureVisible(page, site.local.user, 'NOT FOUND Username/Email');
        await page.fill(site.local.user, site.local.username);
        console.log(`   ✅ Username filled: ${site.local.username}`);

        if (site.local.pass && site.local.password) {
          console.log(`   → Finding password field: ${site.local.pass}`);
          await ensureVisible(page, site.local.pass, 'NOT FOUND Password');
          await page.fill(site.local.pass, site.local.password);
          console.log(`   ✅ Password filled: [HIDDEN]`);
        }

        console.log(`Performing mouse wiggle (for Anti-bot protection)`);
        await wiggleMouse(page);
        await page.waitForTimeout(300);

        if (site.local.submit) {
          try{
            console.log(`   → Clicking submit button by role: LOGIN`);
            const regex = new RegExp(site.local.submit, "i");
            await page.getByRole('button', { name: regex }).click();
            console.log(`   ✅ Submit button clicked`);
          } catch(err){
            console.error(`   ❌ NOT FOUND Submit Button (LOGIN)`);
            throw err;
          } 
        }
        
        console.log(`   ⏳ Waiting for page load after local login`);
        await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
      } else {
        console.log(`ℹ️ Step 2: Local login not configured for ${site.name}`);
        stepDetails += `ℹ️ Local Login: Not configured\n`;
      }

      // ✅ Step 3: Post-login verification
      try {
        // 1. รอ URL เปลี่ยน (ถ้าเปลี่ยนแปลว่า success แน่ ๆ)
        await page.waitForFunction(
          (oldUrl) => window.location.href !== oldUrl,
          beforeLoginUrl,
          { timeout: 5000 }
        );
        console.log('🎉 Login success! URL changed:', page.url());
        stepDetails += `✅ Local Login: OK\n`;
      } catch {
        // 2. ถ้า URL ไม่เปลี่ยน → ลองเช็ค cookie/token
        const cookies = await context.cookies();
        const sessionCookie = cookies.find(c => c.name === 'connect.sid');
        const token = await page.evaluate(() => {
          return localStorage.getItem('token') || sessionStorage.getItem('token');
        });

        if (sessionCookie || token) {
          console.log('🎉 Login success! Auth detected');
          stepDetails += `✅ Local Login: OK\n`;
        } else {
          console.error('❌ Login failed: no URL change, no cookie/token');
          stepDetails += `ℹ️ Local Login: Error\n`;
          currentStep = 'VERIFICATION_LOCAL_LOGIN';
          throw new Error('Login failed: no URL change, no cookie/token');
        }
      }

      await page.waitForTimeout(1000);

      
      // ✅ Step 3.5: Microsoft Sign-in (if applicable)
      if (process.env.MS_LOGIN && site.login_test_url.toLowerCase().includes(process.env.MS_LOGIN.toLowerCase())) {
        currentStep = 'MICROSOFT_SSO';
        console.log(`🔐 Step 3.5: Performing Microsoft SSO login`);
        console.log(`   → Starting Microsoft authentication process`);
        await handleMicrosoftSignin(page, { 
          email: process.env.MS_EMAIL, 
          password: process.env.MS_PASSWORD 
        });
        console.log(`   ✅ Microsoft SSO completed successfully`);
        stepDetails += `✅ Microsoft SSO: OK\n`;
      } else {
        console.log(`ℹ️ Step 3.5: Microsoft SSO not enabled for ${site.name}`);
        stepDetails += `ℹ️ Microsoft SSO: Not OK\n`;
      }

      // ✅ Step 4: Post-login assertion
      currentStep = 'DETECT_WORD_VERIFICATION';
      console.log(`🔍 Step 4: Verifying successful login`);
      // await page.waitForTimeout(1000);
  
      // if (site.assertAfterLogin?.url && !site.ms?.enabled) {
      //   console.log(`   → Navigating to verification URL: ${site.assertAfterLogin.url}`);
      //   await page.goto(site.assertAfterLogin.url, { waitUntil: 'networkidle', timeout: 10000 }).catch(() => {});
      // }
      
      if (site.assertAfterLogin?.text) {
        const textRegex = typeof site.assertAfterLogin.text === 'string' 
          ? new RegExp(site.assertAfterLogin.text, 'i') 
          : site.assertAfterLogin.text;
        textPattern = textRegex.source || textRegex;
        try{
          console.log(`   → Looking for verification text pattern: "${textPattern}"`);
          await page.waitForSelector(`text=${textPattern}`, { timeout: 15000 });
          console.log(`   ✅ Verification text found: "${textPattern}"`);
          stepDetails += `✅ Verification: Found "${textPattern}"\n`;
        } catch {
          throw new Error('assertAfterLogin not found: ' + textPattern);
        }
      } 
        
      // ✅ Success outcome
      currentStep = 'COMPLETED_SUCCESSFULLY';
      const siteEndTime = new Date();
      const siteDuration = ((siteEndTime - siteStartTime) / 1000).toFixed(1);
      
      console.log(`⏱️ ${site.name}: LOGIN SUCCESSFUL in ${siteDuration} seconds`);
      // console.log(`🎯 Final URL: ${page.url()}`);
      
      // ✅ Update log data for success
      logData.status = 'success';
      logData.duration = parseFloat(siteDuration);
      logData.error_message = '';
      logData.failedStep = '';
      
      // ✅ Send success log to backend
      await sendLogToBackend(logData, site.name);
      
      // ส่งข้อความสำเร็จไป Discord (ถ้าต้องการ)
      // await sendDiscordMessage(site.name, successMessage, false);

    } catch (err) {
      // ✅ Enhanced error handling and logging
      const siteEndTime = new Date();
      const siteDuration = ((siteEndTime - siteStartTime) / 1000).toFixed(1);
      stepDetails += `ℹ️  Verification: Not Found "${textPattern}"\n`;
      
      console.error(`❌ ${site.name}: FAILED at step "${currentStep}"`);
      console.error(`💥 Error Details: ${err.message}`);
      console.error(`⏱️ Failed after: ${siteDuration} seconds`);
      console.error(`📄 Page Title: ${await page.title().catch(() => 'N/A')}`);
      
      // ✅ Update log data for failure
      logData.status = 'failed';
      logData.duration = parseFloat(siteDuration);
      logData.error_message = err.message;
      logData.failedStep = currentStep;
      
      // ✅ Send failure log to backend
      await sendLogToBackend(logData, site.name);
      
      // ✅ Enhanced error Discord message
      const errorMessage = `❌ ${site.name} - Login Failed

**Error Details:**
• **Site ID:** \`${site.id || 'N/A'}\`
• **Failed Step:** \`${currentStep}\`
• **Error Message:** \`${err.message}\`
• **Page Title:** \`${await page.title().catch(() => 'N/A')}\`

**Test Progress:**
${stepDetails || 'No steps completed'}

**Additional Info:**
• **Test Duration:** ${siteDuration}s
• **Failed At:** ${siteEndTime.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}
• **Action Required:** Check site configuration or server status`;

      // ถ่ายรูป error แล้วส่ง Discord พร้อมข้อความ error ที่ละเอียด
      console.log(`📸 Taking error screenshot for debugging`);
      const errorScreenshot = await page.screenshot({ type: 'png', fullPage: true });
      await sendDiscordImage(site.name, errorScreenshot, true, errorMessage);
      await sendDiscordMessage(site.name, errorMessage, true);
    } finally {
      await browser.close();
      console.log(`🔚 Browser closed for ${site.name}`);
    }
  }
  
  console.log(`\n🏁 === MONITORING COMPLETED ===`);
}

// ✅ ฟังก์ชันส่ง log ไปยัง Backend API
async function sendLogToBackend(logData, siteName) {
  try {
    console.log(`Sending log to backend for ${siteName}...`);
    console.log(`   → Status: ${logData.status}\t `);
    console.log(`   → Duration: ${logData.duration}s`);
    // console.log(`   → Server ID: ${logData.serverId}`);
    
    const response = await configLoader.postLogs(logData);
    
    if (response.data.success) {
      console.log(`✅ Log sent successfully for ${siteName}`);
      // console.log(`   → Log ID: ${response.data.data._id || 'N/A'}`);
    } else {
      console.log(`⚠️ Log response not successful: ${response.data.message}`);
    }
  } catch (error) {
    console.error(`❌ Failed to send log to backend for ${siteName}:`);
    console.error(`   → Error: ${error.message}`);
    console.error(`   → Log Data:`, JSON.stringify(logData, null, 2));
    
    // Don't throw error - just log it so monitoring continues
    // We don't want logging failure to stop the monitoring process
  }
}

// ✅ ฟังก์ชันแปลงข้อมูลจาก API format ให้เป็น format ที่ app.js ใช้งาน
function transformSiteData(apiData) {
  return {
    id: apiData.id?.toString(),
    name: apiData.name || 'Unnamed Server',
    login_test_url: apiData.login_test_url || "Unknown Server",
    
    // Local login configuration
    local: apiData.local_login ? {
      user: apiData.local_login.tag_user,
      username: apiData.local_login.username,
      pass: apiData.local_login.tag_pass,
      password: apiData.local_login.password,
      submit: apiData.local_login.submit
    } : {},
    
    // Post-login assertion
    assertAfterLogin: {
      text: apiData.assertAfterLogin?.text ? 
        new RegExp(apiData.assertAfterLogin.text, 'i') : 
        /Dashboard|Schedule|API|Admin|User Management/i
    }
  };
}

// ---------- helpers ----------
function slug(s) {
  if (!s) return 'unknown-site';
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function ensureVisible(page, selector, msgIfMissing) {
  await page.waitForSelector(selector, { state: 'attached', timeout: 10000 }).catch(() => {});
  const ok = await page.locator(selector).first().isVisible().catch(() => false);
  if (!ok) throw new Error(msgIfMissing || `selector not visible: ${selector}`);
}

async function wiggleMouse(page) {
  await page.evaluate(() => {
    const y = Math.round(window.innerHeight / 2);
    const xs = [50, 500, 950, 1300, 1500, 1700];
    xs.forEach((x, i) => {
      setTimeout(() => {
        window.dispatchEvent(new MouseEvent('mousemove', {
          bubbles: true,
          clientX: x,
          clientY: y + (i % 2 ? 18 : -14)
        }));
      }, i * 35);
    });
  });
}

// ✅ ส่งข้อความอย่างเดียวไป Discord
async function sendDiscordMessage(siteName, message, isError) {
  if (!DISCORD_WEBHOOK_URL) {
    console.log('⚠️ Discord webhook URL not configured');
    return;
  }
  
  try {
    await axios.post(DISCORD_WEBHOOK_URL, {
      embeds: [{
        title: isError ? `${siteName} - Monitoring Failed` : `✅ ${siteName} - Monitoring Success`,
        description: message,
        color: isError ? 15158332 : 3066993, // Red for error, Green for success
        timestamp: new Date().toISOString(),
        footer: {
          text: `Smart Solution • ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`
        }
      }]
    }, {
      headers: { 'Content-Type': 'application/json' }
    });
    console.log(`📤 Discord message sent: ${isError ? 'ERROR' : 'SUCCESS'} notification for ${siteName}`);
  } catch (error) {
    console.error(`❌ Failed to send Discord message: ${error.message}`);
  }
}

// ✅ ส่งรูปไป Discord webhook พร้อมข้อความ error ที่ละเอียด
async function sendDiscordImage(siteName, buffer, isError, errorMessage = '') {
  if (!DISCORD_WEBHOOK_URL) {
    console.log('⚠️ Discord webhook URL not configured');
    return;
  }
  
  const formData = new FormData();
  formData.append('file', buffer, {
    filename: `${slug(siteName)}${isError ? '-error' : ''}-${Date.now()}.png`,
    contentType: 'image/png'
  });

  try {
    await axios.post(DISCORD_WEBHOOK_URL, formData, {
      headers: formData.getHeaders(),
      maxContentLength: Infinity,
      maxBodyLength: Infinity
    });
    console.log(`📤 Discord image sent: ${isError ? 'ERROR' : 'SUCCESS'} screenshot for ${siteName}`);
  } catch (error) {
    console.error(`❌ Failed to send Discord image: ${error.message}`);
  }
}

// ✅ Enhanced cron scheduling with better logging
cron.schedule('*/15 * * * *', () => {
  const cronStartTime = new Date();
  console.log(`\n⏰ === CRON JOB TRIGGERED === ${cronStartTime.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);
  
  runMonitoring()
    .then(() => {
      const cronEndTime = new Date();
      console.log(`✅ Cron job completed successfully at ${cronEndTime.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);
    })
    .catch(err => {
      console.error(`❌ Cron job failed: ${err.message}`);
      console.error(`💥 Error stack: ${err.stack}`);
    });
});

// ✅ Enhanced startup run with better logging
async function initializeApp() {
  console.log(`🚀 Application started at ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);
  console.log(`📅 Cron schedule: Every 15 minutes (*/15 * * * *)`);
  console.log(`🖥️ Headless mode: ${HEADLESS}`);
  
  // Load initial configuration from backend
  console.log('🔄 Loading initial site configuration from backend...');
  try {
    const sites = await configLoader.loadSites();
    console.log(`🌐 Sites loaded from backend: ${sites.length}`);
    
    if (sites.length > 0) {
      console.log(`📝 Site names: ${sites.map(s => s.name || s.server_name).join(', ')}`);
    } else {
      console.log('⚠️  No sites found in backend, will use fallback configuration');
    }
  } catch (error) {
    console.error(`❌ Failed to load initial configuration: ${error.message}`);
    console.log('⚠️ Will attempt to load configuration during first monitoring run');
  }

  console.log('\n🔥 Running initial monitoring check...');
  runMonitoring()
    .then(() => {
      console.log('*****Initial monitoring completed successfully*****');
      console.log('⏰ Next scheduled run: Every 15 minutes');
    })
    .catch(err => {
      console.error(`*****Initial monitoring failed*****\n ${err.message}`);
      console.error(`💥 Error stack: ${err.stack}`);
    });
}

// เริ่มต้นแอปพลิเคชัน
initializeApp();