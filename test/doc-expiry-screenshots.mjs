#!/usr/bin/env node
/** Снимки UI сроков документов — локально, docs/qa-runs/2026-10-19_сроки/screens */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import playwright from '../../scripts/node_modules/playwright/index.js';

const { chromium } = playwright;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WP = path.join(__dirname, '..');
const OUT = path.join(WP, '..', 'docs', 'qa-runs', '2026-10-19_сроки', 'screens');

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
  for (const p of ['/opt/pw-browsers/chromium', '/opt/google/chrome/chrome', '/usr/local/bin/google-chrome']) {
    if (fs.existsSync(p)) return { executablePath: p };
  }
  return {};
}

async function waitTheme(page) {
  await page.waitForFunction(
    () => document.documentElement.getAttribute('data-armada-theme') != null,
    { timeout: 20000 },
  );
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log('saved', file);
}

async function injectDocExpiryDemo(page) {
  await page.evaluate(() => {
    document.querySelectorAll('.screen.show').forEach((el) => el.classList.remove('show'));
    document.getElementById('splash')?.classList.remove('show');
    const shell = document.getElementById('shell');
    shell?.classList.add('wide');
    const scr = document.getElementById('admin-cabinet-settings-screen');
    scr?.classList.add('show');
    const form = document.getElementById('cabinet-settings-form');
    const title = document.getElementById('cabinet-settings-title');
    if (title) title.textContent = 'Сроки документов';
    if (typeof renderCabinetDocExpirySettings === 'function' && form) {
      renderCabinetDocExpirySettings(form);
    }
    if (typeof armadaApplyDefaultAppTheme === 'function') armadaApplyDefaultAppTheme();
  });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, base } = await startLocalPreviewServer();
  const browser = await chromium.launch({ headless: true, ...chromiumLaunchOpts() });
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/doc-expiry-screenshot-fixture.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('.doc-expiry-summary', { timeout: 15000 });
    await page.evaluate(() => {
      if (!document.documentElement.getAttribute('data-armada-theme') && typeof armadaApplyDefaultAppTheme === 'function') {
        armadaApplyDefaultAppTheme();
      }
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'doc-expiry-settings-390.png');

    await page.setViewportSize({ width: 1440, height: 900 });
    await shot(page, 'doc-expiry-settings-1440.png');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
