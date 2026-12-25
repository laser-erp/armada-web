/** F0: марка топлива и «до полного» в /v. Без выбора — ДТ, сценарий не блокируется. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadF0Sandbox, seedF0World } from './f0-eto-harness.mjs';

function todayIso(){
  const d=new Date(); d.setHours(8,0,0,0); return d.toISOString();
}
function fuelShift(sb){
  sb.state.shift={id:'sh-fuel',startedAt:todayIso(),vehiclePlate:'А111АА77',odometer:1000};
  sb.state.step='fuel'; sb.state.etoFuelSub='choose';
}
function fillPriceLiters(sb){
  sb.__numEl.value='55'; sb.submitNumber();
  sb.__numEl.value='40'; sb.submitNumber();
}

test('ЕТО: выбраны АИ-95 и «до полного» — сохраняются в смену', () => {
  const sb=loadF0Sandbox(); seedF0World(sb); fuelShift(sb);
  sb.answerEtoRefuel(true);
  assert.equal(sb.state.draft.etoFuelType,'ДТ'); // по умолчанию, пока не выбрали
  sb.driverSelectFuelType('#eto-body','eto','АИ-95');
  sb.driverSelectFuelFull('#eto-body','eto',true);
  fillPriceLiters(sb);
  assert.equal(sb.state.shift.fuelType,'АИ-95');
  assert.equal(sb.state.shift.refuelFull,true);
  assert.equal(sb.state.shift.fuelLiters,40);
});

test('ЕТО: без выбора — ДТ и «не до полного»', () => {
  const sb=loadF0Sandbox(); seedF0World(sb); fuelShift(sb);
  sb.answerEtoRefuel(true);
  fillPriceLiters(sb);
  assert.equal(sb.state.shift.fuelType,'ДТ');
  assert.equal(sb.state.shift.refuelFull,false);
  assert.equal(sb.state.step,'gur');
});

function setupOrder(){
  const sb=loadF0Sandbox(); seedF0World(sb);
  const order={id:'o-fuel',sequentialNumber:1,vehiclePlate:'А111АА77',driverName:'Иванов Иван',
    startOdometer:1000,endOdometer:1100,loadedKm:100,createdAt:todayIso(),acceptedAt:todayIso(),departAt:todayIso(),
    arrivedAt:todayIso(),loadedAt:todayIso(),loadedDepartAt:todayIso(),endAt:todayIso(),priceForClient:15000,paymentForm:'cash'};
  const shift={id:'sh-order',startedAt:todayIso(),vehiclePlate:'А111АА77',odometer:990,orders:[order]};
  sb.state.orders=[order]; sb.state.shifts=[shift]; sb.state.shift=shift;
  sb.state.step='done'; sb.state.orderStep='askRefuel'; sb.state.error='';
  sb.state.draft={closingOrderId:'o-fuel',closeOdo:1100,endAt:todayIso(),parkingAfterOdo:1120,parkingAt:todayIso()};
  sb.canCloseOrderMessage=()=>null;
  sb.canCloseOrderEtrnMessage=()=>null;
  sb.ensureEtrnForOrder=()=>{};
  sb.routeDriverCloseAdvance=()=>null;
  sb.applyFuelRemainingOnClose=()=>{};
  sb.applyClientTariff=()=>{};
  sb.onOrderClosedBilling=()=>{};
  sb.recomputeOrderTimes=()=>{};
  sb.orderTimesText=()=> '';
  sb.markCloseShiftReminder=()=>{};
  sb.upsertOrder=()=>{};
  sb.renderInput=()=>{};
  sb.renderDriverHome=()=>{};
  sb.pushServerStateQueued=()=>Promise.resolve();
  return {sb,order};
}

test('заказ: выбраны АИ-95 и «до полного» — сохраняются при закрытии', () => {
  const {sb,order}=setupOrder();
  sb.answerRefuel(true);
  assert.equal(sb.state.orderStep,'fuelPrice');
  assert.equal(sb.state.draft.orderFuelType,'ДТ'); // по умолчанию
  sb.driverSelectFuelType('#input-bar','order','АИ-95');
  sb.driverSelectFuelFull('#input-bar','order',true);
  sb.__numEl.value='55'; sb.submitNumber();
  assert.equal(sb.state.orderStep,'fuelAmount');
  sb.__numEl.value='40'; sb.submitNumber();
  assert.equal(order.fuelType,'АИ-95');
  assert.equal(order.refuelFull,true);
  assert.equal(order.fuelLiters,40);
  assert.equal(order.fuelPricePerLiter,55);
});

test('заказ: без выбора — ДТ и «не до полного»', () => {
  const {sb,order}=setupOrder();
  sb.answerRefuel(true);
  sb.__numEl.value='55'; sb.submitNumber();
  sb.__numEl.value='40'; sb.submitNumber();
  assert.equal(order.fuelType,'ДТ');
  assert.equal(order.refuelFull,false);
});
