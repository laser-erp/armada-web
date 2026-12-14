#!/usr/bin/env node
/** Чистый localStorage: В2 /v/ после verify-driver (staging). PIN только из env, не логировать. */
import { chromium } from 'playwright';

const BASE = process.env.STAGING_BASE || 'https://staging.app.armada.sx';
const PHONE = String(process.env.STAGING_DRIVER_V2_PHONE || process.env.DRIVER_V2_PHONE || '').trim();
const PIN = String(process.env.STAGING_DRIVER_PIN || process.env.DRIVER_PIN || '').trim();

async function main() {
  if (!PHONE || !PIN) {
    console.error('Need STAGING_DRIVER_V2_PHONE and STAGING_DRIVER_PIN (or DRIVER_PIN)');
    process.exit(2);
  }
  const browser = await chromium.launch({ headless: true });
  globalThis.__pwBrowser = browser;
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: undefined,
  });
  await context.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_) {}
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/v/`, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('#drv-login-phone', { timeout: 60000 });
  await page.waitForTimeout(2000);
  const digits = PHONE.replace(/\D/g, '');
  const last10 = digits.slice(-10);
  await page.fill('#drv-login-phone', digits.length >= 11 ? `+${digits}` : `+7${last10}`);
  await page.click('#drv-login-phone-ok');
  await page.locator('#drv-login-ok').waitFor({ state: 'visible', timeout: 90000 });
  const pick = page.locator('[data-drv-pick]').first();
  if (await pick.isVisible({ timeout: 2000 }).catch(() => false)) {
    await pick.click();
    await page.waitForSelector('#drv-login-ok', { state: 'visible', timeout: 30000 });
  }
  await page.fill('#drv-login-pin', PIN);
  await page.click('#drv-login-ok');
  await page.waitForSelector('#driver.show', { timeout: 90000 });
  const err = await page.locator('#drv-login-error').textContent().catch(() => '');
  if (err && /не найден/i.test(err)) {
    throw new Error(`login error visible: ${err.slice(0, 80)}`);
  }
  await page.screenshot({ path: '/opt/cursor/artifacts/driver-v2-clean-login-ok.png' });
  console.log(
    JSON.stringify({
      ok: true,
      base: BASE,
      driverShow: true,
    })
  );
  await browser.close();
}

main().catch(async (e) => {
  try {
    const browser = globalThis.__pwBrowser;
    if (browser) {
      const pages = browser.contexts().flatMap((c) => c.pages());
      if (pages[0]) {
        await pages[0].screenshot({ path: '/opt/cursor/artifacts/driver-v2-login-fail.png' });
        const errTxt = await pages[0].locator('#drv-login-error').textContent().catch(() => '');
        console.error(JSON.stringify({ ok: false, loginError: (errTxt || '').slice(0, 120), error: String(e.message || e).slice(0, 200) }));
        await browser.close();
        process.exit(1);
      }
    }
  } catch (_) {}
  console.error(JSON.stringify({ ok: false, error: String(e.message || e).slice(0, 200) }));
  process.exit(1);
});
