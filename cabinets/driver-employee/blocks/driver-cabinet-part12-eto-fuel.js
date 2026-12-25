/* АРМАДА driver-cabinet — топливо и ЕТО: цена литра, сохранение смены на сервер, ответы про заправку, порожний пробег после. Фаза 7.4: деление driver-cabinet-part12.js, перенос без изменений. */
const DEFAULT_FUEL_PRICE_PER_LITER=80;
function lastFuelPricePerLiter(plate, exceptId){
  const scored=[];
  allOrders()
    .filter(o=>o.id!==exceptId && o.fuelPricePerLiter!=null && +o.fuelPricePerLiter>0)
    .forEach(o=>{
      scored.push({
        price:+o.fuelPricePerLiter,
        samePlate: plate && o.vehiclePlate===plate ? 1 : 0,
        t: new Date(o.closedAt||o.createdAt).getTime()
      });
    });
  (state.shifts||[])
    .filter(s=>s && s.id!==exceptId && s.fuelPricePerLiter!=null && +s.fuelPricePerLiter>0
      && (!plate || s.vehiclePlate===plate))
    .forEach(s=>{
      scored.push({
        price:+s.fuelPricePerLiter,
        samePlate: plate && s.vehiclePlate===plate ? 1 : 0,
        t: new Date(s.endedAt||s.startedAt||0).getTime()
      });
    });
  scored.sort((a,b)=> (b.samePlate-a.samePlate) || (b.t-a.t));
  return scored.length?scored[0].price:null;
}
async function driverFlushPersistAndPushServer(logLabel, flushOpts){
  if(typeof persistLocalOnly==='function') persistLocalOnly();
  // №187: вход логиста/заказчика в другой вкладке этого сайта подменил вход водителя — не молчать, смену не терять
  const foreignRole=typeof API_BASE!=='undefined'&&API_BASE&&typeof armadaApiTokenRole==='function'?armadaApiTokenRole():'';
  if(foreignRole==='admin'||foreignRole==='customer'){
    console.warn(logLabel, 'foreign_role_token', foreignRole);
    return { ok:false, foreignRole, message:'Вход водителя сброшен: в другой вкладке открыт кабинет логиста или заказчика. Нажмите «Выход» и войдите снова как водитель — данные смены сохранены на телефоне.' };
  }
  if(typeof API_BASE!=='undefined'&&API_BASE&&typeof persistDriverShiftImmediate==='function'
    &&typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='driver'){
    try{
      const r=await persistDriverShiftImmediate(flushOpts&&flushOpts.shift?{ shift:flushOpts.shift }:{});
      if(r&&(r.ok||r.skipped)){
        if(typeof applySyncPushSuccess==='function') applySyncPushSuccess();
        else syncStatus='ok';
        return { ok:true, rev:r.rev, serverEndedAt:r.serverEndedAt };
      }
      if(r&&r.offline){
        if(typeof applySyncPushFailure==='function') applySyncPushFailure(new Error('offline'), logLabel);
        return { ok:false, offline:true, message:'Нет связи с сервером' };
      }
      const msg=r&&(r.message||r.err)?String(r.message||r.err):'driver_shift_sync_failed';
      if(typeof applySyncPushFailure==='function') applySyncPushFailure(new Error(msg), logLabel);
      else console.warn(logLabel, msg);
      return { ok:false, message:msg };
    }catch(err){
      if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, logLabel);
      else console.warn(logLabel, err);
      return { ok:false, message:err&&err.message?String(err.message):'Ошибка сохранения' };
    }
  }
  if(typeof pushServerStateQueued!=='function') return { ok:true, skipped:true };
  clearTimeout(persistTimer);
  try{
    await pushServerStateQueued();
    if(typeof applySyncPushSuccess==='function') applySyncPushSuccess();
    else syncStatus='ok';
    return { ok:true };
  }catch(err){
    if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, logLabel);
    else { syncStatus='error'; console.warn(logLabel, err); }
    return { ok:false, message:err&&err.message?String(err.message):'Ошибка сохранения' };
  }
}
function finishEtoFuelStep(refueled, price, liters, fuelType, fuelFull){
  const shift=state.shift;
  if(!shift) return;
  const p=price!=null && +price>0?+price:resolveFuelPriceWithoutRefuel(shift.vehiclePlate, null);
  shift.etoRefueled=!!refueled;
  shift.fuelPricePerLiter=p;
  const remBase=typeof resolveFuelRemainingBefore==='function'?resolveFuelRemainingBefore(shift.vehiclePlate, null, null):null;
  if(refueled){
    const l=+liters;
    shift.fuelLiters=l;
    shift.fuelType=driverFuelTypeResolved(fuelType||(state.draft&&state.draft.etoFuelType));
    shift.refuelFull=!!fuelFull;
    shift.fuelRemainingLiters=remBase!=null?remBase+l:l;
  } else {
    shift.fuelLiters=0;
    shift.fuelType=null;
    shift.refuelFull=null;
    shift.fuelRemainingLiters=remBase!=null?remBase:0;
  }
  state.etoFuelSub=null;
  state.step='gur';
  add('bot','Проверьте и укажите уровень жидкости ГУР:\n• Максимум\n• Середина\n• Минимум');
  state.error=''; upsertShift();
  bumpDataEpoch('eto-fuel');
  driverFlushPersistAndPushServer('PB eto fuel push');
  renderInput();
}
function answerEtoRefuel(yes){
  if(state.step!=='fuel') return;
  if(yes){
    add('driver','Заправлялся');
    add('bot','Укажите марку топлива и стоимость литра (₽/л).');
    state.etoFuelSub='price';
    state.draft=state.draft||{};
    state.draft.etoFuelType=driverFuelTypeResolved(state.draft.etoFuelType);
    state.draft.etoFuelFull=!!state.draft.etoFuelFull;
  } else {
    add('driver','Не заправлялся');
    const plate=state.shift&&state.shift.vehiclePlate;
    const prev=lastFuelPricePerLiter(plate, state.shift&&state.shift.id);
    const price=prev ?? DEFAULT_FUEL_PRICE_PER_LITER;
    if(prev!=null) add('bot',`Заправки не было — цена литра с прошлой заправки: ${fmt(price)} ₽/л.`);
    else add('bot',`Заправки не было — подставлена цена по умолчанию: ${fmt(price)} ₽/л.`);
    finishEtoFuelStep(false, price, 0);
    return;
  }
  state.error=''; upsertShift(); renderInput();
}
function resolveFuelPriceWithoutRefuel(plate, exceptId){
  return lastFuelPricePerLiter(plate, exceptId) ?? DEFAULT_FUEL_PRICE_PER_LITER;
}
function answerRefuel(yes){
  add('driver', yes?'Да':'Нет');
  if(yes){
    state.orderStep='fuelPrice'; state.error='';
    state.draft=state.draft||{};
    state.draft.orderFuelType=driverFuelTypeResolved(state.draft.orderFuelType);
    state.draft.orderFuelFull=!!state.draft.orderFuelFull;
    upsertShift(); renderInput(); return;
  }
  const order=openOrder();
  const prev=lastFuelPricePerLiter(order&&order.vehiclePlate, order&&order.id);
  const price=prev ?? DEFAULT_FUEL_PRICE_PER_LITER;
  if(prev!=null){
    add('bot',`Заправки не было — цена литра с прошлой заправки: ${fmt(price)} ₽/л.`);
  } else {
    add('bot',`Заправки не было — подставлена цена по умолчанию: ${fmt(price)} ₽/л.`);
  }
  askClosingEmptyAfter(false, price, null);
}
function askClosingEmptyAfter(refueled, price, liters, fuelType, fuelFull){
  // Статус «Закрыт» сразу после заправки — не ждём одометр стоянки (из‑за него зависали).
  const order=orderBeingClosed();
  if(order && !state.draft.closingOrderId) state.draft.closingOrderId=order.id;
  state.draft.closeRefueled=refueled; state.draft.fuelPrice=price; state.draft.closeLiters=liters;
  state.draft.closeFuelType = refueled?driverFuelTypeResolved(fuelType||(state.draft.orderFuelType)):null;
  state.draft.closeFuelFull = refueled?!!fuelFull:false;
  const end=state.draft.closeOdo;
  state.draft.parkingAfterOdo=(end!=null)?end:state.draft.parkingAfterOdo;
  state.draft.parkingAt=state.draft.endAt||new Date().toISOString();
  proceedCloseAfterUnloading(refueled, price, liters, state.draft.closeFuelType, state.draft.closeFuelFull);
}
