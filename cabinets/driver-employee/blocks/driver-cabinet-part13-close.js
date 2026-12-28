/* АРМАДА driver-cabinet — закрытие заказа: после выгрузки, подпись Т4, финализация. Фаза 7.4: деление driver-cabinet-part13.js, перенос без изменений. */
function proceedCloseAfterUnloading(refueled, price, liters, fuelType, fuelFull){
  const order=orderBeingClosed();
  if(state.draft){
    if(fuelType!=null) state.draft.closeFuelType=driverFuelTypeResolved(fuelType);
    if(fuelFull!=null) state.draft.closeFuelFull=!!fuelFull;
  }
  if(!order){ state.error='Нет открытого заказа'; renderInput(); return; }
  if(typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(order, {silent:true});
  const etrnGate=typeof canCloseOrderEtrnMessage==='function'?canCloseOrderEtrnMessage(order):null;
  if(etrnGate && typeof orderEtrnNeedsT4BeforeClose==='function' && orderEtrnNeedsT4BeforeClose(order)){
    // №129: водитель не подписывает T4 — только НЭП «груз сдал» (шаг closingSignT4 → кнопка «Подписать»)
    add('bot', etrnGate);
    state.orderStep='closingSignT4';
    state.error='';
    upsertShift(); renderInput();
    return;
  }
  if(etrnGate){ state.error=etrnGate; renderInput(); return; }
  finalizeClose(refueled, price, liters, fuelType, fuelFull);
}
function acceptClosingSignT4(){
  const order=orderBeingClosed();
  if(!order){ state.error='Нет открытого заказа'; renderInput(); return; }
  const pre=typeof canCloseOrderEtrnMessage==='function'?canCloseOrderEtrnMessage(order):null;
  if(pre && !(typeof orderEtrnNeedsT4BeforeClose==='function' && orderEtrnNeedsT4BeforeClose(order))){
    state.error=pre; renderInput(); return;
  }
  if(typeof orderEtrnNeedsT4BeforeClose==='function' && orderEtrnNeedsT4BeforeClose(order)){
    // №129: НЭП водителя «груз сдал»; T4 подпишет перевозчик (логист), T3 — грузополучатель
    if(typeof driverConfirmEtrnNep!=='function'||!(typeof driverConfirmEtrnNepAllLegs==='function'?driverConfirmEtrnNepAllLegs(order.id,'unload'):driverConfirmEtrnNep(order.id,'unload'))){
      state.error='Не удалось сохранить «Груз сдал»'; renderInput(); return;
    }
    add('driver','Груз сдал · подпись водителя');
  }
  retryFinalizeAfterT4Sign();
}
function retryFinalizeAfterT4Sign(){
  const order=orderBeingClosed();
  if(!order){ state.error='Нет открытого заказа'; renderInput(); return; }
  if(typeof orderEtrnNeedsT4BeforeClose==='function' && orderEtrnNeedsT4BeforeClose(order)){
    state.error='T4 ещё не подписан — повторите подпись.'; renderInput(); return;
  }
  const ref=!!state.draft.closeRefueled;
  finalizeClose(ref, state.draft.fuelPrice||null, state.draft.closeLiters||null);
}
function finalizeClose(refueled,price,liters,fuelType,fuelFull){
  const order=orderBeingClosed(); if(!order){state.error='Нет открытого заказа';renderInput();return;}
  const tripGate=typeof canCloseOrderMessage==='function'?canCloseOrderMessage(order):null;
  if(tripGate){ state.error=tripGate; renderInput(); return; }
  const etrnGate=typeof canCloseOrderEtrnMessage==='function'?canCloseOrderEtrnMessage(order):null;
  if(etrnGate){
    if(typeof orderEtrnNeedsT4BeforeClose==='function' && orderEtrnNeedsT4BeforeClose(order)){
      state.orderStep='closingSignT4';
    }
    state.error=etrnGate; renderInput(); return;
  }
  const end=state.draft.closeOdo!=null?state.draft.closeOdo:order.endOdometer;
  if(end==null || order.startOdometer==null){state.error='Нет одометра на выгрузке';renderInput();return;}
  state.draft.closeOdo=end;
  if(end<order.startOdometer){state.error=`Одометр окончания меньше начала (${order.startOdometer})`;renderInput();return;}
  const loaded=end-order.startOdometer;
  if(typeof routeDriverCloseAdvance==='function'){ // 23.12 кругорейс: закрываем только последнюю точку
    const nxt=routeDriverCloseAdvance(order);
    if(nxt){ state.error=`Точка пройдена. Следующая точка — ${typeof rpdKindLabel==='function'?rpdKindLabel(nxt):''}: ${nxt.address||''}`; renderInput(); return; }
  }
  const now=new Date().toISOString();
  const parkAt=state.draft.parkingAt||now;
  order.endOdometer=end; order.loadedKm=loaded; order.refueled=refueled; order.closedAt=parkAt;
  order.endAt=state.draft.endAt||now;
  order.staysLoadedOvernight=null;
  if(refueled){
    order.fuelPricePerLiter=price; order.fuelLiters=liters; order.fuelTotalCost=round2(price*liters);
    order.fuelType=driverFuelTypeResolved(fuelType||(state.draft&&state.draft.closeFuelType)||order.fuelType);
    order.refuelFull=!!(fuelFull!=null?fuelFull:(state.draft&&state.draft.closeFuelFull));
  } else {
    // Без заправки: ₽/л с прошлой заправки, иначе 80 ₽/л (для расчёта ГСМ)
    order.fuelLiters=null;
    order.fuelPricePerLiter=(price!=null && price>0)?price:resolveFuelPriceWithoutRefuel(order.vehiclePlate, order.id);
    order.fuelTotalCost=null;
  }
  const park=state.draft.parkingAfterOdo;
  if(park!=null && park>=end){
    order.emptyKmAfter=Math.max(0, park-end);
    order.parkingAt=parkAt;
    if(state.shift) state.shift.lastOdometerPoint=park;
  } else {
    order.emptyKmAfter=order.emptyKmAfter!=null?order.emptyKmAfter:0;
    order.parkingAt=order.parkingAt||parkAt;
    if(state.shift) state.shift.lastOdometerPoint=end;
  }
  recomputeOrderTimes(order);
  // Факт часов с грузом — подсказка для тарифа, если админ ещё не ввёл
  if(order.timeLoadedHours!=null && !(order.workHours>0)){
    order.workHours=order.timeLoadedHours;
  }
  applyFuelRemainingOnClose(order, state.shift, refueled?liters:null);
  applyClientTariff(order);
  if(typeof onOrderClosedBilling==='function') onOrderClosedBilling(order);
  bumpDataEpoch('finalize-close');
  upsertOrder(order);
  // Водителю не показываем км до стоянки, расход топлива и ₽/л — только админу.
  const times=orderTimesText(order);
  add('bot',`Заказ №${order.sequentialNumber} закрыт.\nОдометр окончания: ${end}${times?'\n'+times:''}\nЗП по заказу появится в «Заявки» после расчёта администратором.`);
  markCloseShiftReminder();
  // Одометр окончания уже в смене — не спрашиваем его ещё раз
  const closedId=order.id;
  const closedEnd=end;
  // Помним, что вопрос про заправку уже задавали в этом закрытии (чтобы не спросить дважды в «Куда дальше?»)
  const refuelAsked=!!(state.draft && state.draft.closeRefueled!==undefined);
  state.draft={postCloseOrderId:closedId, closeOdo:closedEnd};
  if(refuelAsked) state.draft.closeRefuelAsked=true;
  state.orderStep='postCloseWhere';
  state.error='';
  add('bot','Куда дальше? Если на стоянку — затем закройте смену. Одометр окончания уже сохранён.');
  upsertShift();
  persist();
  clearTimeout(persistTimer);
  pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB close push'); else { syncStatus='error'; console.warn('PB close push', err); } });
  renderInput();
  if(typeof renderDriverHome==='function') renderDriverHome();
}
/** После закрытия: следующий заказ / стоянка / уже на стоянке — без повторного одометра. */
