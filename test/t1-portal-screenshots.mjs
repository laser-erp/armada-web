#!/usr/bin/env node
/**
 * Снимки T1 в «Мои заявки» (локально, 390 и 1440).
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import playwright from '../../scripts/node_modules/playwright/index.js';

const { chromium } = playwright;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WP = path.join(__dirname, '..');
const OUT = path.join(WP, '..', 'docs', 'qa-runs', '2026-10-19_t1', 'screens');

function previewContentType(filePath) {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  return 'application/octet-stream';
}

function startLocalPreviewServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = decodeURIComponent(new URL(req.url, 'http://local').pathname);
      if (urlPath === '/z' || urlPath === '/z/') urlPath = '/index.html';
      const filePath = path.join(WP, urlPath.replace(/^\//, '') || 'index.html');
      if (!filePath.startsWith(WP) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': previewContentType(filePath) });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function chromiumLaunchOpts() {
  const candidates = ['/opt/google/chrome/chrome', '/usr/local/bin/google-chrome'];
  for (const p of candidates) {
    if (fs.existsSync(p)) return { executablePath: p };
  }
  return {};
}

async function waitPortalReady(page) {
  await page.waitForFunction(
    () => typeof renderCustomerPortal === 'function' && typeof state !== 'undefined',
    { timeout: 60000 },
  );
}

async function showOrdersWithT1(page) {
  await page.evaluate(() => {
    const order = {
      id: 'ord-shot-t1',
      spaceId: 'sp-shot',
      ownCompanyId: 'co-carrier',
      sequentialNumber: 7701,
      transportDocMode: 'etrn',
      shipperSameAsCustomer: true,
      customerId: 'co-shipper',
      customerInn: '7703000003',
      shipperName: 'ООО Грузоотправитель',
      shipperInn: '7703000003',
      loadingAddress: 'Склад, Москва',
      unloadingAddress: 'Объект, МО',
      driverName: 'Иванов',
      vehiclePlate: 'А111АА77',
      transportApp: { signedAt: new Date().toISOString() },
      docs: { transportApp: { status: 'signed' } },
      createdAt: new Date().toISOString(),
      etrn: {
        sandbox: true,
        tituls: { t1: 'pending', t2: 'pending', t3: 'pending', t4: 'pending' },
        shipperSignToken: 'shot-token',
      },
    };
    state.companies = [
      { id: 'co-carrier', name: 'Перевозчик', spaceId: 'sp-shot', inn: '7701000001' },
      { id: 'co-shipper', name: 'ООО Грузоотправитель', spaceId: 'sp-shot', inn: '7703000003' },
    ];
    state.spaces = [{ id: 'sp-shot', name: 'Демо', ownCompanyId: 'co-carrier' }];
    state.orders = [order];
    currentCustomer = { companyId: 'co-shipper', name: 'ООО Грузоотправитель', phone: '79000000001' };
    document.querySelectorAll('.screen.show').forEach((el) => el.classList.remove('show'));
    document.getElementById('splash')?.classList.remove('show');
    document.getElementById('customer-portal')?.classList.add('show');
    if (typeof armadaApplyDefaultAppTheme === 'function') armadaApplyDefaultAppTheme();
    setCustomerPortalTab('orders');
    renderCustomerPortal();
  });
  await page.waitForSelector('.cust-etrn-t1-sign', { timeout: 15000 });
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log('saved', file);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, base } = await startLocalPreviewServer();
  const browser = await chromium.launch({ headless: true, ...chromiumLaunchOpts() });
  try {
    for (const [w, h, suffix] of [[390, 844, '390'], [1440, 900, '1440']]) {
      const page = await browser.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`${base}/z/`, { waitUntil: 'networkidle', timeout: 120000 });
      await waitPortalReady(page);
      await showOrdersWithT1(page);
      await shot(page, `t1-my-orders-${suffix}.png`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
