/** Рабочий день назначенных заказов и очередь «Выехал» (Евгений, 28.12.2026).
 *  День: vehicleAt → date → createdAt (МСК). Очередь: vehicleAt/date → createdAt → sequentialNumber.
 *  «Сегодня» заморожено через globalThis.ARMADA_DRIVER_TODAY (без зависимости от реальной даты). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');

const NOW_ISO = '2026-12-28T10:00:00+03:00';
const TODAY = '2026-12-28T10:00:00+03:00';
const FILES = [
  'core/app/app-date-time.js',
  'core/app/app-load-driver-schedule-seen-b.js',
  'core/app/app-shift-assigned-driver-id-b.js',
  'cabinets/driver-employee/blocks/driver-workday-queue.js',
];

function baseSandbox() {
  const sb = { console, Date, Math, Intl, Number, String, Array, Object, Set, Map, JSON, RegExp, Error, isFinite, isNaN };
  sb.globalThis = sb;
  sb.ARMADA_DRIVER_TODAY = NOW_ISO;
  sb.state = { orders: [], shifts: [], shift: null };
  sb.DRIVER = null;
  sb.$ = () => null;
  sb.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    body: { classList: { add() {}, remove() {} } },
  };
  vm.createContext(sb);
  for (const f of FILES) vm.runInContext(read(f), sb, { filename: f });
  sb.orderBelongsToDriver = (o) => !!o && (o.driverId === 'd1' || o.driverId == null);
  vm.runInContext('function looksClosedOrder(o){ return !!(o&&(o.closedAt||o.status==="closed")); }', sb);
  sb.orderDriverAckState = () => null;
  sb.driverDepartChecklistReady = () => true;
  sb.driverDepartChecklistHtml = () => '';
  sb.orderLifecycleStatusIssues = () => [];
  return sb;
}

const dayOrders = () => ({
  todayVeh: { id: 'todayVeh', driverId: 'd1', vehicleAt: '2026-12-28T11:00:00+03:00', createdAt: '2026-12-27T08:00:00+03:00' },
  todayDate: { id: 'todayDate', driverId: 'd1', date: '2026-12-28' },
  todayCreated: { id: 'todayCreated', driverId: 'd1', createdAt: '2026-12-28T08:00:00+03:00' },
  noDate: { id: 'noDate', driverId: 'd1' },
  yesterdayUnstarted: { id: 'yesterdayUnstarted', driverId: 'd1', vehicleAt: '2026-12-27T11:00:00+03:00' },
  yesterdayStarted: { id: 'yesterdayStarted', driverId: 'd1', vehicleAt: '2026-12-27T11:00:00+03:00', startOdometer: 100, arrivedAt: '2026-12-27T12:00:00+03:00' },
  yesterdayEnRoute: { id: 'yesterdayEnRoute', driverId: 'd1', vehicleAt: '2026-12-27T11:00:00+03:00', departOdometer: 100, departAt: '2026-12-27T11:05:00+03:00' },
  future: { id: 'future', driverId: 'd1', vehicleAt: '2026-12-29T11:00:00+03:00' },
  closed: { id: 'closed', driverId: 'd1', vehicleAt: '2026-12-28T09:00:00+03:00', closedAt: '2026-12-28T09:30:00+03:00' },
  cancelled: { id: 'cancelled', driverId: 'd1', vehicleAt: '2026-12-28T09:00:00+03:00', cancelledAt: '2026-12-28T09:10:00+03:00' },
  foreign: { id: 'foreign', driverId: 'd2', vehicleAt: '2026-12-28T09:00:00+03:00' },
});

// —— Рабочий день: сегодня / вчера / будущее / без даты / закрытые / отменённые ——
{
  const sb = baseSandbox();
  sb.state.orders = Object.values(dayOrders());
  const ids = Array.from(sb.driverDepartQueue(), (o) => o.id).sort();
  assert.deepEqual(ids, ['noDate', 'todayCreated', 'todayDate', 'todayVeh'], 'в очередь только сегодняшние (и заказ без даты не скрыт)');
  const overdue = Array.from(sb.driverOverdueUnstartedOrders(), (o) => o.id);
  assert.deepEqual(overdue, ['yesterdayUnstarted'], 'вчерашний неначатый — только в «просрочен»');
  assert.match(sb.driverOrderWorkDayNoteHtml(dayOrders().future), /Заказ на 29\.12\.2026/, 'будущий — с датой');
  assert.match(sb.driverOrderWorkDayNoteHtml(dayOrders().yesterdayUnstarted), /Заказ на 27\.12\.2026 — просрочен, не выехал/);
  assert.match(sb.driverOrderWorkDayNoteHtml(dayOrders().yesterdayStarted), /Заказ на 27\.12\.2026 — в работе/, 'начатый не «просрочен»');
  assert.equal(sb.driverOrderWorkDayNoteHtml(dayOrders().todayVeh), '', 'сегодняшний — без лишней плашки');
  assert.match(sb.driverDepartBlockMessage(dayOrders().future), /ещё не наступил рабочий день/);
  assert.match(sb.driverDepartBlockMessage(dayOrders().yesterdayUnstarted), /просрочен, сегодня выезд недоступен/);
}

// —— Начатые вчера заказы остаются доступны для завершения (не зависят от фильтра дня) ——
{
  const sb = baseSandbox();
  sb.state.orders = [dayOrders().yesterdayStarted, dayOrders().yesterdayEnRoute];
  assert.equal(sb.inProgressOrder()?.id, 'yesterdayStarted', 'вчерашний начатый — в работе');
  assert.equal(sb.enRouteOrder()?.id, 'yesterdayEnRoute', 'вчерашний в пути — «Прибыл на загрузку»');
}

// —— Очередь: vehicleAt/date → createdAt → sequentialNumber ——
{
  const sb = baseSandbox();
  const o = (id, extra) => ({ id, driverId: 'd1', vehicleAt: '2026-12-28T10:00:00+03:00', ...extra });
  sb.state.orders = [
    o('date27', { date: '2026-12-27', sequentialNumber: 5 }),
    o('time09', { vehicleAt: '2026-12-28T09:00:00+03:00', sequentialNumber: 9 }),
    o('date28seq3', { date: '2026-12-28', createdAt: '2026-12-28T05:00:00+03:00', sequentialNumber: 3 }),
    o('date28seq7', { date: '2026-12-28', createdAt: '2026-12-28T05:00:00+03:00', sequentialNumber: 7 }),
    o('createdLater', { date: '2026-12-28', createdAt: '2026-12-28T06:00:00+03:00', sequentialNumber: 1 }),
    o('noDate10', { sequentialNumber: 2 }),
  ];
  const ids = Array.from(sb.driverDepartQueue(), (x) => x.id);
  assert.deepEqual(ids, ['time09', 'date27', 'date28seq3', 'date28seq7', 'createdLater', 'noDate10']);
  assert.equal(sb.driverDepartQueueHead()?.id, 'time09', 'первый в очереди — самый ранний по подаче');
}

// —— Одна кнопка «Выехал» у первого, остальные — «следующий»; data-id первого ——
{
  const sb = baseSandbox();
  sb.state.orders = [
    { id: 'o1', driverId: 'd1', vehicleAt: '2026-12-28T09:00:00+03:00', sequentialNumber: 1 },
    { id: 'o2', driverId: 'd1', vehicleAt: '2026-12-28T11:00:00+03:00', sequentialNumber: 2 },
    { id: 'o3', driverId: 'd1', vehicleAt: '2026-12-29T09:00:00+03:00', sequentialNumber: 3 },
    { id: 'o4', driverId: 'd1', vehicleAt: '2026-12-27T09:00:00+03:00', sequentialNumber: 4 },
  ];
  const html = sb.driverDepartQueueHtml();
  assert.equal((html.match(/depart-assigned/g) || []).length, 1, 'кнопка «Выехал» одна');
  assert.match(html, /class="primary depart-assigned" data-id="o1"/, 'data-id первого в очереди');
  assert.match(html, /Следующий: заказ №2 — после №1/, 'второй — без кнопки, «после» первого');
  assert.doesNotMatch(html, /data-id="o2"[^>]*>Выехал/, 'у второго нет «Выехал»');
  // ожидается подтверждение — кнопка неактивна, подсказка на месте
  sb.orderDriverAckState = (o) => (o.id === 'o1' ? 'pending' : null);
  const htmlAck = sb.driverDepartQueueHtml();
  assert.match(htmlAck, /Сначала подтвердите заказ №1/);
  assert.match(htmlAck, /depart-assigned" data-id="o1" disabled/);
}

// —— Карточка «Заявки»: будущий с датой; вчерашний неначатый — «Продолжить» не предлагается ——
{
  const sb = baseSandbox();
  sb.state.orders = [
    { id: 'o1', driverId: 'd1', vehicleAt: '2026-12-28T09:00:00+03:00', sequentialNumber: 1 },
    { id: 'oF', driverId: 'd1', vehicleAt: '2026-12-29T09:00:00+03:00', sequentialNumber: 2 },
    { id: 'oP', driverId: 'd1', vehicleAt: '2026-12-27T09:00:00+03:00', sequentialNumber: 3 },
  ];
  assert.equal(sb.driverOrderCanDepartToday({ id: 'o1' }), true, 'первый сегодняшний — можно');
  assert.equal(sb.driverOrderCanDepartToday({ id: 'oF' }), false, 'будущий — нельзя');
  assert.equal(sb.driverOrderCanDepartToday({ id: 'oP' }), false, 'вчерашний — нельзя');
  assert.equal(sb.driverOrderCanDepartToday({ id: 'o1', departAt: '2026-12-28T09:05:00+03:00' }), false, 'уже выехал — не «Выехал»');
}

// —— ЭТрН не блокирует выезд, но предупреждение видно; прочие блокеры остаются ——
{
  const sb = baseSandbox();
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-trip-guards.js'), sb);
  const o1 = { id: 'o1', driverId: 'd1', vehicleAt: '2026-12-28T09:00:00+03:00', sequentialNumber: 1 };
  const o2 = { id: 'o2', driverId: 'd1', vehicleAt: '2026-12-28T11:00:00+03:00', sequentialNumber: 2 };
  sb.state.orders = [o1, o2];
  sb.state.shift = { id: 's1', vehiclePlate: 'А111АА77', etoDone: true };
  sb.state.step = 'done';
  sb.DRIVER = 'Водитель';
  sb.syncOpenShiftRuntime = () => sb.state.shift;
  sb.isEtoDone = () => true;
  sb.shiftLineAdmissionBlockMessage = () => '';
  sb.upsertShift = () => {};
  sb.inProgressOrder = () => null;
  sb.enRouteOrder = () => null;
  sb.driverDepartChecklist = () => [{ key: 'samePlate', ok: true }];
  assert.equal(sb.canDepartMessage('o1'), null, 'ЭТрН-проблемы не блокируют выезд первого');
  sb.orderLifecycleStatusIssues = () => ['Плечо 1: нет ЭТрН'];
  assert.equal(sb.canDepartMessage('o1'), null, '«Плечо 1: нет ЭТрН» больше не блокирует');
  assert.match(sb.driverEtrnDepartWarningHtml(o1), /Плечо 1: нет ЭТрН — выезд не блокируется/, 'предупреждение об ЭТрН видно');
  sb.orderLifecycleStatusIssues = () => ['T2 подписан раньше T1 — сначала T1'];
  assert.equal(sb.canDepartMessage('o1'), null, 'сообщения T1/T2/T3/T4 не блокируют');
  sb.orderLifecycleStatusIssues = () => ['Плечо 1: нет ЭТрН'];
  const html = sb.driverDepartQueueHtml();
  assert.match(html, /class="primary depart-assigned" data-id="o1">/, 'кнопка «Выехал» доступна без ЭТрН');
  assert.doesNotMatch(html, /depart-assigned[^>]*disabled/, 'ЭТрН не выключает кнопку');
  assert.match(html, /Плечо 1: нет ЭТрН — выезд не блокируется/, 'предупреждение об ЭТрН остаётся видимым');
  sb.orderLifecycleStatusIssues = () => ['Плечо 1: нет ЭТрН', 'Рейс без назначения водителя/ТС'];
  assert.equal(sb.canDepartMessage('o1'), 'Статусы не сходятся: Рейс без назначения водителя/ТС', 'прочий блокер остался');
  assert.match(sb.canDepartMessage('o2'), /Сначала выезд по заказу №1 — он первый в очереди/, 'второй не выезжает раньше первого');
}

// —— Нагрузка: выезд с погрузки по-прежнему ждёт T1 (ЭТрН-правило там не трогали) ——
{
  const sb = { console, Date, Math, Intl, Number, String, Array, Object, Set, Map, JSON, RegExp, Error, isFinite, isNaN };
  sb.globalThis = sb;
  sb.orderTransportDocUsesEtrn = () => true;
  sb.orderEtrnRequiredForTrip = () => true;
  sb.orderEtrnEligible = () => true;
  sb.orderEtrnDriverNepAt = () => true;
  vm.createContext(sb);
  vm.runInContext(read('core/etrn/etrn-etrn-persist-order-b.js'), sb, { filename: 'etrn-etrn-persist-order-b.js' });
  assert.equal(sb.orderEtrnReadyForLeaveLoading({ id: 'o1', etrn: null }).ok, false, 'без ЭТрН с грузом не выехать');
  assert.equal(sb.orderEtrnReadyForLeaveLoading({ id: 'o1', etrn: { tituls: { t1: 'signed' } } }).ok, true, 'T1 подписан — выезд с погрузки можно');
}

console.log('driver-workday-queue.test.mjs: passed');
