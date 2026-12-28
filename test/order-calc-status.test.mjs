import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const files = ['core/order/order-calc-status.js', 'core/app/app-order-has-phantom-close-markers.js'];
const sb = { console, Date, Intl, document: { getElementById: () => null } };
vm.createContext(sb);
for (const f of files) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), sb);
sb.looksClosedOrder = (o) => !!(o && o.closedAt);

const closed = (over = {}) => ({ id: 'o1', closedAt: '2026-12-28T10:50:12.655Z', priceForClient: 10000, ...over });
assert.equal(sb.statusText(closed({ calcRequired: true, calcDone: false })), 'Закрыт · не рассчитан', 'сервер: не рассчитан');
assert.equal(sb.statusText(closed({ calcRequired: false, calcDone: true })), 'Рассчитан', 'сервер: рассчитан');
assert.equal(sb.statusText(closed({ calcRequired: false, calcDone: false })), 'Закрыт', 'сервер: расчёт не требуется');
assert.equal(sb.statusText(closed({ calcDone: true })), 'Рассчитан', 'серверное поле важнее локального расчёта');
assert.equal(sb.statusText(closed({ calcRequired: false, calcDone: false, botStatus: 'unpay' })), 'Закрыт · не рассчитан', 'старый unpay');
assert.equal(sb.statusText({ id: 'o2', closedAt: '2026-12-28T10:50:12.655Z' }), 'Закрыт · не рассчитан', 'без серверных полей — локальный fallback');
console.log('order-calc-status.test.mjs: ok');
