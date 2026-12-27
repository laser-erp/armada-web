/**
 * iOS «Поделиться» (27.12.2026): предзагрузка PDF в памяти, синхронный share,
 * fallback в просмотрщик при NotAllowedError/отказе canShare; десктоп — скачивание.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRELOAD = readFileSync(path.join(ROOT, 'core/order-documents/odoc-share-preload.js'), 'utf8');
const SOURCE = readFileSync(path.join(ROOT, 'core/order-documents/odoc-share-doc.js'), 'utf8');

function makeSandbox({ navigator = {}, fetchBlob = async () => ({ size: 99, type: 'application/pdf' }) } = {}) {
  const shareCalls = [];
  const downloads = [];
  const openedWindows = [];
  const openedUrls = [];
  const hintEl = { style: {}, textContent: '', _hideTimer: null };
  const nav = {
    userAgent: '',
    canShare: () => true,
    share: async () => {},
    ...navigator,
  };
  const shareImpl = typeof nav.share === 'function' ? nav.share : null;
  nav.share = shareImpl ? (d) => { shareCalls.push(d); return shareImpl(d); } : undefined;
  const document = {
    addEventListener() {},
    getElementById: (id) => (id === 'order-doc-share-hint' ? hintEl : null),
    querySelectorAll: () => [],
    createElement: (tag) => ({
      tag, style: {}, appendChild() {}, remove() {},
      click() { if (tag === 'a') downloads.push({ href: this.href, download: this.download }); },
    }),
    body: { appendChild() {} },
  };
  const makeWin = () => {
    const win = { location: { href: '' }, close() { win.closed = true; } };
    return win;
  };
  const window = {
    open: (url) => {
      const win = makeWin();
      openedWindows.push(win);
      if (url) openedUrls.push(url);
      return win;
    },
    location: { href: '' },
  };
  const calls = [];
  const fetchArmadaApi = async (url) => {
    calls.push(url);
    return {
      ok: true,
      headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? 'application/pdf' : '') },
      blob: fetchBlob,
    };
  };
  class FakeFile {
    constructor(parts, name, opts) { this.parts = parts; this.name = name; this.type = opts && opts.type; }
  }
  const sandbox = {
    console, Object, Array, String, Promise, Error, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
    File: FakeFile,
    navigator: nav,
    document,
    window,
    state: { orders: [{ id: 'o1', sequentialNumber: 32 }] },
    esc: (s) => String(s == null ? '' : s),
    fetchArmadaApi,
    armadaApiJsonHeaders: () => ({ Accept: 'application/json', 'Content-Type': 'application/json' }),
  };
  vm.createContext(sandbox);
  vm.runInContext(PRELOAD, sandbox, { filename: 'odoc-share-preload.js' });
  vm.runInContext(SOURCE, sandbox, { filename: 'odoc-share-doc.js' });
  return { sandbox, shareCalls, downloads, openedWindows, openedUrls, hintEl, calls };
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';

// 1) iPhone, PDF уже предзагружен, NotAllowedError: открываем PDF в просмотрщике + подсказка
{
  const { sandbox, downloads, openedUrls, hintEl, shareCalls } = makeSandbox({
    navigator: {
      userAgent: IPHONE,
      share: async () => { const e = new Error('not allowed'); e.name = 'NotAllowedError'; throw e; },
    },
  });
  await sandbox.preloadOrderDocPdf('o1', 'application', 'customer');
  const mode = await sandbox.shareOrderDocPdf('o1', 'application', 'customer');
  assert.equal(mode, 'opened');
  assert.equal(shareCalls.length, 1, 'share пробовали в жесте');
  assert.equal(downloads.length, 0, 'на iPhone скачивание не видно — не используем');
  assert.deepEqual(openedUrls, ['blob:test'], 'PDF открыт в просмотрщике');
  assert.match(hintEl.textContent, /Открыт PDF — нажмите «Поделиться»/);
}

// 2) iPhone, canShare({files}) отказал — не молчим: показываем PDF + подсказку
{
  const { sandbox, shareCalls, downloads, openedUrls, hintEl } = makeSandbox({
    navigator: { userAgent: IPHONE, canShare: () => false },
  });
  await sandbox.preloadOrderDocPdf('o1', 'paperTn', 'customer');
  const mode = await sandbox.shareOrderDocPdf('o1', 'paperTn', 'customer');
  assert.equal(mode, 'opened');
  assert.equal(shareCalls.length, 0);
  assert.equal(downloads.length, 0);
  assert.deepEqual(openedUrls, ['blob:test']);
  assert.match(hintEl.textContent, /Открыт PDF/);
}

// 3) iPhone, предзагрузка не успела: вкладка открыта синхронно в жесте, PDF в неё после NotAllowedError
{
  const { sandbox, openedWindows, downloads, hintEl, shareCalls } = makeSandbox({
    navigator: {
      userAgent: IPHONE,
      share: async () => { const e = new Error('not allowed'); e.name = 'NotAllowedError'; throw e; },
    },
  });
  const pending = sandbox.shareOrderDocPdf('o1', 'application', 'customer');
  assert.equal(openedWindows.length, 1, 'вкладка открыта до await, в жесте');
  const mode = await pending;
  assert.equal(mode, 'opened');
  assert.equal(shareCalls.length, 1);
  assert.equal(openedWindows[0].location.href, 'blob:test', 'PDF показан в заранее открытой вкладке');
  assert.equal(downloads.length, 0);
  assert.match(hintEl.textContent, /Открыт PDF/);
}

// 4) Десктоп, NotAllowedError (или canShare отказал) — скачивание как раньше
{
  const { sandbox, downloads, hintEl, calls } = makeSandbox({
    navigator: {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      share: async () => { const e = new Error('not allowed'); e.name = 'NotAllowedError'; throw e; },
    },
  });
  const mode = await sandbox.shareOrderDocPdf('o1', 'act', 'customer');
  assert.equal(mode, 'downloaded');
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].download, 'Акт выполненных работ №32.pdf');
  assert.match(hintEl.textContent, /скачан/);
  assert.equal(calls.length, 1);
}

// 5) Точка: счёт предзагружен и уходит в share синхронно, без ожидания сети в клике
{
  const tochka = [];
  const { sandbox, shareCalls, calls } = makeSandbox();
  sandbox.customerInvoiceTochkaPdfBlob = async () => {
    tochka.push('call');
    return { size: 10, type: 'application/pdf' };
  };
  await sandbox.preloadTochkaInvoicePdf({ id: 'inv1', tochkaBillId: 't1' }, 'bill');
  assert.equal(tochka.length, 1);
  const pending = sandbox.shareTochkaInvoicePdf({ id: 'inv1', number: '5' }, 'bill');
  assert.equal(shareCalls.length, 1, 'share вызван синхронно');
  assert.equal(calls.length, 0, 'API заявки не трогаем');
  assert.equal(await pending, 'shared');
  assert.equal(tochka.length, 1, 'повторно PDF не запрашивается');
}

console.log('odoc-share-doc-ios.test: OK');
