// helpers/msSignin.js
async function handleMicrosoftSignin(page, {
  email,
  password,
  staySignedIn = false,     // true = Yes, false = No ที่หน้า Stay signed in?
  forceUseAnother = true,   // บังคับไปหน้าใส่อีเมลแม้เจอ Pick account
  timeout = 60000
} = {}) {
  console.log('Starting Microsoft signin process...');
  
  // 0) รอให้เข้าโดเมน Microsoft ก่อน
  await waitUntilAAD(page, timeout);
  console.log('Reached Microsoft login domain');

  // 1) ถ้ามี Pick an account
  if (await isVisible(page, 'text=/Pick an account/i')) {
    const useAnotherBtn = page.locator('#otherTile, [data-test-id="useOtherAccount"], .tile-container .other-account');
    
    if (forceUseAnother && await useAnotherBtn.isVisible().catch(() => false)) {
      console.log('Clicking "Use another account"');
      await useAnotherBtn.click().catch(() => {});
      await shortWait(page);
    } else if (email) {
      // ลองหาบัญชีที่ตรงกับ email
      const tileByText = page.locator(`text="${email}"`).first();
      const tileByPartialEmail = page.locator(`text=*${email.split('@')[0]}*`).first();
      
      if (await tileByText.isVisible().catch(() => false)) {
        console.log(`Found exact email tile: ${email}`);
        await tileByText.click().catch(() => {});
        await shortWait(page);
      } else if (await tileByPartialEmail.isVisible().catch(() => false)) {
        console.log(`Found partial email match`);
        await tileByPartialEmail.click().catch(() => {});
        await shortWait(page);
      } else if (await useAnotherBtn.isVisible().catch(() => false)) {
        console.log('No matching account found, using another account');
        await useAnotherBtn.click().catch(() => {});
        await shortWait(page);
      }
    }
  }

  // 2) หน้าใส่อีเมล - เพิ่มการตรวจสอบหลายรูปแบบ
  const emailSelectors = [
    'input[name="loginfmt"]',
    '#i0116',
    'input[type="email"]',
    'input[placeholder*="email"]',
    'input[placeholder*="Email"]',
    'input[aria-label*="email"]'
  ];

  let emailInputFound = false;
  for (const selector of emailSelectors) {
    const emailInput = page.locator(selector).first();
    if (await emailInput.isVisible().catch(() => false)) {
      
      try {
        // รอให้ input พร้อมและไม่ถูก disabled
        await emailInput.waitFor({ state: 'visible', timeout: 4000 });
        await page.waitForFunction((sel) => {
          const el = document.querySelector(sel);
          return el && !el.disabled && !el.readOnly;
        }, selector, { timeout: 5000 });

        // ล้างค่าเดิมก่อน (หลายครั้ง)
        await emailInput.click();
        await page.keyboard.press('Control+a');
        await page.keyboard.press('Delete');
        await page.waitForTimeout(300);
        
        // ใส่ email แบบปลอดภัย
        await emailInput.fill('');
        await page.waitForTimeout(300);
        await emailInput.pressSequentially(email, { delay: 50 });
        await page.waitForTimeout(1000);
        
        // ตรวจสอบว่าได้ใส่ค่าแล้วจริงๆ
        const inputValue = await emailInput.inputValue();
        console.log(`Email input value: "${inputValue}"`);
        console.log(`Expected email: "${email}"`);
        
        if (inputValue.trim() !== email.trim()) {
          console.log(`Email input value mismatch, trying fill method`);
          await emailInput.fill(email);
          await page.waitForTimeout(500);
          
          const newValue = await emailInput.inputValue();
          console.log(`After fill, email input value: "${newValue}"`);
        }

        console.log(`Email entered successfully: ${email}`);
        emailInputFound = true;

        // ลองกด Enter ก่อน
        await emailInput.press('Enter').catch(() => {});
        const moved = await waitNextStage(page, 6000);
        
        if (!moved) {
          console.log('Enter did not work, trying Next button');
          // ลองหาปุ่ม Next หลายรูปแบบ
          const nextButtons = [
            '#idSIButton9',
            'input[type="submit"]',
            'button[type="submit"]',
            'button:has-text("Next")',
            'input[value="Next"]',
            '[data-report-event="Signin_Submit"]'
          ];
          
          for (const btnSelector of nextButtons) {
            if (await isVisible(page, btnSelector)) {
              console.log(`Found Next button: ${btnSelector}`);
              await clickEnabled(page, btnSelector, { timeout: 15000 });
              break;
            }
          }
          await waitNextStage(page, 10000);
        }
        break;
      } catch (error) {
        console.log(`Failed with selector ${selector}:`, error.message);
        continue;
      }
    }
  }

  if (!emailInputFound) {
    console.log('No email input found, checking if already on password page');
  }

  // รอให้หน้าโหลดเสร็จก่อนใส่รหัสผ่าน
  await page.waitForTimeout(1000);

  // 3) หน้าใส่รหัสผ่าน
  const passwordSelectors = [
    'input[name="passwd"]',
    '#i0118',
    'input[type="password"]',
    'input[placeholder*="password"]',
    'input[placeholder*="Password"]',
    'input[aria-label*="password"]'
  ];

  let passwordInputFound = false;
  for (const selector of passwordSelectors) {
    const passInput = page.locator(selector).first();
    if (await passInput.isVisible().catch(() => false)) {
      console.log(`Found password input with selector: ${selector}`);
      
      try {
        // รอให้ input พร้อม
        await passInput.waitFor({ state: 'visible', timeout: 5000 });
        await page.waitForFunction((sel) => {
          const el = document.querySelector(sel);
          return el && !el.disabled && !el.readOnly;
        }, selector, { timeout: 5000 });

        // Focus และล้างค่าเดิม
        await passInput.click();
        await page.keyboard.press('Control+a');
        await page.keyboard.press('Delete');
        await page.waitForTimeout(500);

        // ใส่รหัสผ่านแบบปลอดภัย
        await passInput.fill('');
        await page.waitForTimeout(300);
        console.log('Entering password...');
        await passInput.pressSequentially(password, { delay: 80 });
        await page.waitForTimeout(1500);

        // ตรวจสอบความยาวรหัสผ่าน (ไม่แสดงค่าจริง)
        const inputValue = await passInput.inputValue();
        
        if (inputValue.length !== password.length) {
          console.log('Password length mismatch, trying fill method');
          await passInput.fill(password);
          await page.waitForTimeout(500);
          
          const newValue = await passInput.inputValue();
          console.log(`After fill, password length: ${newValue.length}`);
        }

        console.log('Password entered successfully');
        passwordInputFound = true;

        // รอสักครู่ก่อนกดปุ่ม
        await page.waitForTimeout(1000);

        // ลองกด Enter ก่อน
        await passInput.press('Enter').catch(() => {});
        const moved = await waitNextStage(page, 8000);
        
        if (!moved) {
          console.log('Enter did not work, trying Sign in button');
          // ลองหาปุ่ม Sign in หลายรูปแบบ
          const signinButtons = [
            '#idSIButton9',
            'input[type="submit"]',
            'button[type="submit"]',
            'button:has-text("Sign in")',
            'input[value="Sign in"]',
            '[data-report-event="Signin_Submit"]'
          ];
          
          for (const btnSelector of signinButtons) {
            if (await isVisible(page, btnSelector)) {
              console.log(`Found Sign in button: ${btnSelector}`);
              await clickEnabled(page, btnSelector, { timeout: 15000 });
              break;
            }
          }
          await waitNextStage(page, 12000);
        }
        break;
      } catch (error) {
        console.log(`Failed with password selector ${selector}:`, error.message);
        continue;
      }
    }
  }

  if (!passwordInputFound) {
    console.log('No password input found, might have moved to next stage');
  }

  // ตรวจสอบ error message
  await page.waitForTimeout(2000);
  const errorSelectors = [
    'text=/incorrect|invalid|wrong/i',
    '[role="alert"]',
    '.alert-error',
    '#passwordError',
    '[data-bind*="error"]'
  ];
  
  for (const errorSelector of errorSelectors) {
    if (await isVisible(page, errorSelector, 1000)) {
      const errorText = await page.locator(errorSelector).textContent().catch(() => '');
      console.log(`❌ Login error detected: ${errorText}`);
      throw new Error(`login failed: ${errorText}`);
    }
  }

  // 4) Stay signed in?
  if (await isVisible(page, 'text=/Stay signed in\\?/i', 3000)) {
    console.log('Found "Stay signed in?" dialog');
    if (staySignedIn) {
      await clickEnabled(page, '#idSIButton9', { timeout: 5000 }); // Yes
    } else {
      await clickEnabled(page, '#idBtn_Back', { timeout: 5000 });  // No
    }
    await shortWait(page);
  }

  
  // 5) เผื่อหน้า consent/permission (ปุ่มยืนยันมักใช้ idSIButton9 เหมือนกัน)
  if (await isVisible(page, '#idSIButton9') && await isVisible(page, 'text=/permissions|consent|permission/i')) {
    await clickEnabled(page, '#idSIButton9', { timeout: 8000 });
  }

  // 6) รอให้กลับแอป (callback) หรืออย่างน้อยให้ network สงบ
  await waitBackToApp(page, timeout);
}

/* ---------------- helpers ---------------- */

async function waitUntilAAD(page, timeout = 30000) {
  console.log('Waiting for Microsoft login domain...');
  await Promise.race([
    page.waitForURL(u => /login\.(microsoftonline|live)\.com/i.test(String(u)), { timeout }).catch(() => {}),
    page.waitForSelector('input[name="loginfmt"], #i0116, input[name="passwd"], #i0118, input[type="email"], input[type="password"]', { timeout }).catch(() => {})
  ]);
  await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1000); // เพิ่มเวลารอให้หน้าโหลดเสร็จ
}

async function waitBackToApp(page, timeout = 30000) {
  await Promise.race([
    page.waitForURL(u =>
      /\/auth\/callback|\/signin-oidc|\/oauth2\/idpresponse|postlogin|dashboard|home/i.test(String(u)), { timeout }
    ).catch(() => {}),
    page.waitForLoadState('networkidle', { timeout: Math.min(timeout, 15000) }).catch(() => {})
  ]);
}

async function waitNextStage(page, timeout = 10000) {
  const matched = await Promise.race([
    page.waitForSelector('input[name="passwd"], #i0118, input[type="password"]', { timeout }).then(() => 'password').catch(() => null),
    page.waitForSelector('text=/Stay signed in\\?/i', { timeout }).then(() => 'kmsi').catch(() => null),
    page.waitForSelector('text=/Pick an account/i', { timeout }).then(() => 'pick').catch(() => null),
    page.waitForSelector('text=/permissions|consent|permission|Accept/i', { timeout }).then(() => 'consent').catch(() => null),
    page.waitForSelector('text=/incorrect|invalid|wrong/i', { timeout }).then(() => 'error').catch(() => null),
    page.waitForURL(u => !/login\.(microsoftonline|live)\.com/i.test(String(u)), { timeout }).then(() => 'redirect').catch(() => null)
  ]);
  
  if (matched) {
    console.log(`Next stage detected: ${matched}`);
  }
  return Boolean(matched);
}

async function clickEnabled(page, selector, { timeout = 15000 } = {}) {
  // console.log(`Attempting to click: ${selector}`);
  const loc = page.locator(selector).first();
  
  try {
    await loc.waitFor({ state: 'visible', timeout: 5000 });

    // รอจนปุ่ม "พร้อมจริง"
    await page.waitForFunction((sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const cs = window.getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return !el.disabled && 
             cs.visibility !== 'hidden' && 
             cs.display !== 'none' && 
             box.width > 0 && 
             box.height > 0;
    }, selector, { timeout: 10000 });

    // เลื่อนให้เห็นองค์ประกอบ
    await loc.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    // คลิกพร้อมกันกรณี DOM ถูก swap
    for (let i = 0; i < 3; i++) {
      try {
        await loc.click({ timeout: 3000, force: true });
        console.log(`Successfully clicked: ${selector}`);
        return;
      } catch (e) {
        console.log(`Click attempt ${i + 1} failed:`, e.message);
        await page.waitForTimeout(150 + i * 150);
      }
    }
    
    // สุดท้ายยังไม่ได้ ลองกด Enter แทน
    console.log('All click attempts failed, trying Enter key');
    await page.keyboard.press('Enter');
    
  } catch (error) {
    console.log(`Failed to click ${selector}:`, error.message);
    throw error;
  }
}

async function isVisible(page, selector, timeout = 2000) {
  try { 
    const loc = page.locator(selector).first();
    await loc.waitFor({ state: 'visible', timeout });
    return await loc.isVisible();
  }
  catch { return false; }
}

async function shortWait(page) { 
  await page.waitForTimeout(1000); // เพิ่มเวลารอ
}

module.exports = { handleMicrosoftSignin };