import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../tasks/tasks-screen.js', import.meta.url), 'utf8');
const sandbox = { console, Date, Intl, document: { getElementById: () => null } };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const today = '2026-12-25'; // дата заморожена, не зависит от реальной
const order = (id, seq, extra = {}) => ({
  id, sequentialNumber: seq, closedAt: '2026-12-24T17:48:00+03:00', customer: 'ООО «Тест»',
  driverName: 'Наволоцкий Евгений Николаевич', priceForClient: 10000, paymentForm: 'withoutVat', ...extra,
});
const row = (orderId, extra = {}) => ({
  orderId, docsRequired: true, isCash: false, termKind: 'workdays', actNo: '1',
  docsSentAt: '2026-12-20', trackNo: '123', paymentState: 'unpaid', remainingKop: 0, dueDate: null, ...extra,
});
const orders = [
  order('a', 32, { priceForClient: null, rateCash: null, rateWithoutVat: null }),
  order('b', 30),
  order('c', 29),
  order('d', 28),
  order('e', 27),
  order('f', 26),
  order('g', 25, { paymentForm: 'cash' }),
  order('h', 24, { unloadRemarks: 'Помято крыло' }),
  { id: 'i', sequentialNumber: 23, priceForClient: null }, // не закрыт — задач нет
];
const invoices = ['c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id: 'inv-' + id, orderId: id, number: '10' + id }));
const rows = [
  row('c', { actNo: '', docsSentAt: '' }),
  row('d', { trackNo: '' }),
  row('e', { remainingKop: 1000000, dueDate: '2026-12-24' }),
  row('f', { remainingKop: 500000, dueDate: today }),
  row('g', { isCash: true, docsRequired: false, termKind: 'cash', remainingKop: 300000 }),
  row('h', { paymentState: 'paid' }),
];

const tasks = sandbox.tasksBuild(orders, invoices, rows, today);
const byType = Object.fromEntries(tasks.map((t) => [t.key, t]));
assert.equal(tasks.length, 8, 'набор задач по правилам');
assert.equal(byType['a:calc'].title, 'Рассчитать заказ');
assert.equal(byType['b:invoice'].title, 'Выставить счёт');
assert.equal(byType['c:act'].title, 'Акт выполненных работ');
assert.equal(byType['d:track'].title, 'Вписать трек-номер');
assert.equal(byType['e:pay:2026-12-24'].title, 'Просрочено: получить оплату');
assert.equal(byType['e:pay:2026-12-24'].overdue, true);
assert.equal(byType['f:pay:2026-12-25'].title, 'Ждём оплату (срок сегодня)');
assert.equal(byType['g:cash'].title, 'Получить оплату');
assert.equal(byType['h:driver'].title, 'Проверить документы водителя');
assert.equal(tasks.some((t) => t.orderId === 'i'), false, 'закрытый признак обязателен');
assert.equal(tasks.filter((t) => t.type === 'docs').length, 0, 'при неготовом акте документы не отправляются');
assert.equal(tasks.map((t) => t.seq).join(','), '32,30,29,28,27,26,25,24', 'сортировка: новые заказы выше');
assert.equal(tasks.filter((t) => t.dueDate === today).length, 1);
assert.equal(tasks.filter((t) => t.overdue).length, 1);
const docTypes = tasks.filter((t) => ['invoice', 'act', 'docs', 'track'].includes(t.type));
assert.equal(docTypes.length, 3, 'фильтр «Документы»');
const sumKop = tasks.filter((t) => t.type === 'payment' || t.type === 'cash').reduce((a, t) => a + t.amountKop, 0);
assert.equal(sumKop, 1800000);
assert.equal(sandbox.tasksRubFromKop(sumKop).replace(/\u00a0/g, ' '), '18 000 ₽');
assert.equal(sandbox.tasksShortDriver('Наволоцкий Евгений Николаевич'), 'Наволоцкий Е.Н.');
assert.equal(sandbox.tasksMoscow('2026-12-24T17:48:00+03:00'), '24.12 17:48');

console.log('tasks-screen.test.mjs: ok');
