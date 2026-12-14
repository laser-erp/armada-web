// БАГИ №178: биржа «Взять» — без отменённых, без номера, с заглушками адресов, с подачей раньше вчерашнего дня.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = { state: { orders: [] }, console, Date, formatPhone: (x) => x };
vm.createContext(sb);
vm.runInContext(readFileSync(path.join(WP, 'core/app/app-migrate-companies.js'), 'utf8'), sb);
vm.runInContext(readFileSync(path.join(WP, 'core/app/app-migrate-companies-b.js'), 'utf8'), sb);
const NOW = Date.parse('2026-11-09T10:00:00+03:00');
const base = { onExchange: true, closedAt: null, startOdometer: null, sequentialNumber: 999893351, loading: 'СПб, пр. Большевиков 52 к9', unloading: 'СПб, пр. Энгельса' };

test('№178: полная заявка с подачей сегодня — на бирже', () => {
  assert.equal(sb.exchangeOrderTakeable({ ...base, vehicleAt: '2026-11-09T09:00:00+03:00' }, NOW), true);
  assert.equal(sb.exchangeOrderTakeable({ ...base }, NOW), true, 'без даты подачи — не прячем');
});
test('№178: подача вчера — ещё видна, позавчера и раньше — нет', () => {
  assert.equal(sb.exchangeOrderTakeable({ ...base, vehicleAt: '2026-11-08T09:00:00+03:00' }, NOW), true);
  assert.equal(sb.exchangeOrderTakeable({ ...base, vehicleAt: '2026-11-06T09:00:00+03:00' }, NOW), false);
});
test('№178: без номера, с заглушками адресов, отменённая — не на бирже', () => {
  assert.equal(sb.exchangeOrderTakeable({ ...base, sequentialNumber: '' }, NOW), false);
  assert.equal(sb.exchangeOrderTakeable({ ...base, sequentialNumber: null }, NOW), false);
  assert.equal(sb.exchangeOrderTakeable({ ...base, routePoints: [{ address: 'Адрес загрузки' }, { address: 'Адрес выгрузки' }] }, NOW), false);
  assert.equal(sb.exchangeOrderTakeable({ ...base, cancelledAt: '2026-11-08T10:00:00Z' }, NOW), false);
});
