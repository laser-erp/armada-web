/* АРМАДА кабинет водителя — напоминание о закрытии смены, ЕТО авто-закрытой смены, «забытая» смена. Фаза 7.3 (часть 5): перенос из app.js без изменений. */
async function enableDriverNotifications(){
  if(!driverNotifySupported()){ alert('Уведомления в этом браузере недоступны'); return false; }
  let perm=Notification.permission;
  if(perm!=='granted'){
    try{ perm=await Notification.requestPermission(); }catch(_){ perm='denied'; }
  }
  const ok=perm==='granted';
  setDriverNotifyWanted(ok);
  if(!ok) alert(perm==='denied'?'Разрешите уведомления в настройках телефона / Safari.':'Не удалось включить уведомления');
  return ok;
}

/** Включить напоминание закрыть смену (после закрытия заказа / «на стоянку»). */
function markCloseShiftReminder(){
  state.pendingCloseShiftReminder=true;
  if(state.shift) state.shift.pendingCloseShiftReminder=true;
}

function clearCloseShiftReminder(){
  state.pendingCloseShiftReminder=false;
  if(state.shift) state.shift.pendingCloseShiftReminder=false;
}

/** Мягкое напоминание в чат (не чаще раза в 30 мин). */
function maybeNudgeCloseShift(force){
  if(!DRIVER || !shiftAwaitingClose()) return false;
  if(state.orderStep && state.orderStep!=='idle') return false;
  const last=state.closeShiftNudgeAt || (state.shift && state.shift.closeShiftNudgeAt);
  if(!force && last && (Date.now()-new Date(last).getTime())<30*60*1000) return false;
  const recent=(state.messages||[]).slice(-6).some(m=>/не забудьте.*закрыть смену|закройте смену|«Закрыть смену»/i.test(String(m.text||'')));
  if(!force && recent) return false;
  add('bot','Не забудьте закрыть смену: нажмите «Закрыть смену» и введите одометр на стоянке. Иначе день останется открытым.');
  state.closeShiftNudgeAt=new Date().toISOString();
  if(state.shift) state.shift.closeShiftNudgeAt=state.closeShiftNudgeAt;
  upsertShift();
  renderChat();
  return true;
}

/** Сбросить вчерашний ЕТО — утром осмотр заново (авто и lastOdometerPoint оставляем) */
function invalidateStaleEto(shift){
  if(!shift || shift.endedAt) return false;
  if(shift.lockEto) return false; // ручной перенос / водитель уже в пути — не трогаем
  if(shift.orderStep && shift.orderStep!=='idle') return false;
  if(isEtoDone(shift)) return false;
  const hadOldEto=!!(shift.completedAt || shift.odometer!=null || shift.fuelLiters!=null
    || shift.oil || shift.engineOilLevel || shift.gur || shift.coolant);
  if(!hadOldEto) return false;
  if(shift.completedAt && isSameLocalDay(shift.completedAt)) return false;
  if(!shift.completedAt && isSameLocalDay(shift.startedAt)) return false; // сегодня ещё идём по ЕТО
  if(etoFieldsComplete(shift) && isSameLocalDay(shift.startedAt)) return false;
  shift.completedAt=null;
  shift.odometer=null;
  shift.fuelLiters=null;
  shift.fuelRemainingLiters=null;
  shift.gur=null; shift.powerSteeringLevel=null;
  shift.coolant=null; shift.coolantLevel=null;
  shift.oil=null; shift.engineOilLevel=null;
  shift.light={};
  return true;
}

/**
 * Утренний одометр ЕТО / открытия смены на машине → конец автозакрытой смены этой машины.
 * При превышении порога: стоянка = последнее известное вчера, разница — kmWithoutShift.
 */
async function applyMorningEtoToAutoClosedShift(plate, companyId, morningOdometer){
  const s=findAutoClosedShiftNeedingOdoForPlate(plate, companyId);
  if(!s) return {applied:false};
  const morning=+morningOdometer;
  if(!Number.isFinite(morning)||morning<0) return {applied:false, message:'Некорректный одометр'};
  const lastKnown=lastKnownOdometerInShift(s);
  const threshold=cabinetOdometerGapWithoutShiftKm(shiftSpaceId(s));
  let park=morning;
  let kmWithout=null;
  if(lastKnown!=null&&morning>lastKnown+threshold){
    park=lastKnown;
    kmWithout=Math.round(morning-lastKnown);
  }
  const r=await commitAutoClosedShiftParkingOdometer(s, park, {
    source:'morning_eto',
    note:'одометр из утреннего ЕТО',
    kmWithoutShift:kmWithout,
    morningOdometer:morning,
  });
  if(!r.ok) return {applied:false, message:r.message};
  return {applied:true, shiftId:s.id, parkingOdometer:park, kmWithoutShift:kmWithout, morningOdometer:morning};
}

function maybeNotifyDriverAutoClosedShift(){
  const list=driverAutoClosedShiftsNeedingOdo();
  if(!list.length) return;
  const needle='Одометр запишется сам при следующем ЕТО этой машины';
  if((state.messages||[]).some(m=>String(m.text||'').includes(needle))) return;
  if(!(state.messages||[]).length) state.messages=[];
  state.messages.push({
    author:'bot',
    text:'Вчерашняя смена закрыта автоматически. Одометр запишется сам при следующем ЕТО этой машины.',
  });
}

/** Закрытая сегодня смена этого водителя на той же машине (для lockEto без повторного ЕТО). */
function findClosedShiftTodaySamePlate(plate){
  if(!plate||!DRIVER) return null;
  const drvId=sessionDriverIdForName(DRIVER);
  if(!drvId) return null;
  const today=localDayKey(new Date());
  return (state.shifts||[])
    .filter(s=>s&&s.endedAt&&s.vehiclePlate&&sameVehiclePlate(s.vehiclePlate, plate)
      && localDayKey(s.startedAt)===today
      && shiftAssignedDriverId(s)===drvId
      && isEtoDone(s))
    .sort((a,b)=>new Date(b.endedAt)-new Date(a.endedAt))[0]||null;
}

function copyEtoFieldsToShift(target, from){
  if(!target||!from) return;
  ['vehiclePlate','odometer','lastOdometerPoint','fuelLiters','fuelRemainingLiters','fuelPricePerLiter',
    'fuelType','refuelFull','etoRefueled','gur','powerSteeringLevel','coolant','coolantLevel','oil','engineOilLevel','light',
    'completedAt','etoOdometerSuggest'].forEach(k=>{
    if(from[k]!=null&&from[k]!=='') target[k]=from[k];
  });
  if(from.light&&typeof from.light==='object') target.light=structuredClone(from.light);
}

/**
 * Закрыть забытую открытую смену (водитель закрыл заказы, но не нажал «Закрыть смену»).
 * parkOverride — одометр с утреннего ЕТО / ввода стоянки.
 */
function sealForgottenOpenShift(s, parkOverride){
  if(!s || s.endedAt) return false;
  const park=parkOverride!=null && parkOverride!=='' ? +parkOverride
    : (s.parkingOdometer!=null ? +s.parkingOdometer
      : (s.lastOdometerPoint!=null ? +s.lastOdometerPoint : (s.odometer!=null ? +s.odometer : null)));
  if(park!=null && !Number.isNaN(park)){
    s.parkingOdometer=park;
    s.lastOdometerPoint=park;
    const closed=(s.orders||[]).filter(o=>o && o.closedAt && o.endOdometer!=null)
      .sort((a,b)=>new Date(a.closedAt)-new Date(b.closedAt));
    const last=closed[closed.length-1];
    if(last && !last.linkEmptyAfterToNext && !last.emptyAfterLinkedFromNext){
      last.emptyKmAfter=Math.max(0, park - (+last.endOdometer||0));
      upsertOrder(last);
    }
  }
  s.endedAt=new Date().toISOString();
  const hasOrders=(s.orders||[]).some(o=>o && !o.cancelled);
  // Пустую незавершённую — abandoned; с заказами/ЕТО — обычное закрытие
  s.abandoned=(!hasOrders && !etoFieldsComplete(s) && !s.completedAt) ? true : false;
  // Закрытие — и в таблицу смен (раньше только общая запись: смена в app_shifts оставалась открытой навсегда, 27.10 85a5a26f)
  if(typeof pushSealedShiftToEntity==='function') pushSealedShiftToEntity(s);
  return true;
}
