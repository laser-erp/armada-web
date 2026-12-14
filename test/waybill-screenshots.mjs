#!/usr/bin/env node
/** Снимки ПЛ / допуск — 390 и 1440, светлая тема. */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import playwright from '../../scripts/node_modules/playwright/index.js';

const { chromium } = playwright;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WP = path.join(__dirname, '..');
const OUT = path.join(WP, '..', 'docs', 'qa-runs', '2026-10-19_путевой-лист', 'screens');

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
      if (urlPath === '/a' || urlPath === '/a/') urlPath = '/index.html';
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
  for (const p of ['/opt/google/chrome/chrome', '/usr/local/bin/google-chrome']) {
    if (fs.existsSync(p)) return { executablePath: p };
  }
  return {};
}

async function waitTheme(page) {
  await page.waitForFunction(
    () => document.documentElement.getAttribute('data-armada-theme') != null
      || typeof armadaApplyDefaultAppTheme === 'function',
    { timeout: 45000 },
  );
  await page.evaluate(() => {
    if (typeof armadaApplyDefaultAppTheme === 'function') armadaApplyDefaultAppTheme();
  });
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log('saved', file);
}

async function injectEtoBoard(page) {
  await page.evaluate(() => {
    document.querySelectorAll('.screen.show').forEach((el) => el.classList.remove('show'));
    document.getElementById('splash')?.classList.remove('show');
    document.getElementById('admin')?.classList.add('show');
    const list = document.getElementById('admin-list');
    if (!list || typeof renderAdminEtoBoard !== 'function') return;
    window.state = window.state || {};
    window.currentAdmin = { id: 'adm-demo', spaceId: 'sp-demo', name: 'Логист' };
    window.state.admin = window.currentAdmin;
    window.state.shifts = [{
      id: 'sh-demo',
      spaceId: 'sp-demo',
      startedAt: new Date().toISOString(),
      driverName: 'Петров П.П.',
      vehiclePlate: 'А123АА77',
      completedAt: new Date().toISOString(),
      odometer: 120500,
      preTripMedical: { at: new Date().toISOString(), result: 'admitted', examinerName: 'Сидорова', organization: 'Медпункт' },
      preTripTech: { at: new Date().toISOString(), releaseAllowed: true, odometer: 120500, responsibleName: 'Механик' },
      lineAdmission: { admittedAt: new Date().toISOString() },
      waybill: { number: 'ПЛ-DEMO-001' },
    }];
    if (typeof isEtoDone === 'function') {
      const s = window.state.shifts[0];
      window.isEtoDone = () => true;
    }
    list.innerHTML = renderAdminEtoBoard();
    if (typeof wireAdminShiftAdmissionBoard === 'function') wireAdminShiftAdmissionBoard();
  });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, base } = await startLocalPreviewServer();
  const browser = await chromium.launch({ headless: true, ...chromiumLaunchOpts() });
  try {
    for (const [w, h, tag] of [[390, 844, '390'], [1440, 900, '1440']]) {
      const page = await browser.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`${base}/a/`, { waitUntil: 'networkidle', timeout: 60000 });
      await waitTheme(page);
      await injectEtoBoard(page);
      await shot(page, `waybill-eto-board-${tag}.png`);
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
