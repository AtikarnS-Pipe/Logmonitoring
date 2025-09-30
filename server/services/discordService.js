const https = require('https'); // lightweight than axios
require('dotenv').config({ path: './config/.env' });

async function sendDiscordAlert( serverName, stats) {
  return new Promise((resolve, reject) => {
    const { cpu, memory, storage } = stats;

    const cpuText = cpu.usage >= 90 ? `🚨 **CPU: ${cpu.usage}%**` : `CPU: ${cpu.usage}%`;
    const ramText = memory.percentage >= 90 ? `🚨 **RAM: ${memory.percentage}%**` : `RAM: ${memory.percentage}%`;
    const diskText = storage.percentage >= 90 ? `🚨 **Disk: ${storage.percentage}%**` : `Disk: ${storage.percentage}%`;

    const message = `
⚠️ **CRITICAL ALERT: Resource Usage High!**
> Server: **${serverName}**
> ${cpuText}
> ${ramText}
> ${diskText}

📊 Please take action immediately!
`;

    const data = JSON.stringify({ content: message });

    const url = new URL(process.env.DISCORD_WEBHOOK_URL);
    const options = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = https.request(options, (res) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        resolve(true);
      } else {
        reject(new Error(`Discord webhook failed with status ${res.statusCode}`));
      }
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

module.exports = { sendDiscordAlert };