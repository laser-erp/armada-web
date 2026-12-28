// Guard выезда/прибытия водителя: закрытый (closedAt/status), отменённый, чужой и начатый заказ не выбираются.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');

function baseCtx(extra = {}) {
  const state = { orders: [], shifts: [], shift: null, draft: {}, orderStep: 'idle', error: '', step: 'done', messages: [] };
  const shift = { id: 's1', endedAt: null, driverId: 'd1', vehiclePlate: 'М277НО 198', odometer: 286147, lastOdometerPoint: 286147, orders: [] };
  const added = [];
  const accepted = [];
  const errors = [];
  const sb = {
    console, state,
    DRIVER: 'Наволоцкий', DRIVER_COMPANY_ID: 'c1',
    looksClosedOrder: (o) => !!(o && (o.closedAt || o.status === 'closed')),
    orderCancelled: (o) => !!(o && (o.cancelledAt || o.cancelled || (o.closedAt && o.cancelReason))),
    orderBelongsToDriver: (o) => !!(o && o.driverId === 'd1'),
    orderBelongsToShiftDriver: (o) => !!(o && o.driverId === 'd1'),
    orderEnRouteToLoading: (o) => !!(o && o.departOdometer != null && o.startOdometer == null),
    findOpenShift: () => state.shift,
    upsertShift: () => {},
    renderInput: () => {}, renderChat: () => {}, renderDriverBanner: () => {}, renderDriverHome: () => {},
    focusDriverOdoInput: () => {}, hideDriverPanels: () => {},
    showOrdersError: (m) => { errors.push(String(m)); },
    add: (who, text) => { added.push({ who, text }); },
    canDepartMessage: () => null, canArriveMessage: () => null,
    syncOpenShiftRuntime: () => state.shift,
    departOdometerSameAsEto: () => null,
    acceptDepart: (v) => { accepted.push(v); }, acceptArrive: (v) => { accepted.push(v); },
    orderDayLabelSuffix: () => '', routeText: () => 'A → B', healOrderDepartFields: () => {},
    dateTime: () => '28.12.2026 10:00', recomputeOrderTimes: () => {}, upsertOrder: () => {},
    ensureEtrnForOrder: () => {}, persist: () => {}, persistOrderAssignmentImmediate: async () => ({ ok: true }),
    linkEmptyAfterFromNextEmptyBefore: () => null, formatDurationMin: () => '0 мин',
    document: { querySelector: () => null, querySelectorAll: () => [] },
    setTimeout: () => 0, clearTimeout: () => {},
    ...extra,
  };
  sb.shift = shift;
  // default shift available to begin* / accept*
  Object.defineProperty(sb, 'state', { value: state, writable: true });
  vm.createContext(sb);
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-order-step-guard.js'), sb);
  return { sb, state, shift, added, accepted, errors };
}
const o32 = { id: 'o32', sequentialNumber: 32, driverId: 'd1', status: 'closed' }; // bot-style: closed без closedAt
const o33 = { id: 'o33', sequentialNumber: '33', driverId: 'd1', createdAt: '2026-12-27T18:55:30Z' };

test('guard: закрытый по status без closedAt, по closedAt, отменённый, чужой, биржа — блок', () => {
  const { sb, state } = baseCtx();
  state.orders = [o32, { id: 'o-closed', driverId: 'd1', closedAt: '2026-12-24T17:48:00+03:00' },
    { id: 'o-cancel', driverId: 'd1', cancelledAt: '2026-12-24T18:00:00+03:00' },
    { id: 'o-foreign', driverId: 'd2' }, { id: 'o-exch', driverId: 'd1', onExchange: true }, o33];
  const [closedStatus, closedAt, cancelled, foreign, exch, open] = state.orders;
  assert.equal(sb.driverOrderStepBlock(closedStatus), 'Заказ закрыт');
  assert.equal(sb.driverOrderStepBlock(closedAt), 'Заказ закрыт');
  assert.equal(sb.driverOrderStepBlock(cancelled), 'Заказ отменён');
  assert.equal(sb.driverOrderStepBlock(foreign), 'Это заказ другого водителя');
  assert.equal(sb.driverOrderStepBlock(exch), 'Заказ на бирже');
  assert.equal(sb.driverOrderStepBlock(open), '');
  assert.equal(sb.driverOrderStepMatchesDraft('departAssignedOdometer', closedStatus), false);
  assert.equal(sb.driverOrderStepMatchesDraft('departAssignedOdometer', open), true);
  assert.equal(sb.driverOrderStepMatchesDraft('departAssignedOdometer', { ...open, startOdometer: 286014 }), false);
  assert.equal(sb.driverOrderStepMatchesDraft('arriveAssignedOdometer', { ...open, departOdometer: 286147 }), true);
  assert.equal(sb.driverOrderStepMatchesDraft('arriveAssignedOdometer', open), false);
});

test('stale draft №32 зачищается при активном №33; валидный draft №33 остаётся', () => {
  const { sb, state, shift } = baseCtx();
  state.orders = [o32, o33];
  state.draft = { assignedId: 'o32' };
  state.orderStep = 'departAssignedOdometer';
  shift.orderStep = 'departAssignedOdometer'; shift.draft = { assignedId: 'o32' };
  assert.equal(sb.driverActiveOrderForDraft('departAssignedOdometer'), null);
  assert.equal(sb.healStaleDriverOrderStep(), true);
  assert.equal(state.orderStep, 'idle'); assert.equal(JSON.stringify(state.draft), '{}');
  assert.equal(sb.healStaleDriverShiftStep(shift), true);
  assert.equal(shift.orderStep, 'idle'); assert.equal(JSON.stringify(shift.draft), '{}');
  state.draft = { assignedId: 'o33' }; state.orderStep = 'departAssignedOdometer';
  shift.orderStep = 'departAssignedOdometer'; shift.draft = { assignedId: 'o33' };
  assert.equal(sb.healStaleDriverOrderStep(), false);
  assert.equal(sb.healStaleDriverShiftStep(shift), false);
  assert.equal(sb.driverActiveOrderForDraft('departAssignedOdometer').id, 'o33');
});

test('beginDepart/beginArrive не пускают закрытый №32 (status без closedAt) и чужой заказ', () => {
  const { sb, state, shift, added, accepted, errors } = baseCtx();
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-cabinet-part10-steps.js'), sb);
  state.orders = [o32, { id: 'o-foreign', sequentialNumber: 34, driverId: 'd2' }, o33];
  state.shift = shift; state.draft = {}; state.orderStep = 'idle';
  assert.equal(sb.beginDepart('o32'), false);
  assert.equal(sb.beginDepart('o-foreign'), false);
  assert.equal(added.length, 0); assert.equal(accepted.length, 0);
  assert.equal(sb.beginArrive('o32'), false);
  assert.equal(state.draft.assignedId, undefined);
  assert.match(errors[0] || state.error, /закрыт|другого водителя/i);
  // уже выехавший (departAt без одометра) не выбирается повторно
  state.orders.push({ id: 'o-enroute', sequentialNumber: 35, driverId: 'd1', departAt: '2026-12-28T06:45:00Z' });
  assert.equal(sb.beginDepart('o-enroute'), false);
  // нормальный путь: №33 открыт, назначен этому водителю
  assert.equal(sb.beginDepart('o33'), true);
  assert.equal(state.draft.assignedId, 'o33');
  assert.equal(state.orderStep, 'departAssignedOdometer');
  assert.ok(added.some((m) => /Выехал · заказ №33/.test(m.text)));
});

test('acceptDepart/acceptArrive блокируют закрытый №32 и не пишут одометр; №33 проходит', () => {
  const { sb, state, shift, added, accepted } = baseCtx();
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-cabinet-part10-odo.js'), sb);
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-cabinet-part11.js'), sb);
  state.shift = shift; state.orders = [o32, o33]; state.draft = { assignedId: 'o32' }; state.orderStep = 'departAssignedOdometer';
  sb.acceptDepart(286147);
  assert.equal(o32.departOdometer, undefined); assert.equal(o32.departAt, undefined);
  assert.equal(state.orderStep, 'idle'); assert.equal(JSON.stringify(state.draft), '{}');
  // прибытие по закрытому
  state.draft = { assignedId: 'o32' }; state.orderStep = 'arriveAssignedOdometer';
  sb.acceptArrive(286150);
  assert.equal(o32.startOdometer, undefined);
  // нормальный выезд №33
  state.draft = { assignedId: 'o33' }; state.orderStep = 'departAssignedOdometer';
  sb.acceptDepart(286147);
  assert.equal(o33.departOdometer, 286147);
  assert.ok(o33.departAt);
  assert.equal(state.orderStep, 'idle');
  // нормальное прибытие №33
  state.draft = { assignedId: 'o33' }; state.orderStep = 'arriveAssignedOdometer';
  sb.acceptArrive(286150);
  assert.equal(o33.startOdometer, 286150);
  assert.equal(state.orderStep, 'idle');
  assert.ok(added.some((m) => /Выехал · заказ №33/.test(m.text)));
});

test('guard-модуль подключён в DRIVER_EMPLOYEE до шагов рейса', () => {
  const boot = read('boot-loader.js');
  const guardAt = boot.indexOf('driver-order-step-guard.js');
  const stepsAt = boot.indexOf('driver-cabinet-part10-steps.js');
  assert.ok(guardAt > 0, 'guard должен быть в списке DRIVER_EMPLOYEE');
  assert.ok(stepsAt > guardAt, 'guard загружается раньше beginDepart');
});
