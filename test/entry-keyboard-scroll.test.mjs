/**
 * Евгений 28.12.2026: mobile focus-scroll — поле не прячется под клавиатурой.
 * Модуль core/auth/entry-keyboard-scroll.js: visualViewport resize/scroll + фокус, задержки 150–250 мс.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(WP, f), 'utf8');

function loadKeyboard() {
  const docListeners = {};
  const vvListeners = {};
  const doc = {
    readyState: 'complete',
    activeElement: null,
    __armadaKbScroll: false,
    addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
  };
  const vv = {
    offsetTop: 0,
    height: 844,
    addEventListener(type, fn) { (vvListeners[type] ||= []).push(fn); },
  };
  const timers = new Map();
  let nextId = 1;
  const sandbox = {
    console, document: doc, visualViewport: vv, innerHeight: 844, scrollY: 0,
    setTimeout(fn, ms) { const id = nextId++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    scrollBy(x, y) { (sandbox.scrolls ||= []).push([x, y]); },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('core/auth/entry-keyboard-scroll.js'), sandbox, { filename: 'entry-keyboard-scroll.js' });
  return {
    doc, vv, docListeners, vvListeners, sandbox, timers,
    api: sandbox.ArmadaEntryKeyboardScroll,
    runTimers() {
      const list = [...timers.values()];
      timers.clear();
      for (const t of list) t.fn();
    },
  };
}

test('focus-scroll: visualViewport-границы и дельта для поля под клавиатурой', () => {
  const t = loadKeyboard();
  const api = t.api;
  assert.ok(api && typeof api.ensureVisible === 'function', 'модуль экспортирует ensureVisible');
  const vvBounds = api.visibleBounds({ visualViewport: { offsetTop: 10, height: 300 } });
  assert.equal(vvBounds.top, 10);
  assert.equal(vvBounds.bottom, 310);
  const winBounds = api.visibleBounds({ scrollY: 50, innerHeight: 400 });
  assert.equal(winBounds.top, 50);
  assert.equal(winBounds.bottom, 450);
  assert.equal(api.deltaFor({ top: 350, bottom: 390 }, { top: 0, bottom: 300 }, 16), 106);
  assert.equal(api.deltaFor({ top: 0, bottom: 40 }, { top: 100, bottom: 500 }, 16), -116);
  assert.equal(api.deltaFor({ top: 100, bottom: 140 }, { top: 0, bottom: 300 }, 16), 0);
  assert.equal(api.isField({ nodeType: 1, tagName: 'INPUT' }), true);
  assert.equal(api.isField({ nodeType: 1, tagName: 'DIV' }), false);
  assert.equal(api.isField(null), false);
});

test('focus-scroll: фокус на поле в .auth-panel и resize visualViewport прокручивают его', () => {
  const t = loadKeyboard();
  assert.ok(t.docListeners.focusin && t.docListeners.focusin.length === 1, 'focusin обработчик');
  assert.ok(t.docListeners.focusout && t.docListeners.focusout.length === 1, 'focusout обработчик');
  assert.ok(t.vvListeners.resize && t.vvListeners.resize.length === 1, 'visualViewport resize');
  assert.ok(t.vvListeners.scroll && t.vvListeners.scroll.length === 1, 'visualViewport scroll');

  const field = {
    nodeType: 1, tagName: 'INPUT', isConnected: true,
    closest(sel) { return sel.includes('.auth-panel') ? {} : null; },
    getBoundingClientRect() { return { top: 700, bottom: 740 }; },
  };
  t.doc.activeElement = field;
  t.vv.height = 300;
  t.docListeners.focusin[0]({ target: field });
  const focusTimer = [...t.timers.values()][0];
  assert.ok(focusTimer && focusTimer.ms >= 150 && focusTimer.ms <= 250, 'задержка фокуса 150–250 мс');
  t.runTimers();
  assert.deepEqual(t.sandbox.scrolls, [[0, 456]], 'поле прокручено над клавиатурой');

  t.sandbox.scrolls = [];
  t.vv.height = 200;
  t.vvListeners.resize[0]();
  const resizeTimer = [...t.timers.values()][0];
  assert.ok(resizeTimer && resizeTimer.ms >= 150 && resizeTimer.ms <= 250, 'задержка resize 150–250 мс');
  t.runTimers();
  assert.deepEqual(t.sandbox.scrolls, [[0, 556]], 'resize visualViewport снова поднимает поле');
});

test('focus-scroll: поля вне .auth-panel/data-kb-scroll не трогает', () => {
  const t = loadKeyboard();
  const field = {
    nodeType: 1, tagName: 'INPUT', isConnected: true,
    closest() { return null; },
    getBoundingClientRect() { return { top: 700, bottom: 740 }; },
  };
  t.doc.activeElement = field;
  t.vv.height = 300;
  t.docListeners.focusin[0]({ target: field });
  assert.equal(t.timers.size, 0, 'чужой экран не получает обработчик');
});

test('модуль подключён в общий shell (после store.js) и на pin-reset', () => {
  const boot = read('cabinets/boot/boot-shell-base.js');
  const moduleIdx = boot.indexOf('core/auth/entry-keyboard-scroll.js');
  assert.ok(moduleIdx > 0, 'shell подключает entry-keyboard-scroll.js');
  assert.ok(moduleIdx > boot.indexOf("'store.js'"), 'после store.js (спец-загрузка сессии не ломается)');
  assert.ok(moduleIdx < boot.indexOf('app.js'), 'до app.js');
  const reset = read('pin-reset.html');
  assert.match(reset, /core\/auth\/entry-keyboard-scroll\.js/, 'pin-reset подключает обработчик');
  assert.match(reset, /class="pr-wrap" data-kb-scroll/, 'pin-reset в области прокрутки');
  assert.match(reset, /id="pr-pin"[^>]*type="text"[^>]*class="pr-pin-masked"[^>]*autocomplete="off"/, 'новый PIN без password-autofill');
});
