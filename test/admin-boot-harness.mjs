/**
 * Загрузка скриптов /a/ в порядке boot-loader.js (shellScripts, isA).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  runAuthApiModuleInSandbox,
  runCoreBeforeAppInSandbox,
  runSyncModulesInSandbox,
} from './armada-test-fetch.mjs';
import { shellRouteFiles } from './boot-shell-harness.mjs';
import { realBootFiles } from './real-boot-files.mjs';
import { MOVED_PARTS } from './app-core-parts.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WP = path.join(ROOT, 'web-preview');

function domEl(id = '') {
  return {
    id,
    dataset: {},
    style: { display: '' },
    value: '',
    textContent: '',
    hidden: false,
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
    querySelector: () => null,
    querySelectorAll: () => [],
  };
}

/** Список файлов для pathname /a/ — как строит boot-loader.js (02.11: с ядром core/ и блоками кабинетов). */
export function adminRouteScriptBundle() {
  const themeParts = (MOVED_PARTS.find((x) => x[0] === 'themes.js') || [null, []])[1]; // 7.4 пачка 31: части themes.js — тоже без них
  return realBootFiles('/a/').filter((f) => f !== 'themes.js' && !themeParts.includes(f));
}

export function createAdminBootSandbox(overrides = {}) {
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
      href: 'http://localhost/a/',
      pathname: '/a/',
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
/** 02.11: после разделения кода функции админки — в файлах кабинета ТК после admin.js; «до app.js» = всё до app.js. */
export function lastScriptBeforeApp() {
  const b = adminRouteScriptBundle();
  return b[b.indexOf('app.js') - 1];
}

export function loadAdminBootScripts(stopAfter, sandbox = createAdminBootSandbox()) {
  const bundle = adminRouteScriptBundle();
  const stopIdx = bundle.indexOf(stopAfter);
  if (stopIdx < 0) throw new Error(`stopAfter ${stopAfter} not in bundle`);
  const toLoad = bundle.slice(0, stopIdx + 1);
  for (const f of toLoad) {
    let src = readFileSync(path.join(WP, f), 'utf8');
    if (/store-head-\d+\.js$/.test(f)) src = src.replace('const state={', 'var state = globalThis.__armadaState = {'); // 7.4 пачка 33: начало store.js
    if (f === 'store.js') {
      src = src.replace('const state={', 'var state = globalThis.__armadaState = {');
      vm.runInNewContext(src, sandbox, { filename: f });
      continue;
    }
    // ядро (core/sync, core/session, core/tenant-guards…) — уже в списке boot-loader (02.11)
    if (f === 'app.js') {
      const bootMarker = '// Сессию на /a/ /v/ /z/ восстанавливает boot()';
      const bootAt = src.indexOf(bootMarker);
      if (bootAt > 0) src = src.slice(0, bootAt).trimEnd();
    }
    vm.runInNewContext(src, sandbox, { filename: f });
  }
  sandbox.state = sandbox.__armadaState || sandbox.state;
  return { sandbox, loaded: toLoad };
}
