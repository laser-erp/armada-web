import { loadStoreParts } from './app-core-parts.mjs';
/**
 * Локальные web-preview тесты: не ходить на прод/staging, только localhost-моки.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const __dir = path.dirname(fileURLToPath(import.meta.url));

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export function fetchUrlString(url) {
  if (typeof url === 'string') return url;
  if (url && typeof url === 'object' && url.url) return String(url.url);
  return String(url);
}

export function isLocalhostFetchUrl(url) {
  try {
    const parsed = new URL(fetchUrlString(url));
    return LOCAL_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

/** Запрет сети вне localhost (process + песочницы). */
export function guardFetch(fetchImpl) {
  const impl = fetchImpl || defaultLocalMockFetch;
  return async function guardedFetch(url, init) {
    const s = fetchUrlString(url);
    if (!isLocalhostFetchUrl(s)) {
      throw new Error(`ARMADA_TEST: fetch к не-localhost запрещён: ${s}`);
    }
    return impl(url, init);
  };
}

export function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function parseShiftFromBody(init) {
  try {
    const raw = init && init.body ? init.body : '{}';
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return parsed.shift || parsed;
  } catch {
    return { id: 'sh-mock' };
  }
}

/** POST/PATCH /shifts — как в driver-token-sync.test.mjs */
export function handleDriverShiftFetch(url, init) {
  const u = fetchUrlString(url);
  const method = String((init && init.method) || 'GET').toUpperCase();
  if (!u.includes('/shifts')) return undefined;
  const shift = parseShiftFromBody(init);
  if (method === 'POST') {
    return jsonResponse(200, { rev: 1, dataEpoch: 2, shift });
  }
  if (method === 'PATCH') {
    return jsonResponse(200, { rev: 2, dataEpoch: 3, shift });
  }
  return jsonResponse(404, { error: 'unmocked_shifts_method' });
}

export function chainFetchHandlers(...handlers) {
  const list = handlers.filter(Boolean);
  return guardFetch(async (url, init) => {
    for (const fn of list) {
      const r = await fn(url, init);
      if (r !== undefined) return r;
    }
    return jsonResponse(404, { error: 'unmocked', url: fetchUrlString(url) });
  });
}

export async function defaultLocalMockFetch(url, init) {
  const shift = handleDriverShiftFetch(url, init);
  if (shift) return shift;
  return jsonResponse(404, { error: 'unmocked', url: fetchUrlString(url) });
}

export function installGlobalFetchGuard() {
  if (globalThis.__armadaFetchGuardInstalled) return;
  globalThis.__armadaFetchGuardInstalled = true;
  const native = globalThis.fetch.bind(globalThis);
  globalThis.fetch = guardFetch(native);
}

if (process.env.BATCH6_STRICT === '1') {
  installGlobalFetchGuard();
}

/** PB_BASE в store.js на localhost, не app.armada.sx */
export function patchStoreSrcForNodeTests(storeSrc) {
  let src = storeSrc.replace('const state={', 'var state = globalThis.__armadaState = {');
  src = src.replace(
    /const PB_BASE=\(function\(\)\{[\s\S]*?\}\)\(\);/,
    "const PB_BASE='http://127.0.0.1:9';",
  );
  return src;
}

export function readPatchedStoreSrc() {
  const wp = path.join(__dir, '..');
  return patchStoreSrcForNodeTests(movedFullSource('store.js'));
}

/** После store.js: persist/push/pull → core/sync (как boot-loader). */
export function runSyncModulesInSandbox(sandbox) {
  const wp = path.join(__dir, '..');
  // 7.1: события ядра — до sync-core (как boot-loader SYNC_CORE)
  for (const rel of ['core/core-events.js', 'core/sync/sync-core.js', 'core/sync/sync-entity.js']) {
    const file = path.join(wp, rel);
    vm.runInNewContext(movedFullSource(rel), sandbox, { filename: path.basename(rel) }); // фаза 7.4: части + остаток
  }
}

/** Перед app.js: tenant + order core (как boot-loader). */
export function runCoreBeforeAppInSandbox(sandbox) {
  const wp = path.join(__dir, '..');
  for (const rel of [
    'core/tenant-guards.js',
    'core/order/order-model.js',
    'core/order/order-calc-status.js', 'core/order/order-day-revenue.js',
    'core/order/order-final-price.js',
    'core/order/order-guards.js',
    'core/order/order-portal-api.js',
  ]) {
    vm.runInNewContext(movedFullSource(rel), sandbox, { filename: path.basename(rel) }); // фаза 7.4: части + остаток
  }
}

/** @deprecated use runCoreBeforeAppInSandbox */
export function runTenantGuardsInSandbox(sandbox) {
  runCoreBeforeAppInSandbox(sandbox);
}

/** store.js + sync + auth-api — порядок как в boot-loader после store. */
export function runStoreStackInSandbox(sandbox) {
  loadStoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/store до store.js
  vm.runInNewContext(readPatchedStoreSrc(), sandbox, { filename: 'store.js' });
  sandbox.state = sandbox.__armadaState || sandbox.globalThis.__armadaState;
  runSyncModulesInSandbox(sandbox);
  runAuthApiModuleInSandbox(sandbox);
}

/** После store.js: ensureArmadaApiToken и verify-* живут в core/session/auth-api.js */
export function runAuthApiModuleInSandbox(sandbox) {
  const wp = path.join(__dir, '..');
  vm.runInNewContext(movedFullSource('core/session/auth-api.js'), sandbox, {
    filename: 'auth-api.js',
  });
}
