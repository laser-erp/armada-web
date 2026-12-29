/* АРМАДА owner-driver-cabinet — выручка, расходы и прибыль частника (вместо «30 % от ставки»). З40. Только кабинет /o; у наёмного водителя «Заработок» прежний. */

/** Деньги: число или 0. */
function ownerDriverMoney(x){
  const n=+x;
  return Number.isFinite(n)?n:0;
}

/** Выручка и расходы по одному заказу: ставка 100 %, топливо (расчёт по пробегу или факт заправки). */
function ownerDriverOrderEconomics(o){
  if(!o) return {revenue:0, fuel:0, rent:0, profit:0, hasRate:false};
  const srv=typeof orderDayEconFor==='function'?orderDayEconFor(o.id):null;
  if(srv){
    const revenue=Number(srv.revenue)||0;
    return {revenue, fuel:Number(srv.fuel)||0, rent:Number(srv.rent)||0, profit:Number(srv.profit)||0, hasRate:revenue>0};
  }
  // #299: партнёрский заказ — сумма перевозчику = priceForCarrier; иначе выручка — как в «Итоге за день».
  const isPartner=String(o.executorType||'')==='partner'||!!(o.carrierCompanyId&&o.partnerSpaceId);
  const rate=isPartner&&typeof orderCarrierAmountRub==='function'?orderCarrierAmountRub(o):(typeof orderRevenueRub==='function'?orderRevenueRub(o):(typeof selectedRate==='function'?selectedRate(o):(o.rateCash!=null?o.rateCash:null)));
  const hasRate=rate!=null&&rate!==''&&Number(rate)>0;
  const revenue=hasRate?ownerDriverMoney(rate):0;
  let fuel=0;
  if(typeof metrics==='function'){
    try{ const m=metrics(o); fuel=ownerDriverMoney(m&&m.fuelCostCalc!=null?m.fuelCostCalc:o.fuelTotalCost); }catch(_){ fuel=ownerDriverMoney(o.fuelTotalCost); }
  }else fuel=ownerDriverMoney(o.fuelTotalCost);
  const rent=ownerDriverMoney(o.vehicleRent);
  return {revenue, fuel, rent, profit:revenue-fuel-rent, hasRate};
}

/** Итог за день: закрытые заказы дня + записи ТО/ремонта машин за этот день. Прибыль = выручка − топливо − аренда − ТО. */
function ownerDriverCalcEconomics(orders, vehicles, dayIso){
  let revenue=0, fuel=0, rent=0, count=0;
  (orders||[]).forEach(o=>{
    const e=ownerDriverOrderEconomics(o);
    if(!e.hasRate) return;
    revenue+=e.revenue; fuel+=e.fuel; rent+=e.rent; count++;
  });
  let service=0;
  (vehicles||[]).forEach(v=>{
    ((v&&v.maintenanceLogs)||[]).forEach(l=>{
      if(l&&String(l.date||'').slice(0,10)===dayIso) service+=ownerDriverMoney(l.total!=null?l.total:l.workCost);
    });
  });
  const expenses=fuel+rent+service;
  const round=x=>Math.round(x*100)/100;
  return {revenue:round(revenue), fuel:round(fuel), rent:round(rent), service:round(service), expenses:round(expenses), profit:round(revenue-expenses), orders:count};
}

/** Закрытые заказы частника за сегодня (как в driverHomeStats: заказы смены + созданные/закрытые сегодня). */
function ownerDriverTodayClosedOrders(){
  const todayKey=typeof moscowDayKey==='function'?moscowDayKey(new Date()):(typeof dayKeyFromIso==='function'?dayKeyFromIso(new Date().toISOString()):new Date().toISOString().slice(0,10));
  const s=(state.shift&&!state.shift.endedAt)?state.shift:(typeof findOpenShift==='function'?findOpenShift():null);
  const inShift=new Set(((s&&s.orders)||[]).map(o=>o&&o.id).filter(Boolean));
  return ownerDriverMyOrders().filter(o=>{
    if(!o||o.cancelledAt) return false;
    const day=inShift.has(o.id)||(typeof orderServiceDayKey==='function'?orderServiceDayKey(o):(typeof dayKeyFromIso==='function'?dayKeyFromIso(o.closedAt||o.createdAt):''))===todayKey;
    return day&&typeof looksClosedOrder==='function'&&looksClosedOrder(o);
  });
}

function ownerDriverMoneyLabel(x){
  const n=ownerDriverMoney(x);
  const f=typeof fmt==='function'?fmt(n):String(n);
  return f+' ₽';
}

/** Плитки главной: выручка, расходы, прибыль за сегодня. */
function ownerDriverEconomicsTilesHtml(){
  const todayIso=typeof moscowDayKey==='function'?moscowDayKey(new Date()):new Date().toISOString().slice(0,10);
  if(typeof orderDaySummaryPrefetch==='function') orderDaySummaryPrefetch([todayIso], ()=>{ if(typeof renderOwnerDriverHome==='function') renderOwnerDriverHome(); });
  const e=ownerDriverCalcEconomics(ownerDriverTodayClosedOrders(), ownerDriverFleetVehicles(), todayIso);
  const cls=e.profit<0?'warn':'accent';
  return `<div class="m"><span>Выручка сегодня</span><b>${esc(ownerDriverMoneyLabel(e.revenue))}</b></div>
      <div class="m"><span>Расходы (топливо, ТО)</span><b>${esc(ownerDriverMoneyLabel(e.expenses))}</b></div>
      <div class="m"><span>Прибыль сегодня</span><b class="${cls}">${esc(ownerDriverMoneyLabel(e.profit))}</b></div>`;
}

/** Строка под рейсом: выручка · топливо · прибыль. */
function ownerDriverTripEconomicsHtml(o){
  const e=ownerDriverOrderEconomics(o);
  if(!e.hasRate) return '';
  return `<div class="meta">Выручка ${esc(ownerDriverMoneyLabel(e.revenue))} · топливо ${esc(ownerDriverMoneyLabel(e.fuel))} · прибыль ${esc(ownerDriverMoneyLabel(e.profit))}</div>`;
}
