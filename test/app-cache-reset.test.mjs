import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(path.join(HERE, '..', rel), 'utf8');
const HARD = read('core/app/app-cache-reset.js');
const UI = read('core/app/app-cache-reset-ui.js');
const CAB = read('cabinets/driver-employee/blocks/driver-cabinet-part14-cabinet.js');
const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

function fakeEl(tag) {
  const listeners = {};
  const element = {
    tagName: String(tag).toUpperCase(), id: '', className: '', type: '', textContent: '', innerHTML: '',
    disabled: false, style: {}, attrs: {}, parentNode: null, children: [], listeners,
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); },
    click() { for (const fn of this.listeners.click || []) fn({ preventDefault() {} }); },
    insertBefore(child, ref) {
      const i = this.children.indexOf(ref);
      if (i >= 0) this.children.splice(i, 0, child); else this.children.push(child);
      child.parentNode = this;
    },
    appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
    querySelectorAll() { return []; },
  };
  return element;
}

function base(opts = {}) {
  const calls = { unregister: 0, deleted: [], reload: 0, order: [], store: 0 };
  const regs = opts.regs || [{
    unregister() { calls.unregister++; calls.order.push('unregister'); return Promise.resolve(true); },
  }];
  const sandbox = {
    console, setTimeout, clearTimeout, Promise, Date, String, Number, Math, RegExp, Error, Array,
    location: { pathname: opts.pathname || '/a/', reload() { calls.reload++; calls.order.push('reload'); } },
    localStorage: { clear() { calls.store++; }, removeItem() { calls.store++; } },
    sessionStorage: { clear() { calls.store++; }, removeItem() { calls.store++; } },
    document: opts.document || {
      readyState: 'loading', addEventListener() {},
      getElementById() { return null; }, querySelector() { return null; }, createElement(t) { return fakeEl(t); },
    },
    navigator: {},
  };
  if (opts.sw !== false) {
    sandbox.navigator.serviceWorker = {
      getRegistrations() {
        return opts.swError ? Promise.reject(new Error('sw')) : Promise.resolve(regs);
      },
    };
  }
  if (opts.caches !== false) {
    const keys = opts.keys || ['armada-shell-old', 'armada-other'];
    sandbox.caches = {
      keys() { return opts.cachesError ? Promise.reject(new Error('caches')) : Promise.resolve(keys.slice()); },
      delete(k) {
        if (opts.deleteError) return Promise.reject(new Error('delete'));
        calls.deleted.push(k); calls.order.push('delete:' + k); return Promise.resolve(true);
      },
    };
  }
  sandbox.window = sandbox;
  return { sandbox, calls };
}

function runHard(env) {
  vm.runInNewContext(HARD, env.sandbox, { filename: 'app-cache-reset.js' });
  return env;
}

function adminDoc() {
  const foot = fakeEl('div'); foot.className = 'admin-sidebar-foot';
  const exit = fakeEl('button'); exit.id = 'admin-exit'; foot.appendChild(exit);
  const document = {
    readyState: 'loading', addEventListener() {},
    createElement(tag) { return fakeEl(tag); },
    getElementById(id) {
      if (id === 'admin-exit') return exit;
      return foot.children.find((c) => c.id === id) || null;
    },
    querySelector(sel) { return sel === '.admin-sidebar-foot' ? foot : null; },
  };
  return { document, foot, exit };
}

test('armadaHardRefresh: снимает все SW, удаляет все кэши, перезагружает; сессию не трогает', async () => {
  const env = runHard(base());
  env.sandbox.armadaHardRefresh();
  await wait();
  assert.equal(env.calls.unregister, 1, 'unregister вызван');
  assert.deepEqual(env.calls.deleted, ['armada-shell-old', 'armada-other'], 'удалены все ключи кэшей');
  assert.equal(env.calls.reload, 1, 'reload вызван');
  assert.equal(env.calls.order[env.calls.order.length - 1], 'reload', 'reload после сброса');
  assert.equal(env.calls.store, 0, 'localStorage/sessionStorage не очищаются');
});

test('armadaHardRefresh: нет serviceWorker и caches — всё равно reload', async () => {
  const env = runHard(base({ sw: false, caches: false }));
  env.sandbox.armadaHardRefresh();
  await wait();
  assert.equal(env.calls.unregister, 0);
  assert.deepEqual(env.calls.deleted, []);
  assert.equal(env.calls.reload, 1, 'reload без SW/caches');
});

test('armadaHardRefresh: отказы API глотаются, reload всё равно вызывается', async () => {
  const env = runHard(base({
    swError: true, cachesError: true,
    regs: [{ unregister() { throw new Error('unregister'); } }],
  }));
  env.sandbox.armadaHardRefresh();
  await wait();
  assert.equal(env.calls.reload, 1, 'reload несмотря на ошибки');
});

test('/a: кнопка в меню рядом с «Выход», клик — сброс кэша и reload', async () => {
  const env = base({ pathname: '/a/' });
  const ui = adminDoc();
  env.sandbox.document = ui.document;
  runHard(env);
  vm.runInNewContext(UI, env.sandbox, { filename: 'app-cache-reset-ui.js' });
  env.sandbox.ArmadaCacheResetUI.injectAdminSidebar();
  const btn = ui.foot.children.find((c) => c.id === 'admin-cache-reset');
  assert.ok(btn, 'кнопка добавлена в .admin-sidebar-foot');
  assert.equal(btn.textContent, 'Сбросить кэш и обновить');
  assert.match(btn.className, /admin-nav-item/);
  assert.ok(ui.foot.children.indexOf(btn) < ui.foot.children.indexOf(ui.exit), 'кнопка перед «Выход»');
  btn.click();
  assert.equal(btn.disabled, true, 'кнопка заблокирована на время');
  assert.equal(btn.textContent, 'Обновляю…', 'показывает «Обновляю…»');
  await wait();
  assert.equal(env.calls.unregister, 1);
  assert.deepEqual(env.calls.deleted, ['armada-shell-old', 'armada-other']);
  assert.equal(env.calls.reload, 1);
});

test('/v: кнопка в «Профиле» под «Выход» есть и вызывает armadaHardRefresh', async () => {
  const env = base({ pathname: '/v/' });
  const root = fakeEl('div'); root.id = 'cabinet-list';
  const profileBtn = fakeEl('button'); profileBtn.id = 'profile-cache-reset';
  root.querySelectorAll = (sel) => String(sel).includes('profile-cache-reset') ? [profileBtn] : [];
  const exit = fakeEl('button'); exit.id = 'profile-exit';
  env.sandbox.$ = (id) => ({ 'cabinet-list': root, 'profile-exit': exit }[id] || null);
  Object.assign(env.sandbox, {
    DRIVER: 'Иван', DRIVER_COMPANY_ID: 'c1', APP_BUILD: 'test-build',
    state: { shifts: [] }, esc: (v) => String(v), fmt: (v) => String(v),
    openDriverPanel() {}, allOrders: () => [], orderBelongsToDriver: () => false,
    effectivePay: () => null, payDate: () => '', looksClosedOrder: () => false,
    driverSessionCompanyLabel: () => 'Фирма', findCompanyById: () => null,
    formatPhone: () => '', driverPhone: () => '', driverProfilePlate: () => '',
    findDriverRecord: () => null, formatPassportText: () => '', formatPassportIssuedText: () => '',
    driverNotifySupported: () => false,
  });
  runHard(env);
  vm.runInNewContext(UI, env.sandbox, { filename: 'app-cache-reset-ui.js' });
  vm.runInNewContext(CAB, env.sandbox, { filename: 'driver-cabinet-part14-cabinet.js' });
  env.sandbox.showCabinet();
  assert.match(root.innerHTML, /id="profile-cache-reset"/, 'кнопка есть в профиле');
  assert.match(root.innerHTML, /Сбросить кэш и обновить/);
  assert.match(root.innerHTML, /color:#17181B/, 'тёмный текст на белой кнопке (тема водителя)');
  profileBtn.click();
  await wait();
  assert.equal(env.calls.unregister, 1);
  assert.deepEqual(env.calls.deleted, ['armada-shell-old', 'armada-other']);
  assert.equal(env.calls.reload, 1);
});

test('модули зарегистрированы в APP_CORE_PARTS до pull-to-refresh', () => {
  const boot = read('boot-loader.js');
  assert.match(boot, /'core\/app\/app-cache-reset\.js'/);
  assert.match(boot, /'core\/app\/app-cache-reset-ui\.js'/);
  assert.ok(boot.indexOf("'core/app/app-cache-reset.js'") < boot.indexOf("'core/app/app-pull-refresh.js'"));
  assert.ok(boot.indexOf("'core/app/app-cache-reset-ui.js'") < boot.indexOf("'core/app/app-pull-refresh.js'"));
  assert.ok(HARD.split('\n').length <= 200, 'app-cache-reset.js ≤ 200 строк');
  assert.ok(UI.split('\n').length <= 200, 'app-cache-reset-ui.js ≤ 200 строк');
});
