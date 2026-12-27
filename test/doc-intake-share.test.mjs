/** Web Share Target: manifest, SW-обработка POST /a/share, импорт sw-extra.js. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const MANIFEST = JSON.parse(read('manifest.webmanifest'));
const SW = read('sw.js');
const EXTRA = read('sw-extra.js');
const SHARE_PAGE = read('core/doc-intake/doc-intake-share.js');
const BOOT_TK = read('cabinets/boot/boot-tk.js');

function swSandbox() {
  const listeners = {};
  const store = new Map();
  const cache = {
    put: async (key, res) => { store.set(String(key), res); },
    match: async (key) => store.get(String(key)),
    delete: async (key) => store.delete(String(key)),
    keys: async () => [...store.keys()],
  };
  const ctx = {
    self: {
      location: { origin: 'https://staging.app.armada.sx' },
      addEventListener: (type, fn) => { listeners[type] = fn; },
      clients: { claim: async () => {} },
    },
    caches: { open: async () => cache },
    Response, Headers, URL, console, Math, Date, Promise, setTimeout, clearTimeout,
  };
  vm.runInNewContext(EXTRA, ctx, { filename: 'sw-extra.js' });
  return { ctx, listeners, store, cache };
}

describe('Web Share Target: manifest и SW', () => {
  it('manifest: share_target POST multipart на /a/share, файлы PDF/фото/Word', () => {
    const st = MANIFEST.share_target;
    assert.ok(st, 'share_target есть');
    assert.equal(st.action, '/a/share');
    assert.equal(st.method, 'POST');
    assert.equal(st.enctype, 'multipart/form-data');
    assert.ok(Array.isArray(st.params.files));
    const f = st.params.files[0];
    assert.equal(f.name, 'files');
    assert.ok(f.accept.includes('application/pdf'));
    assert.ok(f.accept.includes('image/*'));
    assert.ok(f.accept.some((x) => /wordprocessingml|msword/.test(x)));
  });
  it('корневой SW импортирует sw-extra.js и не растёт >200 строк', () => {
    assert.match(SW, /self\.importScripts\('\.\/sw-extra\.js'\)/);
    assert.ok(SW.split('\n').length <= 200, 'sw.js <= 200 строк');
    assert.doesNotMatch(SW, /addEventListener\('notificationclick'/);
  });
  it('sw-extra.js обрабатывает POST /a/share и кладёт файл в Cache Storage', async () => {
    const { listeners, store } = swSandbox();
    const fd = new FormData();
    fd.append('files', new File(['shared-test'], 'sample-share.png', { type: 'image/png' }));
    let captured = null;
    const event = {
      request: { method: 'POST', url: 'https://staging.app.armada.sx/a/share', formData: async () => fd },
      respondWith: (p) => { captured = p; },
    };
    listeners.fetch(event);
    assert.ok(captured, 'respondWith вызван');
    const res = await captured;
    assert.equal(res.status, 303);
    const location = res.headers.get('location') || '';
    assert.match(location, /\/a\/share\?shared=1$/);
    assert.equal(store.size, 1);
    const key = [...store.keys()][0];
    assert.match(key, /\/__armada_share__\//);
    const stored = store.get(key);
    assert.equal(stored.headers.get('Content-Type'), 'image/png');
    assert.equal(decodeURIComponent(stored.headers.get('X-File-Name')), 'sample-share.png');
    assert.equal(Buffer.from(await stored.arrayBuffer()).toString(), 'shared-test');
  });
  it('sw-extra.js: без файла — редирект с ошибкой, кэш не растёт', async () => {
    const { listeners, store } = swSandbox();
    const fd = new FormData();
    fd.append('title', 'просто ссылка');
    let captured = null;
    listeners.fetch({
      request: { method: 'POST', url: 'https://staging.app.armada.sx/a/share', formData: async () => fd },
      respondWith: (p) => { captured = p; },
    });
    const res = await captured;
    assert.equal(res.status, 303);
    assert.match(res.headers.get('location') || '', /\/a\/share\?share_error=1$/);
    assert.equal(store.size, 0);
  });
  it('sw-extra.js не перехватывает чужие запросы', () => {
    const { listeners } = swSandbox();
    let called = false;
    listeners.fetch({
      request: { method: 'GET', url: 'https://staging.app.armada.sx/a/share' },
      respondWith: () => { called = true; },
    });
    listeners.fetch({
      request: { method: 'POST', url: 'https://staging.app.armada.sx/other' },
      respondWith: () => { called = true; },
    });
    assert.equal(called, false);
  });
});

describe('Web Share Target: страница /a/share', () => {
  it('модуль забирает файлы из кэша, отправляет в intake API и открывает черновик', () => {
    assert.match(SHARE_PAGE, /armada-share-inbox-v1/);
    assert.match(SHARE_PAGE, /\/__armada_share__\//);
    assert.match(SHARE_PAGE, /docIntakeShareProcess/);
    assert.match(SHARE_PAGE, /docIntakeUpload\(upload\)/);
    assert.match(SHARE_PAGE, /docIntakeOpenDraft\(items\[items\.length - 1\]\)/);
    assert.match(SHARE_PAGE, /routeAdminAfterLogin/);
    assert.match(BOOT_TK, /doc-intake-share\.js/);
  });
});
