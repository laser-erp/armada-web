/** 29.12.2026: #299 сумма перевозчику (/o) — партнёр = priceForCarrier, свой = rateCash;
 *  #300 день в ленте /a — отменённый не задаёт день группы (единый orderServiceDayKey). */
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

function partnerOrder(extra = {}) {
  return {
    id: 'o-p', sequentialNumber: 9992, source: 'dispatcher', executorType: 'partner',
    carrierCompanyId: 'co-car', partnerSpaceId: 'sp2',
    priceForClient: 50000, priceForCarrier: 30000, carrierPrice: 30000,
    rateCash: 46000, rateWithVat: null, rateWithoutVat: null, freight: null,
    vehicleAt: '2026-12-29T09:00:00.000Z', createdAt: '2026-12-28T19:45:42.009Z', closedAt: null,
    ...extra,
  };
}
function ownOrder(extra = {}) {
  return {
    id: 'o-own', sequentialNumber: 9988, source: 'driver', executorType: 'own',
    rateCash: 1500, freight: null, priceForClient: null, priceForCarrier: null, carrierPrice: null,
    rateWithVat: null, rateWithoutVat: null,
    vehicleAt: null, createdAt: '2026-12-28T19:00:00Z', closedAt: '2026-12-28T19:33:53.356Z',
    ...extra,
  };
}

function makeSb() {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  load('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups.js', sb);
  load('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups-b.js', sb);
  load('cabinets/owner-driver/blocks/owner-driver-cabinet-part03.js', sb);
  load('cabinets/owner-driver/blocks/owner-driver-cabinet-part04-earnings.js', sb);
  sb.adminDayKeyLabel = (k) => k;
  return sb;
}

test('#299 сумма перевозчику: партнёр 30000 (не rateCash 46000), свой 1500', () => {
  const sb = makeSb();
  assert.equal(sb.orderCarrierAmountRub(partnerOrder()), 30000);
  assert.equal(sb.orderCarrierAmountRub(ownOrder()), 1500);
  assert.equal(sb.orderCarrierAmountRub({ executorType: 'partner', carrierPrice: 40000, rateCash: 50000, priceForCarrier: null }), 40000, 'фолбэк carrierPrice');
  assert.equal(sb.orderCarrierAmountRub({ rateCash: null, freight: null }), 0);
});

test('#299 /o: «Сумма» и выручка партнёра = 30000, свой = своя ставка', () => {
  const sb = makeSb();
  assert.match(sb.ownerDriverOrderPriceLabel(partnerOrder()), /30000/, 'партнёр — ставка перевозчику');
  assert.match(sb.ownerDriverOrderPriceLabel(ownOrder()), /1500/, 'свой — своя ставка');
  assert.equal(sb.ownerDriverOrderPriceLabel({ rateCash: null }), '—');
  const pe = sb.ownerDriverOrderEconomics(partnerOrder());
  assert.equal(pe.revenue, 30000, 'выручка партнёра — цена перевозчику, не priceForClient 50000');
  assert.equal(pe.hasRate, true);
  // регресс: свой заказ (не партнёр) — сумма не 50000 и не rateCash партнёра
  const oe = sb.ownerDriverOrderEconomics(ownOrder());
  assert.notEqual(oe.revenue, 50000);
  assert.notEqual(oe.revenue, 46000);
});

test('#300 день в ленте: отменённый (подача 29.12) не тянет закрытый 28.12 в свою группу', () => {
  const sb = makeSb();
  sb.canAdminSeeShift = () => true;
  sb.adminShiftIsActiveOpen = () => false;
  sb.adminShiftOpenState = () => 'closed';
  const cancelled = { id: 'o-cxl', sequentialNumber: 9991, driverId: 'drv-staff', driverName: 'Иванов Иван',
    cancelledAt: '2026-12-28T19:59:41.382Z', vehicleAt: '2026-12-29T07:00:00.000Z', createdAt: '2026-12-28T19:43:24.142Z', closedAt: null };
  const closed = { id: 'o-closed', sequentialNumber: 9995, driverId: 'drv-staff', driverName: 'Иванов Иван',
    vehicleAt: '2026-12-28T20:30:00.000Z', closedAt: '2026-12-28T19:57:37.237Z', createdAt: '2026-12-28T19:55:15.443Z' };
  const shift = { id: 'sh1', startedAt: '2026-12-28T19:51:01.668Z', endedAt: '2026-12-28T20:01:05.823Z',
    driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77', ownCompanyId: 'co-f0-own',
    orders: [cancelled, closed] };
  sb.state.shifts = [shift];
  const { groups } = sb.buildAdminShiftDayGroups([cancelled, closed]);
  const byDay = new Map(groups.map((g) => [g.dayKey, g]));
  assert.equal(byDay.has('2026-12-28'), true, 'закрытый 28.12 — своя группа');
  assert.equal(byDay.get('2026-12-28').orders.map((o) => o.id).join(','), 'o-closed', 'отменённый не в группе 28.12');
  assert.equal(byDay.has('2026-12-29'), true, 'отменённый — отдельно по своему дню');
  assert.equal(byDay.get('2026-12-29').orders.map((o) => o.id).join(','), 'o-cxl');
});

test('регресс: без отменённых группа дня по подаче (не по старту смены)', () => {
  const sb = makeSb();
  sb.canAdminSeeShift = () => true;
  sb.adminShiftIsActiveOpen = () => false;
  sb.adminShiftOpenState = () => 'closed';
  const o = { id: 'o1', sequentialNumber: 1, driverId: 'drv-staff', driverName: 'Иванов Иван',
    vehicleAt: '2026-12-28T11:00:00+03:00', createdAt: '2026-12-27T21:55:30+03:00', closedAt: '2026-12-28T10:50:12.655Z' };
  const shift = { id: 'sh2', startedAt: '2026-12-27T20:00:00+03:00', endedAt: '2026-12-28T18:00:00+03:00',
    driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77', ownCompanyId: 'co-f0-own', orders: [o] };
  sb.state.shifts = [shift];
  const { groups } = sb.buildAdminShiftDayGroups([o]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].dayKey, '2026-12-28', 'день подачи, не старт смены 27.12');
});
