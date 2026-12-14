/* АРМАДА driver-cabinet — незакрытая вчерашняя смена: найти, закрыть одометром, открыть новую (фаза 7.3, 02.11).
 * Перенесено без изменений из app.js: функции нужны только кабинету водителя (и частника). */
function findPreviousDayOpenShift(driverName){
  const drvId=sessionDriverIdForName(driverName);
  if(!drvId) return null;
  const today=localDayKey(new Date());
  return (state.shifts||[])
    .filter(s=>s && !s.endedAt && !s.abandoned
      && shiftAssignedDriverId(s)===drvId
      && localDayKey(s.startedAt) && localDayKey(s.startedAt)<today
      && !shiftHasBlockingOpenOrder(s))
    .sort((a,b)=>new Date(b.startedAt)-new Date(a.startedAt))[0]||null;
}
/** Закрыть вчерашние смены одометром ЕТО — только тот же водитель и та же машина. */
function closePreviousDayShiftsWithOdo(driverName, parkOdo, plate){
  const drvId=sessionDriverIdForName(driverName);
  if(!drvId || !plate || parkOdo==null || Number.isNaN(+parkOdo)) return false;
  const today=localDayKey(new Date());
  const park=+parkOdo;
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s || s.endedAt) return;
    if(shiftAssignedDriverId(s)!==drvId) return;
    if(!s.vehiclePlate || !sameVehiclePlate(s.vehiclePlate, plate)) return;
    const day=localDayKey(s.startedAt);
    if(!day || day>=today) return;
    if(shiftHasBlockingOpenOrder(s)) return;
    const min=s.lastOdometerPoint??s.odometer;
    if(min!=null && park<+min) return;
    if(sealForgottenOpenShift(s, park)){
      syncVehicleOdometerFromShift(s);
      changed=true;
    }
  });
  return changed;
}
/**
 * Вчерашние открытые смены без активных заказов.
 * Без одометра стоянки по умолчанию не закрываем — ждём ввод с утреннего ЕТО.
 * allowGuessOdo: угадать стоянку по lastOdometerPoint (только если явно нужно).
 */
function sealPreviousDayOpenShiftsForDriver(driverName, opts){
  const drvId=sessionDriverIdForName(driverName);
  if(!drvId) return false;
  const today=localDayKey(new Date());
  const allowGuessOdo=!!(opts&&opts.allowGuessOdo);
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s || s.endedAt) return;
    if(shiftAssignedDriverId(s)!==drvId) return;
    const day=localDayKey(s.startedAt);
    if(!day || day>=today) return;
    if(shiftHasBlockingOpenOrder(s)) return;
    if(s.parkingOdometer==null && !allowGuessOdo) return;
    if(sealForgottenOpenShift(s)) changed=true;
  });
  return changed;
}
/** Закрыть вчера → открыть сегодня: спросить одометр (станет и стоянкой, и ЕТО). */
function beginClosePrevAndOpenNew(prevShift){
  if(!prevShift || prevShift.endedAt) return false;
  if(state.orderStep==='closePrevShiftParking' && state.draft&&state.draft.closePrevShiftId===prevShift.id){
    renderInput(); return true;
  }
  state.pendingClosePrevShiftId=prevShift.id;
  state.step='closePrevThenOpen';
  state.orderStep='closePrevShiftParking';
  state.draft={
    closePrevShiftId:prevShift.id,
    plate:prevShift.vehiclePlate||null,
    prevMinOdo:prevShift.lastOdometerPoint??prevShift.odometer??null
  };
  // Не держим state.shift на вчерашней — иначе upsertShift затрёт закрытие
  if(state.shift && state.shift.id===prevShift.id) state.shift=null;
  const last=state.draft.prevMinOdo;
  const dayLabel=dayOnly(prevShift.startedAt);
  const plateHint=prevShift.vehiclePlate?` Авто: ${prevShift.vehiclePlate}.`:'';
  const lastHint=last!=null?` Последний одометр вчера: ${last}.`:'';
  if(!(state.messages||[]).length) state.messages=[];
  const already=(state.messages||[]).some(m=>/ещё открыта — одометр стоянки/i.test(String(m.text||'')));
  if(!already){
    add('driver','Открыть смену');
    add('bot',`Смена за ${dayLabel} ещё открыта — одометр стоянки не указан.${plateHint}${lastHint}\nВведите одометр сейчас: им закроем вчерашнюю смену и начнём сегодняшнюю ЕТО на той же машине.`);
  }
  state.error='';
  renderChat(); renderInput();
  if(typeof maybeAutoOpenEtoTab==='function') maybeAutoOpenEtoTab();
  return true;
}
function acceptClosePrevThenOpen(value){
  const id=state.draft&&state.draft.closePrevShiftId;
  const prev=(state.shifts||[]).find(s=>s && s.id===id);
  if(!prev || prev.endedAt){
    state.error='Вчерашняя смена уже закрыта. Откройте смену ещё раз.';
    state.orderStep='idle'; state.step='idle'; state.draft={};
    renderInput(); return;
  }
  const plate=prev.vehiclePlate||(state.draft&&state.draft.plate)||null;
  let min=prev.lastOdometerPoint??prev.odometer??(state.draft&&state.draft.prevMinOdo);
  const etoMin=typeof driverEtoOdometerMin==='function'?driverEtoOdometerMin({ vehiclePlate:plate, ownCompanyId:prev.ownCompanyId, driverName:prev.driverName||DRIVER, lastOdometerPoint:min, etoOdometerSuggest:min }):null;
  if(etoMin!=null && (min==null || +etoMin>+min)) min=etoMin;
  if(min!=null && value<+min){
    state.error=`Одометр не может быть меньше последнего известного (${min})`;
    renderInput(); return;
  }
  add('driver',String(value));
  sealForgottenOpenShift(prev, value);
  syncVehicleOdometerFromShift(prev);
  if(plate && typeof applyMorningEtoToAutoClosedShift==='function'){
    applyMorningEtoToAutoClosedShift(plate, prev.ownCompanyId||null, value).then(r=>{
      if(!r||!r.applied) return;
      if(r.kmWithoutShift>0){
        add('bot',`Пробег без смены: ${r.kmWithoutShift} км (утро ${r.morningOdometer}). Логисту на разбор.`);
      }
      bumpDataEpoch('morning-eto-auto-close-odo');
      persist(); if(typeof renderChat==='function') renderChat();
    }).catch(()=>{});
  }
  // Новая смена: тот же одометр = ЕТО до выезда
  state.shift={
    id:uuid(), startedAt:new Date().toISOString(), vehiclePlate:plate,
    odometer:value, lastOdometerPoint:value, etoOdometerSuggest:value,
    orders:[], messages:[], endedAt:null, parkingOdometer:null, completedAt:null,
    driverName:DRIVER
  };
  stampShiftOwner(state.shift, DRIVER, plate);
  state.messages=(state.messages||[]).slice();
  state.shift.messages=state.messages;
  state.orderStep='idle'; state.draft={}; state.error='';
  state.pendingClosePrevShiftId=null;
  const dayLabel=dayOnly(prev.startedAt);
  if(plate){
    state.step='fuel';
    add('bot',`Смена за ${dayLabel} закрыта (стоянка ${value}). Сегодняшняя открыта, авто ${plate}. Одометр ЕТО: ${value}.\nВведите остаток топлива в литрах.`);
  } else {
    state.step='chooseVehicle';
    add('bot',`Смена за ${dayLabel} закрыта (стоянка ${value}). Выберите автомобиль на сегодня — одометр ЕТО уже ${value}.`);
  }
  bumpDataEpoch('close-prev-open-new');
  upsertShift(); persist();
  clearTimeout(persistTimer);
  pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB close-prev'); else { syncStatus='error'; console.warn('PB close-prev', err); } });
  renderChat(); renderInput();
  if(typeof maybeAutoOpenEtoTab==='function') maybeAutoOpenEtoTab();
}
function healDuplicateOpenShifts(keep){
  if(!keep) return;
  const keepScore=etoProgressScore(keep);
  const keepDay=localDayKey(keep.startedAt);
  (state.shifts||[]).forEach(s=>{
    if(s.id===keep.id || s.endedAt) return;
    const keepDrv=shiftAssignedDriverId(keep);
    const sDrv=shiftAssignedDriverId(s);
    if(keepDrv && sDrv && keepDrv!==sDrv) return;
    if(!keepDrv || !sDrv) return;
    if(keep.ownCompanyId && s.ownCompanyId && s.ownCompanyId!==keep.ownCompanyId) return;
    const sDay=localDayKey(s.startedAt);
    // Смена прошлого дня при более новой — одометр ЕТО только если та же машина
    if(sDay && keepDay && sDay<keepDay){
      if(!shiftHasBlockingOpenOrder(s)){
        const sameCar=keep.vehiclePlate && s.vehiclePlate && sameVehiclePlate(keep.vehiclePlate, s.vehiclePlate);
        if(sameCar){
          const park=keep.odometer??keep.lastOdometerPoint??keep.parkingOdometer;
          sealForgottenOpenShift(s, park);
          syncVehicleOdometerFromShift(s);
        }
        // другая машина — не подставляем чужой одометр
      }
      return;
    }
    // Не трогаем смену с большим прогрессом ЕТО
    if(etoProgressScore(s)>keepScore) return;
    // Пустой незавершённый дубль — abandoned
    if(!isEtoDone(s) && !(s.orders||[]).length){
      s.endedAt=new Date().toISOString();
      s.abandoned=true;
      return;
    }
    // Два «живых» дубля одного дня — оставляем keep, второй закрываем
    if(sDay && keepDay && sDay===keepDay && !shiftHasBlockingOpenOrder(s)){
      sealForgottenOpenShift(s);
    }
  });
}
