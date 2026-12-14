/**
 * Парк и ЕТО: одно правило «открытая смена»; супер в кабинете видит смены space.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');

function setSuperCabinet(spaceId) {
  // с 22.10 суперадмин — только со щитом (JWT после повторного PIN); здесь щит включён (имитация)
  vm.runInNewContext(
    `armadaAdminIsSuperSession = function () { return !!(currentAdmin && currentAdmin.isSuper); };
     currentAdmin = { id: 'admin-super', name: 'Супер', isSuper: true, spaceId: 'sp-super' };
     state.adminOwnerFilter = ${JSON.stringify(spaceId)};`,
    sb,
  );
}

sb.state.spaces = [
  { id: 'sp-armada', name: 'Армада', ownCompanyId: 'co-a' },
  { id: 'sp-other', name: 'Другой', ownCompanyId: 'co-o' },
];
sb.state.companies = [
  { id: 'co-a', name: 'ООО Армада', roles: ['own'], spaceId: 'sp-armada' },
  { id: 'co-o', name: 'Чужой', roles: ['own'], spaceId: 'sp-other' },
];
sb.state.vehicles = [{ id: 'v1', plate: 'А111АА77', companyId: 'co-a', spaceId: 'sp-armada' }];
sb.state.drivers = [{ id: 'd1', name: 'Иванов И.И.', companyId: 'co-a', spaceId: 'sp-armada' }];

const yesterday = new Date();
yesterday.setDate(yesterday.getDate() - 2);
yesterday.setHours(8, 0, 0, 0);

const abandonedOpen = {
  id: 'sh-ab',
  driverName: 'Иванов И.И.',
  vehiclePlate: 'А111АА77',
  startedAt: yesterday.toISOString(),
  endedAt: null,
  abandoned: true,
  orders: [{ id: 'o-ab' }],
};
const unclosedPast = {
  id: 'sh-past',
  driverName: 'Наволоцкий Е.Н.',
  vehiclePlate: 'А111АА77',
  ownCompanyId: 'co-a',
  spaceId: 'sp-armada',
  startedAt: yesterday.toISOString(),
  endedAt: null,
  abandoned: false,
  orders: [{ id: 'o1' }],
};
const openToday = {
  id: 'sh-today',
  driverName: 'Петров П.П.',
  vehiclePlate: 'А111АА77',
  ownCompanyId: 'co-a',
  spaceId: 'sp-armada',
  startedAt: new Date().toISOString(),
  endedAt: null,
  abandoned: false,
  orders: [{ id: 'o2' }],
};
const foreignOpen = {
  id: 'sh-foreign',
  driverName: 'Чужой В.',
  vehiclePlate: 'Б999ББ99',
  ownCompanyId: 'co-o',
  spaceId: 'sp-other',
  startedAt: new Date().toISOString(),
  endedAt: null,
  abandoned: false,
};

sb.state.shifts = [abandonedOpen, unclosedPast, openToday, foreignOpen];
sb.state.orders = [
  { id: 'o-ab', driverName: 'Иванов И.И.', vehiclePlate: 'А111АА77', createdAt: yesterday.toISOString() },
  { id: 'o1', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'А111АА77', createdAt: yesterday.toISOString() },
  { id: 'o2', driverName: 'Петров П.П.', vehiclePlate: 'А111АА77', createdAt: new Date().toISOString() },
];

assert.equal(sb.adminShiftOpenState(abandonedOpen), 'abandoned');
assert.equal(sb.adminShiftIsActiveOpen(abandonedOpen), false);
assert.equal(sb.adminShiftOpenState(unclosedPast), 'unclosed_past');
assert.equal(sb.adminShiftIsActiveOpen(unclosedPast), true);

setSuperCabinet('sp-armada');
assert.equal(sb.shiftBelongsToAdminView(unclosedPast), true);
assert.equal(sb.shiftBelongsToAdminView(foreignOpen), false);

const eto = sb.adminOpenShifts();
assert.equal(eto.length, 2, 'ЕТО: сегодня + незакрытая прошлого дня, без брошенной и чужой');
assert.ok(eto.some((s) => s.id === 'sh-past'));
assert.ok(eto.some((s) => s.id === 'sh-today'));

const { groups } = sb.buildAdminShiftDayGroups(sb.state.orders);
const byShift = new Map(groups.filter((g) => g.shift).map((g) => [g.shift.id, g]));
assert.equal(byShift.get('sh-ab').openShift, false);
assert.equal(byShift.get('sh-ab').shiftOpenState, 'abandoned');
assert.equal(byShift.get('sh-past').openShift, true);
assert.equal(byShift.get('sh-past').shiftOpenState, 'unclosed_past');
assert.equal(sb.adminShiftGroupUiState(byShift.get('sh-ab')).title, 'Брошена');
assert.equal(sb.adminShiftGroupUiState(byShift.get('sh-past')).title, 'Не закрыта');

const parkActive = groups.filter((g) => g.openShift && !sb.adminShiftGroupIsUnassigned(g)).length;
assert.equal(parkActive, eto.length, 'число активных смен в Парке = вкладка ЕТО');
assert.equal(sb.adminParkOpenShiftGroupCount(sb.state.orders), eto.length, 'helper parity');

// Заказы без смены — не «Открытая смена», только «Заказы водителя за день»
sb.state.orders.push({
  id: 'o-noshift',
  driverName: 'Сидоров С.С.',
  vehiclePlate: 'С333СС33',
  spaceId: 'sp-armada',
  ownCompanyId: 'co-a',
  createdAt: new Date().toISOString(),
});
const { groups: g2 } = sb.buildAdminShiftDayGroups(sb.state.orders);
const orphan = g2.find((g) => g.driverName === 'Сидоров С.С.' && !g.shift);
assert.ok(orphan, 'группа без смены');
assert.equal(orphan.openShift, false);
assert.equal(sb.adminShiftGroupUiState(orphan).title, 'Заказы водителя за день');

// entity-поля plate / openedAt / status open
const entityStyle = {
  id: 'sh-entity',
  driverName: 'Entity В.',
  plate: 'Е444ЕЕ44',
  openedAt: new Date().toISOString(),
  status: 'open',
  spaceId: 'sp-armada',
  ownCompanyId: 'co-a',
};
assert.equal(sb.adminShiftIsActiveOpen(entityStyle), true);
sb.state.shifts.push(entityStyle);
setSuperCabinet('sp-armada');
const eto2 = sb.adminOpenShifts();
assert.ok(eto2.some((s) => s.id === 'sh-entity'), 'entity-смена в ЕТО');

// Супер «Все кабинеты»: hub кладёт только открытые смены
setSuperCabinet('all');
sb.state.shifts = [openToday, foreignOpen];
sb.state._superDataMode = 'hub';
assert.equal(sb.adminOpenShifts().length, 2, 'супер all: обе открытые смены из hub');

console.log('admin-open-shift-parity.test.mjs: ok');
