/* Общий код приложения (app.js): healAllOrders, kmParkingToEnd, tripKmForFuel … — перенесено из app.js без изменений, фаза 7.4. */
function healAllOrders(){
  let changed=false;
  if(purgeDeadOrdersEverywhere()) changed=true;
  if(healStuckClosing()) changed=true;
  if(healStuckOrderSteps()) changed=true;
  (state.orders||[]).forEach(o=>{
    if(healFalseClosedInboxOrder(o)) changed=true;
  });
  (state.shifts||[]).forEach(s=>{
    (s.orders||[]).forEach(o=>{
      if(healFalseClosedInboxOrder(o)) changed=true;
    });
  });
  if(hydrateOrdersFromMessages()) changed=true;
  (state.orders||[]).forEach(o=>{
    if(healOrderCancellationCanonical(o)) changed=true;
    if(healPhantomPortalClose(o)) changed=true;
    if(typeof healTransportAppDriver==='function'&&healTransportAppDriver(o)) changed=true;
    if(healOrderCloseState(o)) changed=true;
    ensureOrderTimeStamps(o);
  });
  (state.shifts||[]).forEach(s=>{
    (s.orders||[]).forEach(o=>{
      if(healOrderCancellationCanonical(o)) changed=true;
      if(healFalseClosedInboxOrder(o)) changed=true;
      if(healOrderCloseState(o)) changed=true;
      ensureOrderTimeStamps(o);
    });
  });
  if(syncSequentialCounter()) changed=true;
  return changed;
}
function kmParkingToEnd(o){
  if(o.endOdometer!=null && o.previousOdometer!=null) return Math.max(0, o.endOdometer-o.previousOdometer);
  if(o.emptyKmBefore!=null || o.loadedKm!=null) return (o.emptyKmBefore||0)+(o.loadedKm||0);
  return null;
}
/** Км для списания топлива: полная цепочка; зеркальный «после» (тот же путь, что «нулевой до» следующего) не дублируем. */
function tripKmForFuel(o){
  if(o && o.emptyAfterLinkedFromNext){
    const has=o.emptyKmBefore!=null||o.loadedKm!=null;
    if(has) return (o.emptyKmBefore||0)+(o.loadedKm||0);
    return kmParkingToEnd(o);
  }
  const total=dayTotal(o);
  if(total!=null) return total;
  return kmParkingToEnd(o);
}
/** Предыдущий закрытый заказ, ждущий «до стоянки» от следующего. */
function findOrderAwaitingEmptyAfterLink(nextOrder){
  if(!nextOrder) return null;
  const pendingId=state.shift&&state.shift.pendingEmptyAfterOrderId;
  if(pendingId){
    const pending=orderById(pendingId);
    if(pending&&pending.closedAt&&pending.endOdometer!=null
      && pending.id!==nextOrder.id
      && (pending.linkEmptyAfterToNext||String(pendingId)===String(pending.id))){
      return pending;
    }
  }
  const plate=nextOrder.vehiclePlate||'';
  const drvId=orderAssignedDriverId(nextOrder)||sessionDriverIdForName(DRIVER||'');
  const list=(state.orders||[])
    .filter(o=>o && o.closedAt && o.endOdometer!=null && o.linkEmptyAfterToNext
      && o.id!==nextOrder.id
      && (!plate || o.vehiclePlate===plate)
      && (!drvId || orderAssignedDriverId(o)===drvId))
    .sort((a,b)=>new Date(b.closedAt)-new Date(a.closedAt));
  return list[0]||null;
}
/* linkEmptyAfterFromNextEmptyBefore → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
/** Остаток до заказа: прошлый заказ по авто, иначе ЕТО смены. Не подставляем 80 л. */
function lastFuelRemainingLiters(plate, exceptId){
  const scored=allOrders()
    .filter(o=>o.id!==exceptId && o.fuelRemainingLiters!=null && +o.fuelRemainingLiters>=0 && (!plate||o.vehiclePlate===plate))
    .map(o=>({o, t:new Date(o.closedAt||o.createdAt).getTime()}))
    .sort((a,b)=>b.t-a.t);
  return scored.length?+scored[0].o.fuelRemainingLiters:null;
}
function resolveFuelRemainingBefore(plate, exceptId, shiftFuel){
  const prev=lastFuelRemainingLiters(plate, exceptId);
  if(prev!=null) return prev;
  if(shiftFuel!=null && +shiftFuel>=0) return +shiftFuel;
  return null;
}
/** Пересчитать остаток: до − расход [+ залито]. Без исходного остатка — null. */
function computeFuelRemainingAfter(before, tripKm, consPer100, refillLiters){
  if(before==null || !(before>=0)) return null;
  if(tripKm==null || !(consPer100>=0)) return null;
  const used=round2(tripKm*consPer100/100);
  const add=(refillLiters!=null && +refillLiters>0)?+refillLiters:0;
  return round2(Math.max(0, before-used+add));
}
/* applyFuelRemainingOnClose → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/** Ставка для ЗП / подушки / прибыли — всегда наличные */
function selectedRate(o){
  if(o.rateCash!=null) return o.rateCash;
  return o.freight??null;
}
/** Ставка по форме клиента (документы) */
function clientRate(o){
  if(o.paymentForm==='withVat') return o.rateWithVat??selectedRate(o);
  if(o.paymentForm==='withoutVat') return o.rateWithoutVat??selectedRate(o);
  if(o.paymentForm==='cash') return o.rateCash??selectedRate(o);
  return selectedRate(o);
}
function billableKm(o, estimateOverride){
  if(o.loadedKm!=null && +o.loadedKm>0) return +o.loadedKm;
  const est=estimateOverride!=null?estimateOverride:o.estimateKm;
  if(est!=null && +est>0) return +est;
  return null;
}
function emptyKmOf(o){ return (o.emptyKmBefore||0)+(o.emptyKmAfter||0); }
function totalOrderKm(o){
  const has=o.emptyKmBefore!=null||o.loadedKm!=null||o.emptyKmAfter!=null;
  if(has) return (o.emptyKmBefore||0)+(o.loadedKm||0)+(o.emptyKmAfter||0);
  if(o.estimateKm>0) return +o.estimateKm;
  return null;
}
/** Км в пакете: парк → доставка → парк (нулевой до + груз + нулевой после). */
function packageKmOf(o){
  if(o.emptyKmBefore!=null || o.loadedKm!=null || o.emptyKmAfter!=null)
    return (o.emptyKmBefore||0)+(o.loadedKm||0)+(o.emptyKmAfter||0);
  if(o.estimateKm>0) return +o.estimateKm;
  return 0;
}
function amountsFromPerKmCash(perKmCash, km){
  if(!(perKmCash>0) || !(km>0)) return null;
  return fillRatesFrom('cash', round2(perKmCash*km));
}
function overnightStorageCash(o){
  const rate=+o.overnightStorageRateCash;
  const nights=+o.overnightNights;
  if(!(rate>0) || !(nights>0)) return 0;
  return round2(rate*nights);
}
/** База ЗП/подушки: ставка нал минус ночное хранение (ответственность компании). */
function payrollRate(o){
  const rate=selectedRate(o);
  if(rate==null) return null;
  return round2(Math.max(0, rate-overnightStorageCash(o)));
}
/* markStaysLoadedOvernight → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
function fleetClientTariffForOrder(o){
  const fr=typeof globalThis!=='undefined'?globalThis.armadaFleetRates:null;
  if(!fr||!o||!o.ownCompanyId) return null;
  const mode=fr.orderPricingMode?fr.orderPricingMode(o):null;
  const rawMode=String(o.orderPricingMode||o.pricingMode||'').trim().toLowerCase();
  const useFleet=
    mode==='trip'&&((fr.orderTripPrice&&fr.orderTripPrice(o)!=null)||rawMode==='trip')
    ||mode==='hourly'&&rawMode==='hourly'
    ||mode==='shift'&&orderHasExplicitShiftPricing(o);
  if(!useFleet) return null;
  const co=findCompanyById(o.ownCompanyId);
  if(!co) return null;
  const veh=fr.vehicleForOrderPricing?fr.vehicleForOrderPricing(o, o.ownCompanyId):null;
  if(!veh) return null;
  const km=+(o.routeKm||o.estimateKm||0)||packageKmOf(o)||0;
  // «поздняя» — от момента заявки (placedAt; у незакрытой без счёта — createdAt), как в ориентире заказчика
  const priced=typeof orderPricingView==='function'?orderPricingView(o):o;
  const fq=fr.calculateOrderPrice(veh, co, priced, {distanceKm:km>0?km:null, now:quotePricingNow(o)});
  if(!fq||!(fq.total>0)) return null;
  const modeLabel=mode==='trip'?'рейс':mode==='hourly'?'почасовая':'смена';
  return {fq, modeLabel};
}
