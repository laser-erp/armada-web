import { srcWithModules } from './src-with-modules.mjs';
/**
 * Живые роли: видимая вкладка — опрос ≤20 с (21.10 ace6a035: 12→20 с, нагрузка staging; живые события — SSE), ETag 304 без тела, при смене — pull.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  chainFetchHandlers,
  jsonResponse,
} from './armada-test-fetch.mjs';
import { loadOrderSaveSandbox } from './order-save-409-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const storeSrc = srcWithModules('store.js'); // фаза 7.4: функции — в core/store

test('AUTO_SYNC_VISIBLE_MS в диапазоне 10–20 с (одна константа)', () => {
  const m = storeSrc.match(/const AUTO_SYNC_VISIBLE_MS=(\d+)\*1000/);
  assert.ok(m, 'AUTO_SYNC_VISIBLE_MS');
  const sec = Number(m[1]);
  assert.ok(sec >= 10 && sec <= 20, `интервал ${sec} с`);
});

function etagHeaders(etag) {
  return {
    get(name) {
      if (String(name).toLowerCase() === 'etag') return etag;
      return null;
    },
  };
}

function adminJwt(spaceId = 'sp1') {
  const payload = Buffer.from(JSON.stringify({ role: 'admin', spaceId, exp: 9999999999 })).toString('base64');
  return `hdr.${payload}.sig`;
}

test('логист: новая заявка после ETag-304 в пределах одного интервала опроса', async () => {
  let serverEpoch = 5;
  let etag = 'W/"armada-state-test-5"';
  const newOrderId = 'order-fast-poll-1';

  const stateHandler = async (url, init) => {
    const u = String(url);
    if (!u.includes('/state')) return undefined;
    const headers = (init && init.headers) || {};
    const inm = headers['If-None-Match'] || headers['if-none-match'];
    if (inm && inm === etag && serverEpoch === 5) {
      return {
        ok: false,
        status: 304,
        headers: etagHeaders(etag),
        json: async () => ({}),
      };
    }
    const payload = {
      dataEpoch: serverEpoch,
      orders: serverEpoch > 5
        ? [{ id: newOrderId, spaceId: 'sp1', status: 'new', createdAt: new Date().toISOString() }]
        : [],
      spaces: [{ id: 'sp1', name: 'Тест' }],
      admins: [{ id: 'a1', name: 'L', pin: '', spaceId: 'sp1' }],
      companies: [],
      drivers: [],
      vehicles: [],
      shifts: [],
    };
    etag = `W/"armada-state-test-${serverEpoch}"`;
    return {
      ok: true,
      status: 200,
      headers: etagHeaders(etag),
      json: async () => ({
        recordId: 'rec-test',
        payload,
        dataEpoch: serverEpoch,
      }),
    };
  };

  const loginHandler = async (url) => {
    if (String(url).includes('/auth/login')) {
      return jsonResponse(200, { token: 'tok-test' });
    }
    return undefined;
  };

  const sb = loadOrderSaveSandbox(chainFetchHandlers(loginHandler, stateHandler));
  sb.API_BASE = 'http://127.0.0.1:8787';
  sb.pbRecordId = 'rec-test';
  sb.state.dataEpoch = 5;
  sb.state.orders = [];
  sb.state.spaces = [{ id: 'sp1', name: 'Тест' }];
  sb.currentAdmin = { id: 'a1', name: 'L', isSuper: false, spaceId: 'sp1' };
  sb.localStorage.setItem('armada_api_token_v1', adminJwt('sp1'));
  sb.localStorage.setItem('ARMADA_STATE_ETAG', etag);

  const intervalMs = sb.autoSyncIntervalMs();
  assert.ok(intervalMs <= 20000, `интервал опроса ${intervalMs} мс`);

  const t0 = Date.now();
  const unchanged = await sb.pullRemoteUpdates('poll');
  assert.equal(unchanged, false, '304 — без merge');

  serverEpoch = 6;
  const seen = await sb.pullRemoteUpdates('poll');
  assert.equal(seen, true);
  assert.ok((sb.state.orders || []).some((o) => o.id === newOrderId), 'заявка в state');
  const elapsed = Date.now() - t0;
  assert.ok(elapsed <= 20000, `видимость заявки ${elapsed} мс (лимит 20 с)`);
});

test('429 на GET /state — backoff увеличивается', async () => {
  let stateCalls = 0;
  const stateHandler = async (url) => {
    if (String(url).includes('/state')) {
      stateCalls += 1;
      return {
        ok: false,
        status: 429,
        headers: { get: () => null },
        json: async () => ({ error: 'rate_limited' }),
      };
    }
    return undefined;
  };
  const loginHandler = async (url) => {
    if (String(url).includes('/auth/login')) return jsonResponse(200, { token: 't' });
    return undefined;
  };
  const sb = loadOrderSaveSandbox(chainFetchHandlers(loginHandler, stateHandler));
  sb.API_BASE = 'http://127.0.0.1:8787';
  sb.pbRecordId = 'rec-test';
  sb.state.dataEpoch = 1;
  sb.currentAdmin = { id: 'a1', spaceId: 'sp1' };
  sb.location.pathname = '/z/';
  sb.currentCustomer = { companyId: 'co1', name: 'Заказчик' };

  await sb.pullRemoteUpdates('poll');
  assert.equal(stateCalls, 1);
  stateCalls = 0;
  await sb.pullRemoteUpdates('poll');
  assert.equal(stateCalls, 0, 'backoff — без повторного GET /state');
});
