// helpers/cloudflare.cjs
const DEFAULTS = {
  timeoutMs: 20000,
  pollMs: 800,
  screenshotOnFailPath: null, // เช่น 'storage/cf-fail.png'
  logger: console,            // หรือใส่ logger ของคุณเอง
};

async function passCloudflareIfAny(page, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  const start = Date.now();

  async function isUnderChallenge() {
    const url = page.url();
    // สัญญาณจาก URL
    const hintInUrl = /\/cdn-cgi\//i.test(url);
    // สัญญาณจาก body/text
    const bodyText = await page.textContent('body').catch(() => '');
    const hintInBody =
      /Just a moment|Checking your browser|Cloudflare|กำลังตรวจสอบเบราว์เซอร์/i.test(bodyText || '');
    // สัญญาณจาก title
    const title = await page.title().catch(() => '');
    const hintInTitle =
      /Just a moment|Checking your browser|Cloudflare|กำลังตรวจสอบเบราว์เซอร์/i.test(title || '');
    return hintInUrl || hintInBody || hintInTitle;
  }

  async function hasCaptcha() {
    const iframeCap = await page.locator('iframe[title*="captcha"], iframe[title*="CAPTCHA"]').first()
      .isVisible().catch(() => false);
    const turnstile = await page.locator('div[id*="cf-turnstile"]').first()
      .isVisible().catch(() => false);
    return iframeCap || turnstile;
  }

  while (Date.now() - start < cfg.timeoutMs) {
    // ผ่านแล้ว อาจยังโหลดเน็ตค้าง ให้รอให้เงียบแป๊บ
    if (!(await isUnderChallenge())) {
      await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
      return { status: 'passed' }; // ✅ ไม่มีหรือผ่านแล้ว
    }

    // เจอ CAPTCHA → fail เร็ว (อย่ารอครบ timeout)
    if (await hasCaptcha()) {
      if (cfg.screenshotOnFailPath) {
        await page.screenshot({ path: cfg.screenshotOnFailPath, fullPage: true }).catch(() => {});
      }
      const msg = 'พบ CAPTCHA/Turnstile: โปรด allowlist synthetic runner หรือใช้ dev key (staging)';
      cfg.logger?.warn?.(msg);
      throw new Error(msg);
    }

    await page.waitForTimeout(cfg.pollMs);
  }

  // timeout — ยังติด challenge อยู่
  if (cfg.screenshotOnFailPath) {
    await page.screenshot({ path: cfg.screenshotOnFailPath, fullPage: true }).catch(() => {});
  }
  const url = page.url();
  const msg = `Website can not load after document ready in ${cfg.timeoutMs}ms (url: ${url})`;
  cfg.logger?.error?.(msg);
  throw new Error(msg);
}

module.exports = { passCloudflareIfAny };
