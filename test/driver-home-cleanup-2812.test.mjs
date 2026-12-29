/** /v Главная (28.12.2026): без «Создать заказ сам», без карточки ЕТО при пройденном ЕТО,
 *  без «Мои заявки · Закрытые»; «Закрыть смену» — только без активных заказов.
 *  /o/ (owner_driver): создание заказа осталось. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF0Sandbox, seedF0World, completeEto, setDriverSession } from './f0-eto-harness.mjs';
import { readDriverCabinetSource } from './driver-cabinet-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');

async function renderHome(orders, opts = {}) {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван');
  await completeEto(sb, { odo: 100000, fuel: 50 });
  vm.runInNewContext(read('cabinets/driver-employee/blocks/driver-cabinet-part07-render.js'), sb, {
    filename: 'driver-cabinet-part07-render.js',
  });
  sb.renderEtoPanel = () => {};
  sb.updateDriverEtoBadge = () => {};
  sb.renderDriverBanner = () => {};
  sb.updateDriverChrome = () => {};
  sb.syncDriverMainVisibility = () => {};
  sb.wireInput = () => {};
  sb.driverEtoFlowStep = () => null;
  sb.shiftAwaitingClose = () => false;
  sb.ARMADA_DRIVER_TODAY = '2026-12-28T10:00:00+03:00';
  sb.state.orders = orders;
  sb.state.shift.driverId = 'drv-staff';
  sb.$('input-bar');
  sb.$('driver-banner');
  if (opts.banner) sb.$('driver-banner').classList.contains = () => true;
  vm.runInNewContext('renderInput()', sb);
  return sb;
}

const assignedToday = {
  id: 'o33',
  sequentialNumber: 33,
  driverId: 'drv-staff',
  driverName: 'Иванов Иван',
  vehicleAt: '2026-12-28T11:00:00+03:00',
  createdAt: '2026-12-27T08:00:00+03:00',
};

test('/v: «Создать заказ сам» и её обработчик убраны из наёмного кабинета', () => {
  const src = readDriverCabinetSource();
  assert.doesNotMatch(src, /id="create-order"/);
  assert.doesNotMatch(src, /Создать заказ сам/);
  assert.doesNotMatch(src, /\bstartCreateOrder\b/);
});

test('/v: старая ветка самозаказа не создаёт заказ', async () => {
  const sb = await renderHome([]);
  sb.isOwnerDriverCabinetMode = () => false;
  sb.state.draft = { plate: 'А111АА77', loading: 'A', unloading: 'B', dayNumber: 1 };
  sb.state.orderStep = 'transportDocMode';
  const before = (sb.state.orders || []).length;
  sb.finishOrder('B');
  assert.equal((sb.state.orders || []).length, before);
  assert.equal(sb.state.orderStep, 'idle');
  assert.deepEqual(JSON.parse(JSON.stringify(sb.state.draft)), {});
});

test('/v Главная: при активном заказе нет «Закрыть смену» и «Создать заказ сам», «Выехал» на месте', async () => {
  const sb = await renderHome([assignedToday], { banner: true });
  const html = sb.$('input-bar').innerHTML;
  assert.doesNotMatch(html, /id="close-shift"/);
  assert.doesNotMatch(html, /id="create-order"/);
  assert.match(html, /class="primary depart-assigned" data-id="o33"/);
  assert.match(html, /Выехал · заказ №33/);
  sb.startCloseShift();
  assert.match(sb.state.error, /Сначала завершите заказ №33/);
  assert.notEqual(sb.state.orderStep, 'closeShiftParking');
});

test('/v Главная: без активных заказов «Закрыть смену» есть и закрытие идёт через заправку', async () => {
  const sb = await renderHome([]);
  const html = sb.$('input-bar').innerHTML;
  assert.match(html, /id="close-shift"/);
  assert.doesNotMatch(html, /id="create-order"/);
  sb.startCloseShift();
  assert.equal(sb.state.error, '');
  assert.equal(sb.state.orderStep, 'closeShiftFuelAsk');
  sb.answerYesNo(false);
  assert.equal(sb.state.orderStep, 'closeShiftParking');
});

test('/v Главная: будущий заказ не блокирует «Закрыть смену» (гейт закрытия), отменённый — тоже', async () => {
  const future = await renderHome([{
    id: 'oFuture', sequentialNumber: 947, driverId: 'drv-staff', driverName: 'Иванов Иван',
    vehicleAt: '2026-12-29T09:00:00+03:00', createdAt: '2026-12-28T06:00:00+03:00', status: 'assigned',
  }]);
  assert.match(future.$('input-bar').innerHTML, /id="close-shift"/, 'будущий заказ (подача завтра) не блокирует закрытие смены');
  future.startCloseShift();
  assert.equal(future.state.error, '');
  assert.equal(future.state.orderStep, 'closeShiftFuelAsk');
  const cancelled = await renderHome([{
    id: 'oCancelled', sequentialNumber: 946, driverId: 'drv-staff', driverName: 'Иванов Иван',
    vehicleAt: '2026-12-28T09:00:00+03:00', cancelledAt: '2026-12-28T06:30:00.000Z', status: 'cancelled',
  }]);
  assert.match(cancelled.$('input-bar').innerHTML, /id="close-shift"/);
});

test('/v Главная: ЕТО-карточка только пока не пройден; закрытые заказы — не на Главной', () => {
  const sb = {
    console, setTimeout, clearTimeout, JSON, Math, Date, Object, Array, String, Number, Set, Map, RegExp, Error, isFinite, isNaN,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame(fn) { fn(); },
    document: {
      readyState: 'loading', addEventListener() {}, removeEventListener() {},
      documentElement: { classList: { add() {}, remove() {}, contains() { return false; } } },
      getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; },
      createElement() { return { setAttribute() {}, innerHTML: '', style: {}, querySelectorAll() { return []; }, appendChild() {}, insertBefore() {} }; },
    },
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-unified-ui.js'), sb, {
    filename: 'driver-unified-ui.js',
  });
  const done = sb.drvUniHomeExtraHtml({ hasShift: true, etoDone: true, admitted: true });
  assert.equal(done, '', 'при пройденном ЕТО на Главной только чип в шапке');
  assert.doesNotMatch(done, /Мои заявки|Закрытые/);
  const notDone = sb.drvUniHomeExtraHtml({ hasShift: true, etoDone: false, plate: 'О 535 МВ 198' });
  assert.match(notDone, /Пройти ЕТО/);
  assert.match(notDone, /data-drv-uni-eto="1"/);
  assert.match(notDone, /class="primary drv-uni-eto-cta"/);
  assert.doesNotMatch(notDone, /Открыть ЕТО|Допущен на линию/);
  assert.doesNotMatch(notDone, /Мои заявки|Закрытые/);
  const src = read('cabinets/driver-employee/blocks/driver-unified-ui.js');
  assert.doesNotMatch(src, /drv-uni-recent-card|data-drv-uni-orders/);
  assert.match(read('cabinets/driver-employee/blocks/driver-cabinet-part15.js'), /driverClosedOrdersHtml\(closed\)/);
});

test('/o/ (owner_driver): создание заказа частником осталось', () => {
  const ownerCreate = read('cabinets/owner-driver/blocks/owner-driver-cabinet-part03.js');
  assert.match(ownerCreate, /id="od-top-create"/);
  assert.match(ownerCreate, /Создать заказ/);
  const ownerOrders = read('cabinets/owner-driver/blocks/owner-driver-cabinet-part07-orders.js');
  assert.match(ownerOrders, /function ownerDriverSubmitCreateOrder/);
  assert.match(ownerOrders, /ownerDriverFinishOrder/);
  const boot = read('boot-loader.js');
  assert.match(boot, /'cabinets\/owner-driver\/blocks\/owner-driver-cabinet-part07-orders\.js'/);
});
