import { srcWithModules } from './src-with-modules.mjs';
/** БАГ #290: перевозчик взял заказ с биржи — заказ должен стать «своим» и появиться в /o «Рейсы».
 *  claim ставит driverId/ownFleetDriverId/carrierDriverId/carrierVehicleId;
 *  узкий фолбэк orderBelongsToDriver для owner_driver (partnerSpaceId наш, driverId пуст) — не открывает чужие наёмным;
 *  день заказа в /o — по подаче (vehicleAt), не createdAt. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel);
const moscowDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

// 1) claim проставляет id водителя и ТС
{
  const alerts = [];
  const order = { id: 'ex1', onExchange: true, ownCompanyId: 'cust', sequentialNumber: 7, spaceId: 'sp-cust' };
  const veh = { id: 'veh1', plate: 'В603СА47', payloadTons: 3.5 };
  const upserts = [];
  const ctx = vm.createContext({
    console, Math, JSON, String, Number, Array, Object, Date, Promise, setTimeout,
    state: { vehicles: [veh], drivers: [{ id: 'drv1', name: 'Иванов' }], orders: [order], shift: { vehiclePlate: veh.plate } },
    alert: (m) => alerts.push(m),
    DRIVER: 'Иванов',
    ownerDriverIsMyFirmOrder: () => false, ownerDriverSpaceId: () => 'od-space',
    billingGuard: () => ({ ok: true }),
    ownerDriverOwnCompany: () => ({ id: 'myco', name: 'ИП Иванов' }),
    ownerDriverFleetVehicles: () => [veh],
    ownerDriverLinkedAdmin: () => null,
    findCompanyById: () => null,
    findDriverRecord: () => ({ id: 'drv1', name: 'Иванов' }),
    vehicleFitsOrder: () => true,
    uuid: () => 'u1', routeText: () => 'A-B',
    driverPercent: () => 30, driverPhone: () => '',
    stampOrderDriverPhone() {}, syncOrderDocsOnAssign() {}, ensureOrderDocs() {},
    ensureTripContractFromTransportApp() {}, bumpDataEpoch() {},
    upsertOrder: (o) => upserts.push(o.id), persist() {}, renderOwnerDriverExchange() {},
  });
  vm.runInContext(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part05-exchange.js'), ctx);
  ctx.ownerDriverClaimExchangeOrder('ex1');
  assert.equal(order.onExchange, false, 'заказ взят');
  assert.equal(order.driverId, 'drv1', 'driverId проставлен');
  assert.equal(order.ownFleetDriverId, 'drv1', 'ownFleetDriverId проставлен');
  assert.equal(order.carrierDriverId, 'drv1', 'carrierDriverId проставлен');
  assert.equal(order.carrierVehicleId, 'veh1', 'carrierVehicleId проставлен');
  assert.deepEqual([...upserts], ['ex1']);
}

// 2) orderBelongsToDriver: owner_driver видит взятый с биржи заказ без driverId (partnerSpaceId наш)
{
  const src = srcWithModules('app.js');
  const fn = (n) => src.match(new RegExp(`function ${n}\\([\\s\\S]*?\\n\\}`))[0];
  const helpers = [
    fn('orderAssignedDriverId'), fn('driverSessionDriverId'),
    fn('orderBelongsToDriver'), fn('ownerDriverClaimedOrderDriverId'),
    'function healOrderDriverAssignment(){return false;}',
    'function findDriverRecord(){return null;}',
    'function samePersonName(a,b){return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();}',
  ].join('\n');
  const storage = new Map();
  storage.set('armada_driver_session_v1', JSON.stringify({ id: 'drv-owner', name: 'Иванов', companyId: 'myco' }));
  const order = { id: 'o1', driverName: 'Иванов', executorType: 'partner', partnerSpaceId: 'od-space' };
  const ctx = vm.createContext({
    state: { drivers: [{ id: 'drv-owner', name: 'Иванов', companyId: 'myco', spaceId: 'od-space' }], orders: [order] },
    localStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    DRIVER: 'Иванов', DRIVER_COMPANY_ID: 'myco',
    ownerDriverTrustedSpaceId: () => 'od-space',
    ownerDriverSessionRecord: () => ({ id: 'drv-owner', name: 'Иванов' }),
    armadaApiTokenRole: () => 'owner_driver',
  });
  vm.createContext(ctx);
  vm.runInContext(helpers, ctx);
  assert.equal(ctx.orderBelongsToDriver(order), true, 'owner_driver видит свой взятый заказ (фолбэк)');
  assert.equal(ctx.orderBelongsToDriver({ ...order, partnerSpaceId: 'other-space' }), false, 'чужой space не виден');
  assert.equal(ctx.orderBelongsToDriver({ ...order, executorType: 'own' }), false, 'не partner — фолбэк не срабатывает');
}

// 3) hired driver (/v) не видит чужой partner-заказ через фолбэк
{
  const src = srcWithModules('app.js');
  const fn = (n) => src.match(new RegExp(`function ${n}\\([\\s\\S]*?\\n\\}`))[0];
  const helpers = [
    fn('orderAssignedDriverId'), fn('driverSessionDriverId'),
    fn('orderBelongsToDriver'), fn('ownerDriverClaimedOrderDriverId'),
    'function healOrderDriverAssignment(){return false;}',
    'function findDriverRecord(){return null;}',
    'function samePersonName(a,b){return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();}',
  ].join('\n');
  const storage = new Map();
  storage.set('armada_driver_session_v1', JSON.stringify({ id: 'drv-hired', name: 'Сидоров', companyId: 'cust' }));
  const order = { id: 'o1', driverName: 'Иванов', executorType: 'partner', partnerSpaceId: 'od-space' };
  const ctx = vm.createContext({
    state: { drivers: [{ id: 'drv-hired', name: 'Сидоров', companyId: 'cust' }], orders: [order] },
    localStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    DRIVER: 'Сидоров', DRIVER_COMPANY_ID: 'cust',
    // наёмный водитель: ownerDriverTrustedSpaceId не определена (не owner_driver)
  });
  vm.createContext(ctx);
  vm.runInContext(helpers, ctx);
  assert.equal(ctx.orderBelongsToDriver(order), false, 'наёмный водитель не видит чужой заказ');
}

// 4) день заказа в /o — по подаче (vehicleAt), будущий заказ — «завтра», не createdAt
{
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000);
  const tomorrowKey = moscowDay(tomorrow);
  const todayKey = moscowDay(now);
  assert.notEqual(tomorrowKey, todayKey, 'тест: завтра отличается от сегодня');
  const ctx = vm.createContext({ console, Intl, Date, String, Number, Math, JSON, Object, Array });
  // moscowDayKey (календарный день МСК)
  vm.runInContext(read('core/app/app-load-driver-schedule-seen-b.js'), ctx);
  // orderServiceDayKey (единый день заказа: vehicleAt → closedAt → date → createdAt)
  vm.runInContext(read('core/order/order-day-revenue.js'), ctx);
  vm.runInContext(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part02-fuel.js'), ctx);
  const future = { vehicleAt: tomorrow.toISOString(), createdAt: now.toISOString() };
  assert.equal(ctx.ownerDriverOrderDayIso(future), tomorrowKey, 'будущий: день подачи (завтра), не createdAt');
  const noVehicleAt = { createdAt: now.toISOString(), date: '2026-12-30' };
  assert.equal(ctx.ownerDriverOrderDayIso(noVehicleAt), '2026-12-30', 'date предпочтительнее createdAt');
}

console.log('owner-driver-claim-exchange-order-290.test.mjs OK');
