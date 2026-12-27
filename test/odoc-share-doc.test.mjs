/**
 * «Поделиться» PDF документа заявки (26.12.2026): Web Share с файлом, тихий AbortError,
 * fallback-скачивание, счета/акты Точки через готовый PDF.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRELOAD = readFileSync(path.join(ROOT, 'core/order-documents/odoc-share-preload.js'), 'utf8');
const SOURCE = readFileSync(path.join(ROOT, 'core/order-documents/odoc-share-doc.js'), 'utf8');

function makeSandbox(overrides = {}) {
  const shareCalls = [];
  const downloads = [];
  const hintEl = { style: {}, textContent: '', _hideTimer: null };
  const navigator = {
    canShare: (d) => !!(d && d.files && d.files.length),
    share: async (d) => { shareCalls.push(d); },
    ...(overrides.navigator || {}),
  };
  const document = {
    addEventListener() {},
    getElementById: (id) => (id === 'order-doc-share-hint' ? hintEl : null),
    createElement: (tag) => ({
      tag,
      style: {},
      appendChild() {},
      remove() {},
      click() {
        if (tag === 'a') downloads.push({ href: this.href, download: this.download });
      },
    }),
    body: { appendChild() {} },
  };
  const calls = [];
  const fetchArmadaApi = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? 'application/pdf' : '') },
      blob: async () => ({ size: 1234, type: 'application/pdf' }),
    };
  };
  class FakeFile {
    constructor(parts, name, opts) {
      this.parts = parts;
      this.name = name;
      this.type = opts && opts.type;
    }
  }
  const sandbox = {
    console, Object, Array, String, Promise, Error, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
    File: FakeFile,
    navigator,
    document,
    state: { orders: [{ id: 'o1', sequentialNumber: 32 }] },
    esc: (s) => String(s == null ? '' : s),
    fetchArmadaApi,
    armadaApiJsonHeaders: () => ({ Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer t' }),
    ...(overrides.globals || {}),
  };
  vm.createContext(sandbox);
  vm.runInContext(PRELOAD, sandbox, { filename: 'odoc-share-preload.js' });
  vm.runInContext(SOURCE, sandbox, { filename: 'odoc-share-doc.js' });
  return { sandbox, shareCalls, downloads, hintEl, calls };
}

// 1) Кнопка: «Поделиться» с видом документа и id заявки (делегированный клик)
{
  const { sandbox } = makeSandbox();
  const html = sandbox.orderDocShareBtnHtml('application', 'o1');
  assert.match(html, /data-doc-share="application"/);
  assert.match(html, /data-order-id="o1"/);
  assert.match(html, />Поделиться</);
  assert.match(sandbox.invoiceTochkaShareBtnHtml({ id: 'i1' }, 'bill'), /admin-invoice-share/);
}

// 2) Телефон с Web Share: файл .pdf уходит в системную шторку
{
  const { sandbox, shareCalls, downloads, calls } = makeSandbox();
  const mode = await sandbox.shareOrderDocPdf('o1', 'application', 'customer');
  assert.equal(mode, 'shared');
  assert.equal(downloads.length, 0, 'без скачивания, когда шторка открылась');
  assert.equal(shareCalls.length, 1);
  const shared = shareCalls[0];
  assert.equal(shared.files.length, 1);
  assert.equal(shared.files[0].name, 'Заявка на перевозку №32.pdf');
  assert.equal(shared.files[0].type, 'application/pdf');
  assert.match(shared.title, /Заявка на перевозку №32/);
  assert.equal(typeof shared.text, 'string');
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/orders\/o1\/doc-file\?kind=application&audience=customer$/);
  assert.equal(calls[0].init.headers.Accept, 'application/pdf');
  assert.equal(calls[0].init.headers['Content-Type'], undefined, 'GET PDF без Content-Type');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer t');
}

// 3) Пользователь закрыл шторку (AbortError) — тихо, без скачивания/подсказки
{
  const { sandbox, downloads, hintEl } = makeSandbox({
    navigator: { share: async () => { const e = new Error('aborted'); e.name = 'AbortError'; throw e; } },
  });
  const mode = await sandbox.shareOrderDocPdf('o1', 'paperTn', 'customer');
  assert.equal(mode, 'aborted');
  assert.equal(downloads.length, 0);
  assert.equal(hintEl.textContent, '', 'без ошибок и подсказок');
}

// 4) Десктоп/браузер без Web Share — скачивание файла + подсказка
{
  const { sandbox, downloads, hintEl } = makeSandbox({
    navigator: { share: undefined, canShare: undefined },
  });
  const mode = await sandbox.shareOrderDocPdf('o1', 'paperTn', 'customer');
  assert.equal(mode, 'downloaded');
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].download, 'Транспортная накладная №32.pdf');
  assert.match(hintEl.textContent, /скачан/);
  assert.match(hintEl.textContent, /прикрепите/i);
}

// 5) Браузер с share, но без поддержки файлов — fallback-скачивание
{
  const { sandbox, shareCalls, downloads } = makeSandbox({
    navigator: { canShare: () => false },
  });
  const mode = await sandbox.shareOrderDocPdf('o1', 'act', 'customer');
  assert.equal(mode, 'downloaded');
  assert.equal(shareCalls.length, 0);
  assert.equal(downloads[0].download, 'Акт выполненных работ №32.pdf');
}

// 6) Счёт/акт Точки: «Поделиться» на уже имеющемся PDF, без запроса /orders
{
  const { sandbox, downloads, calls } = makeSandbox({
    navigator: { share: undefined, canShare: undefined },
    globals: {
      customerInvoiceTochkaPdfBlob: async () => ({ size: 10, type: 'application/pdf' }),
    },
  });
  const mode = await sandbox.shareTochkaInvoicePdf({ id: 'inv1', number: '5' }, 'bill');
  assert.equal(mode, 'downloaded');
  assert.equal(calls.length, 0, 'чужой PDF не запрашивает API заявки');
  assert.equal(downloads[0].download, 'Счёт №5.pdf');
}

// 7) Предзагрузка: PDF уже в памяти, клик вызывает share синхронно и не ждёт сеть
{
  const { sandbox, shareCalls, calls } = makeSandbox();
  await sandbox.preloadOrderDocPdf('o1', 'application', 'customer');
  assert.equal(calls.length, 1, 'предзагрузка скачала PDF один раз');
  const pending = sandbox.shareOrderDocPdf('o1', 'application', 'customer');
  assert.equal(shareCalls.length, 1, 'share вызван синхронно, в жесте пользователя');
  assert.equal(calls.length, 1, 'клик не делает новый запрос');
  assert.equal(await pending, 'shared');
  await sandbox.preloadOrderDocPdf('o1', 'application', 'customer');
  assert.equal(calls.length, 1, 'повторная предзагрузка из кэша');
}

console.log('odoc-share-doc.test: OK');
