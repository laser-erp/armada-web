/** 28.12.2026: единый день заказа (vehicleAt→closedAt→date→createdAt, МСК),
 *  выручка дня (orderRevenueRub/orderCalcAmount: до расчёта 0), прибыль = выручка − расходы,
 *  «Сверка дня» и список по дню, строка оплаты «Итог за день». */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF0Sandbox, seedF0World } from './f0-eto-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function load(rel, sb) {
  return vm.runInNewContext(readFileSync(path.join(WP, rel), 'utf8'), sb, { filename: path.basename(rel) });
}
function makeSb() {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  load('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups.js', sb);
  load('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups-b.js', sb);
  sb.adminDayKeyLabel = (k) => k;
  return sb;
}
/** Заказ №33: бот, подача 28.12, date пуст, createdAt 27.12, расчёт ещё не подтверждён. */
function botOrder(extra = {}) {
  return {
    id: 'o33', sequentialNumber: 33, source: 'bot', priceForClient: 10000, price: 10000,
    rateCash: null, rateWithVat: null, rateWithoutVat: null, freight: null,
    date: null, time: null, vehicleAt: '2026-12-28T11:00:00+03:00',
    createdAt: '2026-12-27T21:55:30+03:00', closedAt: '2026-12-28T10:50:12.655Z',
    status: 'closed', driverId: 'drv-staff', driverName: 'Иванов Иван',
    ownCompanyId: 'co-f0-own', vehiclePlate: 'А111АА77', driverPercent: 30,
    fuelLiters: 20.34, fuelTotalCost: 1714.66,
    startOdometer: 286156, endOdometer: 286222, emptyKmBefore: 0, loadedKm: 66, emptyKmAfter: 56,
    ...extra,
  };
}

test('день заказа: vehicleAt → closedAt → date → createdAt (МСК)', () => {
  const sb = makeSb();
  assert.equal(sb.orderServiceDayKey(botOrder()), '2026-12-28', 'подача 28.12 важнее createdAt 27.12');
  assert.equal(sb.orderServiceDayKey({ closedAt: '2026-12-28T10:50:00Z', createdAt: '2026-12-27T21:00:00+03:00' }), '2026-12-28', 'факт 28.12');
  assert.equal(sb.orderServiceDayKey({ date: '2026-12-28', createdAt: '2026-12-27T21:00:00+03:00' }), '2026-12-28', 'date');
  assert.equal(sb.orderServiceDayKey({ createdAt: '2026-12-27T21:00:00+03:00' }), '2026-12-27', 'createdAt');
  assert.equal(sb.orderServiceDayKey({ vehicleAt: '2026-12-27T22:30:00Z' }), '2026-12-28', 'МСК: 01:30 28.12');
});

test('выручка: бот-заказ №33 до расчёта 0, после «Указать стоимость» 10 000', () => {
  const sb = makeSb();
  assert.equal(sb.orderRevenueRub(botOrder()), 0, 'закрыт 28.12 без расчёта');
  assert.equal(sb.orderRevenueRub(botOrder({ calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 })), 10000);
  assert.equal(sb.orderRevenueRub(botOrder({ botStatus: 'payment', closedAt: '2026-12-20T10:00:00Z' })), 10000, 'старый бот — payment');
  assert.equal(sb.orderRevenueRub({ closedAt: '2026-12-20T10:00:00Z', priceForClient: null, rateCash: 8000 }), 8000, 'старый без цены — rateCash');
  assert.equal(sb.orderRevenueRub({ closedAt: '2026-12-20T10:00:00Z', priceForClient: null, price: null, paymentForm: 'withVat', rateWithVat: 9000, rateCash: 8000 }), 9000, 'ставка по форме оплаты');
  assert.equal(sb.orderRevenueRub(botOrder({ calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000, discountForClient: 1000 })), 10000, 'calcAmount — итог расчёта');
  assert.equal(sb.orderRevenueRub(botOrder({ botStatus: 'payment', closedAt: '2026-12-20T10:00:00Z', discountForClient: 1000 })), 9000, 'цена клиенту со скидкой — как в «Деньгах»');
});

test('итог дня №33: до расчёта выручка/прибыль 0, расходы 5214.66; после расчёта прибыль 4785.34', () => {
  const sb = makeSb();
  const pre = sb.sumOrderMoney([botOrder()]);
  assert.equal(pre.revenue, 0);
  assert.equal(pre.profit, 0);
  assert.equal(pre.expenses, 5214.66);
  assert.equal(pre.pay, 3000);
  assert.equal(pre.fuel, 1714.66);
  assert.equal(pre.km, 122);
  assert.equal(pre.uncalculated, 1);
  const post = sb.sumOrderMoney([botOrder({ calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 })]);
  assert.equal(post.revenue, 10000);
  assert.equal(post.profit, 4785.34);
  assert.equal(post.expenses, 5214.66, 'ЗП/ГСМ/расходы не изменились');
  assert.equal(post.uncalculated, 0);
});

test('обычный заказ с rateCash: выручка и прибыль как раньше', () => {
  const sb = makeSb();
  const o = botOrder({ id: 'o-old', source: 'admin', botStatus: null, priceForClient: null, price: null,
    rateCash: 8000, payrollRate: 8000, closedAt: '2026-12-20T10:00:00Z', calcAt: null, calcAmount: null,
    fuelLiters: 10, fuelTotalCost: 1000 });
  const t = sb.sumOrderMoney([o]);
  assert.equal(t.revenue, 8000, 'фолбэк на ставку');
  assert.equal(t.expenses, 3800, 'ЗП 2400 + ГСМ 1000 + подушка 400');
  assert.equal(t.profit, 4200);
});

test('«Итог за день»: группа берёт день заказа, а не день старта смены', () => {
  const sb = makeSb();
  sb.canAdminSeeShift = () => true;
  sb.adminShiftIsActiveOpen = () => false;
  sb.adminShiftOpenState = () => 'closed';
  const o = botOrder({ calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 });
  const shift = { id: 'sh-27', startedAt: '2026-12-27T20:00:00+03:00', endedAt: '2026-12-28T18:00:00+03:00',
    driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77', ownCompanyId: 'co-f0-own', orders: [o] };
  sb.state.shifts = [shift];
  const groups = sb.buildAdminShiftDayGroups([o]).groups;
  assert.equal(groups.length, 1);
  assert.equal(groups[0].dayKey, '2026-12-28', 'день подачи');
  assert.equal(groups[0].totals.revenue, 10000);
  assert.equal(groups[0].totals.profit, 4785.34);
  sb.state.shifts = [];
  const noShift = sb.buildAdminShiftDayGroups([botOrder({ calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 })]);
  assert.equal(noShift.groups[0].dayKey, '2026-12-28');
});

test('«Сверка дня»: №33 попадает в 28.12, а не в 27.12', () => {
  const sb = makeSb();
  load('day-check/day-check.js', sb);
  assert.equal(sb.dcDayKey(botOrder()), '28.12.2026');
  assert.equal(sb.dcDayKey(botOrder({ vehicleAt: null })), '28.12.2026', 'факт 28.12');
  const list = [botOrder(), botOrder({ id: 'o-other', vehicleAt: '2026-12-27T10:00:00+03:00',
    createdAt: '2026-12-27T09:00:00+03:00', closedAt: '2026-12-27T12:00:00+03:00' })];
  assert.equal(list.filter((o) => sb.dcDayKey(o) === '28.12.2026').length, 1);
  assert.equal(list.filter((o) => sb.dcDayKey(o) === '27.12.2026').length, 1);
});

test('«Список по дате подачи»: актуальные на 28.12 по vehicleAt; закрытые — в группах дня', () => {
  const sb = makeSb();
  load('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal-filters-b.js', sb);
  sb.looksClosedOrder = (o) => !!(o && o.closedAt);
  sb.canAdminSeeOrder = () => true;
  sb.matchesOwnerFilter = () => true;
  sb.confirmedBookingDayKey = () => '';
  const open = botOrder({ id: 'o-open', closedAt: null, status: 'new', calcAt: null, calcAmount: null });
  const closed = botOrder();
  assert.deepEqual(sb.adminOrdersForCalDay([open], '2026-12-28').map((o) => o.id), ['o-open']);
  assert.deepEqual(sb.adminOrdersForCalDay([open], '2026-12-27').map((o) => o.id), [], 'createdAt 27.12 не перебивает подачу');
  assert.deepEqual(sb.adminOrdersForCalDay([closed], '2026-12-28').map((o) => o.id), [], 'закрытые — не в верхнем блоке');
});

test('строка оплаты: 0 из 10 000 · не оплачен; оплаченный/частичный', () => {
  const sb = makeSb();
  sb.findInvoiceByOrderId = () => ({ id: 'inv1', orderId: 'o33' });
  sb.findSupplementInvoiceByOrderId = () => null;
  sb.invoiceKeyForCustomerInvoice = () => 'main';
  sb.getInvoicePaymentView = () => ({ status: 'не оплачен', dueKop: 1000000, paidKop: 0 });
  const g = { id: 'g', orders: [botOrder()], totals: { uncalculated: 1 } };
  assert.equal(sb.adminGroupPaymentHtml(g), 'Оплачено 0 ₽ из 10 000 ₽ · не оплачен');
  assert.match(sb.adminGroupDayFooterHtml(g), /Не рассчитан — укажите стоимость/);
  sb.getInvoicePaymentView = () => ({ status: 'частично оплачен', dueKop: 1000000, paidKop: 300000 });
  assert.equal(sb.adminGroupPaymentHtml(g), 'Оплачено 3 000 ₽ из 10 000 ₽ · оплачено частично');
  sb.getInvoicePaymentView = () => ({ status: 'оплачен', dueKop: 1000000, paidKop: 1000000 });
  assert.equal(sb.adminGroupPaymentHtml(g), 'Оплачено 10 000 ₽ из 10 000 ₽ · оплачен');
});

test('серверный итог дня перекрывает клиентские цифры (одно число везде)', () => {
  const sb = makeSb();
  sb.findInvoiceByOrderId = () => null; sb.getInvoicePaymentView = () => null;
  sb.orderDaySummaryApply({ date: '2026-12-28', orders: [{ id: 'o33', dayKey: '2026-12-28', revenue: 10000, pay: 3000, fuel: 1714.66, rent: 0, cushion: 500, km: 122, expenses: 5214.66, profit: 4785.34, uncalculated: false, dueKop: 1000000, paidKop: 0 }] });
  const o = botOrder({ vehicleAt: '2026-12-27T10:00:00+03:00', closedAt: '2026-12-27T12:00:00+03:00' });
  assert.equal(sb.orderServiceDayKey(o), '2026-12-28', 'день — с сервера');
  const t = sb.sumOrderMoney([o]);
  assert.equal(t.revenue, 10000);
  assert.equal(t.profit, 4785.34);
  assert.equal(sb.adminGroupPaymentHtml({ orders: [o] }), 'Оплачено 0 ₽ из 10 000 ₽ · не оплачен');
});

test('/o: выручка дня до расчёта 0, после — 10 000', () => {
  const sb = makeSb();
  load('cabinets/owner-driver/blocks/owner-driver-cabinet-part04-earnings.js', sb);
  sb.selectedRate = () => null;
  const pre = sb.ownerDriverOrderEconomics(botOrder());
  assert.equal(pre.hasRate, false);
  assert.equal(pre.revenue, 0);
  const post = sb.ownerDriverOrderEconomics(botOrder({ calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 }));
  assert.equal(post.revenue, 10000);
  assert.equal(post.hasRate, true);
});

test('отменённый заказ — выручка 0 в клиенте (не в «Сверке дня»)', () => {
  const sb = makeSb();
  const cxl = botOrder({ cancelledAt: '2026-12-28T12:00:00Z', calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 });
  assert.equal(sb.orderRevenueRub(cxl), 0, 'отменённый не даёт выручку в клиенте');
  const cxlByStatus = botOrder({ status: 'cancelled', calcAt: '2026-12-28T11:00:00Z', calcAmount: 10000 });
  assert.equal(sb.orderRevenueRub(cxlByStatus), 0);
});

test('будущий назначенный заказ (подача завтра) не блокирует закрытие смены', () => {
  const sb = makeSb();
  sb.ARMADA_DRIVER_TODAY = '2026-12-28T12:00:00+03:00';
  const future = { id: 'o-future', sequentialNumber: 99, driverId: 'drv-staff', driverName: 'Иванов Иван',
    vehicleAt: '2026-12-29T09:00:00+03:00', createdAt: '2026-12-28T08:00:00+03:00' };
  const today = { id: 'o-today', sequentialNumber: 98, driverId: 'drv-staff', driverName: 'Иванов Иван',
    vehicleAt: '2026-12-28T10:00:00+03:00', createdAt: '2026-12-28T07:00:00+03:00' };
  assert.equal(typeof sb.driverCloseBlockingPending, 'function');
  sb.state.orders = [future];
  assert.equal(sb.driverCloseBlockingPending().length, 0, 'будущий — не блокирует');
  assert.equal(sb.driverOrdersBlockCloseShift(), false, 'смену можно закрыть с будущим заказом');
  sb.state.orders = [today];
  assert.equal(sb.driverCloseBlockingPending().length, 1, 'сегодняшний назначенный — блокирует');
  assert.equal(sb.driverOrdersBlockCloseShift(), true);
});

test('«Км сегодня» водителя — одно число с сервера (day-*)', () => {
  const sb = makeSb();
  sb.moscowDayKey = () => '2026-12-28';
  const shift = { id: 'sh1', odometer: 100000, parkingOdometer: 100120, endedAt: '2026-12-28T20:00:00+03:00',
    driverId: 'drv-staff', ownCompanyId: 'co-f0-own', orders: [] };
  sb.state.shift = shift;
  sb.state.shifts = [shift];
  sb.state.orders = [botOrder({ id: 'o-km', vehicleAt: '2026-12-28T10:00:00+03:00', closedAt: '2026-12-28T18:00:00+03:00',
    loadedKm: 60, emptyKmBefore: 10, emptyKmAfter: 20 })];
  const before = sb.driverHomeStats().km;
  assert.notEqual(before, 120, 'без сервера — фолбэк по рейсам');
  sb.orderDaySummaryApply({ date: '2026-12-28', orders: [{ id: 'o-km', dayKey: '2026-12-28', km: 120, revenue: 0, profit: 0 }], totals: { km: 120 } });
  assert.equal(sb.driverHomeStats().km, 120, 'одно число с сервера — 120 км как в «Итоге дня»');
});
