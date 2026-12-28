/** Клиентский фолбэк «Задач»: счёт в state / только в entity(API) / счёта нет. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
let calls = [];
const sandbox = {
  console, Date, Intl, structuredClone,
  document: { getElementById: () => null },
  state: { orders: [], invoices: [] },
  paycalApiJson: async (path) => { calls.push(path); return { invoices: sandbox.__apiInvoices || [] }; },
};
vm.createContext(sandbox);
vm.runInContext(read('../tasks/tasks-invoices.js'), sandbox);
vm.runInContext(read('../tasks/tasks-screen.js'), sandbox);

// 1) Мерж по id: state-only сохраняются, версия API свежее, дублей нет.
const merged = sandbox.tasksMergeInvoices(
  [{ id: 's1', orderId: 'o1', number: '1' }, { id: 's2', orderId: 'o2', number: '2' }],
  [{ id: 's2', orderId: 'o2', number: '22' }, { id: 'e1', orderId: 'o3', number: '3' }],
);
assert.deepEqual(Array.from(merged, (i) => i.id), ['s1', 's2', 'e1']);
assert.equal(merged.find((i) => i.id === 's2').number, '22');
assert.equal(merged.find((i) => i.id === 's1').number, '1');

const today = '2026-12-25';
const order = (id, extra = {}) => ({
  id, sequentialNumber: 1, closedAt: '2026-12-24T17:48:00+03:00', spaceId: 'sp-a',
  priceForClient: 10000, paymentForm: 'withoutVat', ...extra,
});

// 2) o1 — счёт в state; o2/o4 — только в entity (API); o5 — счёта нет; open — не закрыт.
const orders = [
  order('o1'), order('o2'), order('o4', { spaceId: 'sp-b' }),
  order('o5', { spaceId: 'sp-b' }), { id: 'open', spaceId: 'sp-a', priceForClient: 10000 },
];
sandbox.state.orders = orders;
sandbox.state.invoices = [{ id: 's1', orderId: 'o1', number: '1' }];
sandbox.__apiInvoices = [
  { id: 'e2', orderId: 'o2', number: '2', invoiceKind: 'tochka' },
  { id: 'e4', orderId: 'o4', number: '4', invoiceKind: 'tochka' },
];
calls = [];
await sandbox.tasksRefreshInvoices();
assert.deepEqual(calls, ['/spaces/sp-a/invoices', '/spaces/sp-b/invoices'], 'один запрос на space без счетов, не на заказ');
const invoices = sandbox.tasksScreenInvoices();
assert.deepEqual(Array.from(invoices, (i) => i.id).sort(), ['e2', 'e4', 's1']);
const tasks = sandbox.tasksBuild(orders, invoices, [], today);
assert.equal(tasks.some((t) => t.orderId === 'o1' && t.type === 'invoice'), false, 'счёт в state → задачи нет');
assert.equal(tasks.some((t) => t.orderId === 'o2' && t.type === 'invoice'), false, 'счёт только в API → задачи нет');
assert.equal(tasks.some((t) => t.orderId === 'o4' && t.type === 'invoice'), false, 'счёт только в API (другой space) → задачи нет');
assert.equal(tasks.some((t) => t.orderId === 'o5' && t.type === 'invoice'), true, 'счёта нет → задача есть');

// 3) API недоступен/офлайн: исключение не ломает экран, остаётся state.
sandbox.state.invoices = [{ id: 's1', orderId: 'o1', number: '1' }];
sandbox.paycalApiJson = async () => { throw new Error('offline'); };
await sandbox.tasksRefreshInvoices();
assert.deepEqual(Array.from(sandbox.tasksScreenInvoices(), (i) => i.id), ['s1'], 'офлайн — state не потерян');

console.log('tasks-invoices.test.mjs: ok');
