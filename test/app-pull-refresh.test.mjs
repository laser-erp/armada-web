import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(path.join(HERE, '..', 'core', 'app', 'app-pull-refresh.js'), 'utf8');
const HARD_SRC = readFileSync(path.join(HERE, '..', 'core', 'app', 'app-cache-reset.js'), 'utf8');

function el(tag) {
  return {
    tagName: tag, id: '', style: {}, innerHTML: '', textContent: '', attrs: {}, children: [],
    classList: {
      _s: new Set(),
      add(...v) { for (const x of v) this._s.add(x); },
      remove(...v) { for (const x of v) this._s.delete(x); },
      contains(v) { return this._s.has(v); },
    },
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); return c; },
    getBoundingClientRect() { return this._rect || { top: 0, bottom: 0, height: 0 }; },
    getClientRects() { return []; },
  };
}

function makeEnv(opts = {}) {
  const listeners = {}, options = {}, created = [], calls = { update: 0, unregister: 0, deleted: [], reload: 0, order: [] };
  const head = el('head'), body = el('body'), root = el('html');
  const document = {
    head, body, documentElement: root,
    scrollingElement: { scrollTop: opts.scrollTop || 0 },
    createElement: (tag) => { const e = el(tag); created.push(e); return e; },
    addEventListener: (type, fn, o) => { (listeners[type] ||= []).push(fn); options[type] = o; },
    querySelector: () => null,
    querySelectorAll: (sel) => (String(sel).includes('.admin-content') ? (opts.scrollers || []) : []),
  };
  const reg = {
    installing: null, waiting: null,
    update() { calls.update++; calls.order.push('update'); return Promise.resolve(); },
    unregister() { calls.unregister++; calls.order.push('unregister'); return Promise.resolve(true); },
  };
  const sw = { getRegistrations: () => Promise.resolve([reg]) };
  const cacheKeys = opts.cacheKeys || ['armada-shell-old', 'armada-other'];
  const caches = {
    keys: () => Promise.resolve(cacheKeys.slice()),
    delete: (k) => { calls.deleted.push(k); calls.order.push('delete:' + k); return Promise.resolve(true); },
  };
  const sandbox = {
    document, console, setTimeout, clearTimeout, Promise, Date, String, Number, Math, RegExp, Error, caches,
    navigator: {
      standalone: !!opts.iosStandalone,
      maxTouchPoints: opts.touch === false ? 0 : 1,
      serviceWorker: opts.sw === false ? undefined : sw,
    },
    location: {
      pathname: opts.pathname || '/a/',
      reload() { calls.reload++; calls.order.push('reload'); },
    },
    scrollY: opts.windowScroll || 0,
    matchMedia: (q) => ({ matches: !!opts.standalone && String(q).includes('standalone') }),
  };
  sandbox.window = sandbox;
  if (opts.touch !== false) sandbox.ontouchstart = null;
  vm.runInNewContext(HARD_SRC, sandbox, { filename: 'app-cache-reset.js' });
  vm.runInNewContext(SRC, sandbox, { filename: 'app-pull-refresh.js' });
  return { listeners, options, created, calls, document };
}

function indicatorOf(env) { return env.created.find((e) => e.id === 'armada-pull-refresh'); }

function touch(env, type, x, y, target) {
  const ev = {
    target: target || env.document.body,
    touches: [{ clientX: x, clientY: y }],
    changedTouches: [{ clientX: x, clientY: y }],
    prevented: 0,
    preventDefault() { this.prevented++; },
  };
  (env.listeners[type] || []).forEach((fn) => fn(ev));
  return ev;
}

test('standalone + вертикальный жест: индикатор «Обновление…», unregister SW, удаление кэшей, reload', async () => {
  const env = makeEnv({ standalone: true });
  assert.ok(env.listeners.touchmove, 'touchmove слушатель установлен');
  assert.equal(env.options.touchmove.passive, false, 'touchmove passive:false');
  touch(env, 'touchstart', 100, 100);
  const mv = touch(env, 'touchmove', 100, 190);
  assert.equal(mv.prevented, 1, 'preventDefault только при pull');
  const ind = indicatorOf(env);
  assert.ok(ind && ind.classList.contains('armada-pr-show'), 'индикатор показан');
  assert.match(ind.innerHTML, /Обновление…/);
  touch(env, 'touchend', 100, 190);
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(env.calls.unregister, 1, 'service worker снят');
  assert.deepEqual(env.calls.deleted, ['armada-shell-old', 'armada-other'], 'удалены все кэши');
  assert.equal(env.calls.update, 0, 'старый путь reg.update не используется');
  assert.equal(env.calls.reload, 1, 'location.reload вызван');
  assert.equal(env.calls.order[env.calls.order.length - 1], 'reload', 'reload после сброса');
});

test('браузер на телефоне (не standalone): свайп тоже обновляет', async () => {
  const env = makeEnv({ standalone: false });
  assert.ok(env.listeners.touchmove, 'в браузере на телефоне слушатель установлен');
  touch(env, 'touchstart', 100, 100);
  const mv = touch(env, 'touchmove', 100, 190);
  assert.equal(mv.prevented, 1, 'preventDefault только при pull');
  touch(env, 'touchend', 100, 190);
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(env.calls.unregister, 1, 'service worker снят');
  assert.equal(env.calls.reload, 1, 'location.reload вызван');
});

test('малое натяжение (<70px): индикатор гаснет, reload нет', async () => {
  const env = makeEnv({ standalone: true });
  touch(env, 'touchstart', 100, 100);
  touch(env, 'touchmove', 100, 135);
  const ind = indicatorOf(env);
  assert.ok(ind && ind.classList.contains('armada-pr-show'), 'индикатор показан при потягивании');
  touch(env, 'touchend', 100, 135);
  assert.ok(!ind.classList.contains('armada-pr-show'), 'индикатор скрыт');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(env.calls.update, 0);
  assert.equal(env.calls.reload, 0);
});

test('scrollTop>0 (окно и внутренний скролл — предок точки касания): нет перехвата', () => {
  const innerScroller = { scrollTop: 300, scrollHeight: 1200, clientHeight: 400, getClientRects: () => [1] };
  const env = makeEnv({ standalone: true, scrollers: [innerScroller] });
  const inside = { closest: () => null, parentNode: innerScroller };
  touch(env, 'touchstart', 100, 100, inside);
  const mv = touch(env, 'touchmove', 100, 190, inside);
  assert.equal(mv.prevented, 0, 'нет preventDefault');
  assert.equal(indicatorOf(env), undefined, 'индикатор не создан');
  touch(env, 'touchend', 100, 190, inside);
  assert.equal(env.calls.reload, 0);
  const env2 = makeEnv({ standalone: true, scrollTop: 120 });
  touch(env2, 'touchstart', 100, 100);
  const mv2 = touch(env2, 'touchmove', 100, 190);
  assert.equal(mv2.prevented, 0, 'окно прокручено — нет перехвата');
  assert.equal(env2.calls.reload, 0);
});

test('горизонтальный жест: не перехватывается', () => {
  const env = makeEnv({ standalone: true });
  touch(env, 'touchstart', 100, 100);
  const mv = touch(env, 'touchmove', 190, 110);
  assert.equal(mv.prevented, 0);
  assert.equal(indicatorOf(env), undefined);
  touch(env, 'touchend', 190, 110);
  assert.equal(env.calls.update, 0);
  assert.equal(env.calls.reload, 0);
});

test('iOS standalone включает; десктоп без touch и чужой маршрут — нет', () => {
  assert.ok(makeEnv({ iosStandalone: true }).listeners.touchmove, 'iOS: navigator.standalone===true');
  assert.equal(makeEnv({ standalone: true, touch: false }).listeners.touchmove, undefined, 'десктоп без touch');
  assert.equal(makeEnv({ standalone: true, pathname: '/o/' }).listeners.touchmove, undefined, 'маршрут /o');
});

test('модуль ≤200 строк и зарегистрирован в boot-loader', () => {
  assert.ok(SRC.split('\n').length <= 200, 'app-pull-refresh.js ≤ 200 строк');
  const boot = readFileSync(path.join(HERE, '..', 'boot-loader.js'), 'utf8');
  assert.match(boot, /'core\/app\/app-pull-refresh\.js'/, 'модуль в APP_CORE_PARTS');
});

test('pointercancel (iOS overscroll) не отменяет touch-жест', async () => {
  const env = makeEnv({ standalone: false });
  touch(env, 'touchstart', 100, 100);
  (env.listeners.pointercancel || []).forEach((fn) => fn({ pointerType: 'touch' }));
  touch(env, 'touchmove', 100, 190);
  touch(env, 'touchend', 100, 190);
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(env.calls.reload, 1, 'жест доведён до обновления');
});
