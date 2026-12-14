import { withMovedParts } from './app-core-parts.mjs';
/**
 * Загрузка скриптов / (хаб ролей) в порядке boot-loader.js shellScripts(), else branch.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { shellRouteFiles } from './boot-shell-harness.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WP = path.join(ROOT, 'web-preview');

/** Блоки кабинета заказчика — как CUSTOMER_CABINET_BLOCKS в boot-loader.js */
export function customerCabinetBlockPaths() {
  const bootSrc = readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
  const m = bootSrc.match(/var CUSTOMER_CABINET_BLOCKS = \[([\s\S]*?)\];/);
  if (!m) throw new Error('CUSTOMER_CABINET_BLOCKS missing in boot-loader.js');
  return [...m[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]);
}

export function readCustomerCabinetSource() {
  return customerCabinetBlockPaths()
    .map((f) => readFileSync(path.join(WP, f), 'utf8'))
    .join('');
}

function injectCustomerCabinetBeforeStub(files) {
  const ci = files.indexOf('customer.js');
  if (ci < 0) return files;
  const insert = customerCabinetBlockPaths().filter((p) => files.indexOf(p) < 0);
  if (!insert.length) return files;
  return files.slice(0, ci).concat(insert, files.slice(ci));
}

function domEl(id = '') {
  return {
    id,
    style: { display: '' },
    value: '',
    textContent: '',
    hidden: false,
    innerHTML: '',
    dataset: {},
    classList: {
      add() {},
      remove() {},
      contains: () => false,
      toggle() {},
    },
    appendChild() {},
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    onclick: null,
    onchange: null,
    oninput: null,
    onblur: null,
    onkeydown: null,
    querySelector: () => null,
    querySelectorAll: () => [],
    contains: () => false,
  };
}

/** Список файлов для pathname / — hub из boot-hub.js (без injectCoreModules). */
export function customerRouteScriptBundle() {
  const bootSrc = readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
  const raw = shellRouteFiles('hub');
  const head = ['store.js', 'billing.js'];
  const fromHub = raw.filter((f) => !head.includes(f) && f !== 'vehicle-podbor.js' && f !== 'app.js');
  const tail = ['vehicle-podbor.js', 'app.js'];
  const build = bootSrc.includes("files.unshift('armada-build.js')");
  let files = [...head, ...fromHub, ...tail];
  if (build && !files.includes('armada-build.js')) files.unshift('armada-build.js');
  // как boot-loader injectLogistBlocksBeforeAdmin: блоки логиста/кабинета ТК — перед admin.js (фаза 7.4)
  const m = bootSrc.match(/var LOGIST_INBOX = \[([\s\S]*?)\];/);
  const ai = files.indexOf('admin.js');
  if (m && ai >= 0) {
    const logist = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).filter((f) => !files.includes(f));
    files = [...files.slice(0, ai), ...logist, ...files.slice(ai)];
  }
  return withMovedParts(injectCustomerCabinetBeforeStub(files)); // фаза 7.4
}

export function createCustomerBootSandbox(overrides = {}) {
  const els = new Map();
  const ev = { addEventListener() {}, removeEventListener() {} };
  const sandbox = {
    console,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Date,
    Set,
    Map,
    Promise,
    RegExp,
    Error,
    URLSearchParams: globalThis.URLSearchParams,
    parseInt,
    parseFloat,
    isNaN,
    Infinity,
    structuredClone: (o) => JSON.parse(JSON.stringify(o)),
    localStorage: {
      _: {},
      getItem(k) {
        return this._[k] ?? null;
      },
      setItem(k, v) {
        this._[k] = String(v);
      },
      removeItem(k) {
        delete this._[k];
      },
    },
    sessionStorage: {
      _: {},
      getItem(k) {
        return this._[k] ?? null;
      },
      setItem(k, v) {
        this._[k] = String(v);
      },
      removeItem(k) {
        delete this._[k];
      },
    },
    document: {
      ...ev,
      querySelector: () => null,
      getElementById: (id) => els.get(id) || domEl(id),
      createElement: domEl,
      querySelectorAll: () => [],
      body: domEl(),
      documentElement: domEl(),
    },
    location: {
      href: 'http://localhost/',
      pathname: '/',
      origin: 'http://localhost',
      hostname: 'localhost',
      search: '',
      assign() {},
      replace() {},
    },
    navigator: { userAgent: 'node' },
    history: { pushState() {}, replaceState() {} },
    matchMedia: () => ({ matches: false }),
    alert: () => {},
    ...ev,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    fetch: async () => ({ ok: false, json: async () => ({}) }),
    AbortController: class {
      constructor() {
        this.signal = { aborted: false };
      }
      abort() {
        this.signal.aborted = true;
      }
    },
    atob: (s) => Buffer.from(s, 'base64').toString(),
    btoa: (s) => Buffer.from(s).toString('base64'),
    crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000099' },
    uuid: () => '00000000-0000-4000-8000-000000000088',
    HTMLElement() {},
    persistTimer: null,
    inferTripMode: () => 'city',
    tripModeLabel: (m) => String(m || ''),
    bodyTypeLabel: () => '',
    ...overrides,
  };
  sandbox.$ = (id) => {
    if (!els.has(id)) els.set(id, domEl(id));
    return els.get(id);
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  return sandbox;
}

/**
 * @param {string} stopAfter — имя файла, после которого остановиться (включительно)
 */
export function loadCustomerBootScripts(stopAfter, sandbox = createCustomerBootSandbox()) {
  const bundle = customerRouteScriptBundle();
  const stopIdx = bundle.indexOf(stopAfter);
  if (stopIdx < 0) throw new Error(`stopAfter ${stopAfter} not in bundle`);
  const toLoad = bundle.slice(0, stopIdx + 1);
  for (const f of toLoad) {
    let src = readFileSync(path.join(WP, f), 'utf8');
    if (/store-head-\d+\.js$/.test(f)) src = src.replace('const state={', 'var state = globalThis.__armadaState = {'); // 7.4 пачка 33: начало store.js
    if (f === 'store.js') {
      src = src.replace('const state={', 'var state = globalThis.__armadaState = {');
    }
    if (f === 'customer.js' || f.endsWith('customer-portal-part15.js')) {
      src = src.replace(/\nwireCustomerPortal\(\);\s*\n/, '\n');
    }
    vm.runInNewContext(src, sandbox, { filename: f });
  }
  sandbox.state = sandbox.__armadaState || sandbox.state;
  return { sandbox, loaded: toLoad };
}
