// services/otp.service.js
const User = require('../models/User');
const axios = require('axios');
require('dotenv').config({ path: './config/.env' });
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

async function generateOtp(username) {
  const user = await User.findOne({ username: username });

  if (!user) {
    return { user: null, otpCode: null };
  }

  // สร้างรหัส OTP 6 หลัก
  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

  user.otp = {
    code: otpCode,
    expireAt: Date.now() + 10 * 60 * 1000, // 10 นาที
    used: false
  };

  await user.save();
  // ✅ เพิ่ม: ส่ง OTP ไปยัง Discord
  try {
    await sendOtpToDiscord(username, otpCode);
    console.log(`✅ OTP ${otpCode} for ${username} generated and sent to Discord`);
  } catch (error) {
    console.error(`❌ Error sending OTP to Discord for user ${username}:`, error.message);
  }
  return { user, otpCode };
}


async function sendOtpToDiscord(username, otpCode) {
  if (!DISCORD_WEBHOOK_URL) {
    console.log('⚠️ Discord webhook URL not configured');
    return;
  }

  try {
    await axios.post(DISCORD_WEBHOOK_URL, {
      embeds: [
        {
          title: '🔐 OTP Generated',
          description: `OTP for **${username}**: \`${otpCode}\`\n expires in 10 minutes.`,
          color: 3066993, // green
          timestamp: new Date().toISOString(),
          footer: {
            text: 'Monitoring Server project'
          }
        }
      ]
    });

    console.log(` OTP ${otpCode} for ${username} sent to Discord`);
  } catch (error) {
    console.error('❌ Failed to send OTP to Discord:', error.message);
  }
}

async function verifyOtp(username, input_otp) {
  if (!username || !input_otp || input_otp.length !== 6) {
    throw new Error('Invalid input. Please provide username and 6-digit OTP');
  }

  console.log(`🔍 Verifying OTP for username: "${username}", OTP: "${input_otp}"`);

  // ✅ แก้ไข query - หา user ก่อน แล้วค่อยเช็ค OTP
  const user = await User.findOne({ username: username });

  if (!user) {
    console.log(`❌ User not found: ${username}`);
    throw new Error('Invalid username');
  }

  console.log(`👤 Found user: ${user.username}`);
  console.log(`🔐 User OTP data:`, {
    hasOtp: !!user.otp,
    otpCode: user.otp?.code,
    inputOtp: input_otp,
    otpExpiry: user.otp?.expireAt ? new Date(user.otp.expireAt) : 'No expiry',
    otpUsed: user.otp?.used
  });

  // ตรวจสอบว่ามี OTP หรือไม่
  if (!user.otp || !user.otp.code) {
    console.log(`❌ No OTP found for user: ${username}`);
    throw new Error('No OTP found. Please request a new OTP');
  }

  // ตรวจสอบ OTP code
  if (user.otp.code !== input_otp) {
    console.log(`❌ OTP mismatch: expected "${user.otp.code}", got "${input_otp}"`);
    throw new Error('Invalid OTP');
  }

  const now = Date.now();
  
  // ตรวจสอบว่า OTP ถูกใช้แล้วหรือไม่
  if (user.otp.used) {
    console.log(`❌ OTP already used for user: ${username}`);
    throw new Error('OTP already used');
  }

  // ตรวจสอบว่า OTP หมดอายุหรือไม่
  if (user.otp.expireAt < now) {
    console.log(`❌ OTP expired for user: ${username}. Expired at: ${new Date(user.otp.expireAt)}, Current time: ${new Date(now)}`);
    throw new Error('OTP expired');
  }

  console.log(`✅ OTP verified successfully for user: ${username}`);

  // Mark as used
  user.otp.used = true;
  await user.save();

  return { user };
}

module.exports = { generateOtp, sendOtpToDiscord, verifyOtp };