#!/usr/bin/env node
/** Снимки журналов — 390 и 1440 + печатная форма. */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import playwright from '../../scripts/node_modules/playwright/index.js';

const { chromium } = playwright;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WP = path.join(__dirname, '..');
const OUT = path.join(WP, '..', 'docs', 'qa-runs', '2026-10-19_журналы-ui', 'screens');

function startLocalPreviewServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = decodeURIComponent(new URL(req.url, 'http://local').pathname);
      if (urlPath === '/a' || urlPath === '/a/') urlPath = '/index.html';
      const filePath = path.join(WP, urlPath.replace(/^\//, '') || 'index.html');
      if (!filePath.startsWith(WP) || !fs.existsSync(filePath)) {
        res.writeHead(404); res.end('not found'); return;
      }
      const ct = filePath.endsWith('.css') ? 'text/css' : filePath.endsWith('.js') ? 'application/javascript' : 'text/html';
      res.writeHead(200, { 'Content-Type': ct + '; charset=utf-8' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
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
    { timeout: 90000 },
  );
  await page.evaluate(() => {
    if (typeof armadaApplyDefaultAppTheme === 'function') armadaApplyDefaultAppTheme();
  });
}

const demo = {
  spaceId: 'sp-demo',
  shifts: [{
    id: 'sh-demo',
    spaceId: 'sp-demo',
    driverName: 'Петров П.П.',
    vehiclePlate: 'А123ВС750',
    vehicleModel: 'КАМАЗ 5490',
    startedAt: '2026-10-18T05:00:00.000Z',
    completedAt: '2026-10-18T06:00:00.000Z',
    waybill: { number: 'ПЛ-20261018-001', issuedAt: '2026-10-18T07:45:00.000Z' },
    preTripMedical: { at: '2026-10-18T07:30:00.000Z', result: 'admitted', examinerName: 'Иванова', organization: 'Медцентр' },
    preTripTech: { at: '2026-10-18T07:40:00.000Z', releaseAllowed: true, responsibleName: 'Сидоров', odometer: 125400 },
  }],
  fleetCrewJournal: [{
    id: 'fc1', spaceId: 'sp-demo', driverName: 'Петров П.П.', vehiclePlate: 'А123ВС750',
    fromAt: '2026-10-18T07:45:00.000Z', assignedByName: 'Логист', reason: 'Смена', sourceKind: 'shift',
  }],
  techControlJournal: [{
    id: 'tc1', spaceId: 'sp-demo', at: '2026-10-18T07:40:00.000Z', phaseLabel: 'Предрейсовый',
    vehicleMakeModel: 'КАМАЗ 5490', vehiclePlate: 'А123ВС750', driverName: 'Петров П.П.', odometer: 125400,
    passed: true, resultLabel: 'пройден', responsibleName: 'Сидоров', remarks: '—', etoRef: 'ЕТО завершено',
  }],
  preTripMedicalJournal: [{
    id: 'm1', spaceId: 'sp-demo', at: '2026-10-18T07:30:00.000Z', phaseLabel: 'Предрейсовый',
    driverName: 'Петров П.П.', examinerName: 'Иванова', organization: 'Медцентр', result: 'допущен',
  }],
};

async function injectJournals(page) {
  const err = await page.evaluate((d) => {
    try {
      window.state = window.state || {};
      window.state.shifts = d.shifts;
      window.state.fleetCrewJournal = d.fleetCrewJournal;
      window.state.techControlJournal = d.techControlJournal;
      window.state.preTripMedicalJournal = d.preTripMedicalJournal;
      window.state._fleetCrewBackfillDone = { 'sp-demo': true };
      window.state._complianceJournalBackfillDone = { 'sp-demo': true };
      window.currentAdmin = { id: 'a1', spaceId: d.spaceId, name: 'Логист' };
      document.querySelectorAll('.screen').forEach((s) => s.classList.remove('show'));
      const docs = document.getElementById('admin-docs-screen');
      if (docs) docs.classList.add('show');
      let buh = document.getElementById('adm-docs-panel-buh');
      if (!buh && docs) {
        buh = document.createElement('div');
        buh.id = 'adm-docs-panel-buh';
        buh.className = 'on';
        docs.appendChild(buh);
      }
      if (!buh) return 'no buh panel';
      const sid = d.spaceId;
      buh.innerHTML = renderWaybillJournalHtml(sid) + renderComplianceJournalsHtml(sid) + renderFleetCrewJournalHtml(sid);
      wireAdminJournalsPanel();
      return document.querySelectorAll('.adm-journal').length + ' journals';
    } catch (e) {
      return String(e && e.message ? e.message : e);
    }
  }, demo);
  console.log('inject:', err);
}

async function shotEl(page, file, selector) {
  const el = await page.$(selector);
  if (el) await el.screenshot({ path: file });
  else await page.screenshot({ path: file, fullPage: true });
  console.log('saved', file);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, base } = await startLocalPreviewServer();
  const browser = await chromium.launch({ headless: true, ...chromiumLaunchOpts() });
  const ids = ['waybill', 'tech-control', 'medical', 'fleet-crew'];
  try {
    for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
      const page = await browser.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`${base}/a/`, { waitUntil: 'networkidle', timeout: 120000 });
      await waitTheme(page);
      await page.waitForFunction(() => typeof wireAdminJournalsPanel === 'function', { timeout: 120000 });
      await injectJournals(page);
      await page.waitForTimeout(800);
      for (const id of ids) {
        const sel = `.adm-journal[data-adm-journal-id="${id}"]`;
        await page.locator(sel).scrollIntoViewIfNeeded();
        await shotEl(page, path.join(OUT, `journal-${id}-${tag}.png`), sel);
      }
      await page.close();
    }
    const printPage = await browser.newPage();
    await printPage.setViewportSize({ width: 1440, height: 900 });
    await printPage.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      @page{size:A4 landscape;margin:10mm}body{font-family:system-ui;font-size:10px;margin:12px}
      h1{font-size:14px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px}
      th{background:#eef0f2}.plate{font-family:ui-monospace,monospace}
    </style></head><body>
    <h1>Журнал техконтроля ТС</h1>
    <p style="font-size:9px;color:#555">Приказ Минтранса № 9 от 15.01.2021</p>
    <table><thead><tr><th>Дата/время</th><th>Госномер</th><th>Одометр</th><th>Результат</th><th>Контролёр</th></tr></thead>
    <tbody><tr><td>18.10.2026 07:40</td><td class="plate">А123ВС 750</td><td style="text-align:right">125400</td><td>пройден</td><td>Сидоров</td></tr></tbody></table>
    </body></html>`);
    await printPage.screenshot({ path: path.join(OUT, 'journal-print-landscape-1440.png'), fullPage: true });
    await printPage.setViewportSize({ width: 390, height: 844 });
    await printPage.screenshot({ path: path.join(OUT, 'journal-print-landscape-390.png'), fullPage: true });
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
