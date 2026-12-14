/* АРМАДА кабинет водителя — километраж дня, связка порожнего пробега, биржа, одометр ЕТО, ночь с грузом, автозакрытые смены. Фаза 7.3 (часть 9): перенос из app.js без изменений. */
function driverExchangeEnabled(name){
  const d=state.drivers.find(x=>x.name===name);
  return !!(d&&d.exchangeEnabled);
}

/** Нижняя граница одометра ЕТО: прошлая смена, карточка авто, подсказки смены. */
function driverEtoOdometerMin(shift){
  if(!shift) return null;
  const plate=shift.vehiclePlate;
  const cid=shift.ownCompanyId||null;
  const driverId=shiftAssignedDriverId(shift)||(typeof driverSessionDriverId==='function'?driverSessionDriverId():'');
  const parts=[];
  if(shift.etoOdometerSuggest!=null && +shift.etoOdometerSuggest>=0) parts.push(+shift.etoOdometerSuggest);
  if(shift.lastOdometerPoint!=null && +shift.lastOdometerPoint>=0) parts.push(+shift.lastOdometerPoint);
  if(driverId && plate){
    const ps=previousShiftOdometerForPlate(plate, cid, driverId);
    if(ps!=null) parts.push(+ps);
  }
  const fb=fallbackOdometerForPlate(plate, cid);
  if(fb!=null) parts.push(+fb);
  return parts.length?Math.max(...parts):null;
}

/**
 * Единый км для UI водителя (главная, история): сначала смена, иначе сумма рейсов;
 * при сбое ЕТО — «—» и подсказка. Начисление ₽ не трогаем.
 */
function driverDayKmDisplay(shift, orders){
  const list=Array.isArray(orders)?orders:[];
  const implausible=driverShiftKmImplausible(shift);
  let tripSum=0;
  let any=false;
  list.forEach(o=>{
    const t=driverOrderTripKm(o);
    if(t!=null){ tripSum+=t; any=true; }
  });
  const shiftKm=driverShiftDayKm(shift);
  if(shiftKm!=null && shiftKm>0) return { km: shiftKm, hint: '' };
  if(any) return { km: Math.round(tripSum), hint: implausible?'проверьте одометр ЕТО':'' };
  if(shiftKm!=null) return { km: shiftKm, hint: '' };
  if(implausible) return { km: null, hint: 'проверьте одометр ЕТО' };
  return { km: 0, hint: '' };
}

function isSameMoscowDay(iso, now){
  if(!iso) return false;
  const n=now||new Date();
  return moscowDayKey(iso)===moscowDayKey(n);
}

/** Порог «пробег без смены» (км), настройка кабинета; по умолчанию 5. */
function cabinetOdometerGapWithoutShiftKm(spaceId){
  const sp=spaceId?(state.spaces||[]).find(x=>x&&x.id===spaceId):null;
  const raw=(sp&&sp.settings&&sp.settings.odometerGapWithoutShiftKm!=null)
    ? sp.settings.odometerGapWithoutShiftKm
    : (state.settings&&state.settings.odometerGapWithoutShiftKm!=null?state.settings.odometerGapWithoutShiftKm:5);
  const n=+raw;
  return Number.isFinite(n)&&n>=0?n:5;
}

/** Автозакрытая смена этой машины без одометра стоянки (последняя по autoClosedAt). */
function findAutoClosedShiftNeedingOdoForPlate(plate, companyId){
  if(!plate) return null;
  return (state.shifts||[])
    .filter(s=>s&&shiftNeedsOdometerAfterAutoClose(s)
      && sameVehiclePlate(s.vehiclePlate, plate)
      && (!companyId||!s.ownCompanyId||s.ownCompanyId===companyId))
    .sort((a,b)=>new Date(b.autoClosedAt||b.endedAt)-new Date(a.autoClosedAt||a.endedAt))[0]||null;
}

/** Автозакрытые смены текущего водителя без одометра стоянки (только driverId). */
function driverAutoClosedShiftsNeedingOdo(){
  if(typeof DRIVER==='undefined'||!DRIVER) return [];
  const driverId=currentDriverSessionId();
  if(!driverId) return [];
  return (state.shifts||[]).filter(s=>{
    if(!s||!shiftNeedsOdometerAfterAutoClose(s)) return false;
    return shiftBelongsToDriverSession(s, driverId, typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null);
  });
}

/** «До стоянки» предыдущего = «нулевой до» нового (один и тот же путь между заказами). */
function linkEmptyAfterFromNextEmptyBefore(nextOrder){
  if(!nextOrder || nextOrder.emptyKmBefore==null) return null;
  const prev=findOrderAwaitingEmptyAfterLink(nextOrder);
  if(!prev) return null;
  prev.emptyKmAfter=Math.max(0, +nextOrder.emptyKmBefore||0);
  prev.emptyAfterLinkedFromNext=true;
  prev.linkEmptyAfterToNext=false;
  if(nextOrder.arrivedAt) prev.parkingAt=nextOrder.arrivedAt;
  else if(!prev.parkingAt) prev.parkingAt=new Date().toISOString();
  recomputeOrderTimes(prev);
  applyClientTariff(prev);
  bumpDataEpoch('link-empty-after');
  upsertOrder(prev);
  return prev;
}

function markStaysLoadedOvernight(o){
  o.staysLoadedOvernight=true;
  o.overnightNights=(o.overnightNights>0?+o.overnightNights:0)+1;
}
