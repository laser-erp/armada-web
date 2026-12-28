/* Общий код приложения (app.js): loadDriverScheduleSeen, saveDriverScheduleSeen, driverOrderScheduleTag … — перенесено из app.js без изменений, фаза 7.4. */
function loadDriverScheduleSeen(){
  try{
    const raw=localStorage.getItem(DRIVER_SCHEDULE_SEEN_KEY);
    const m=raw?JSON.parse(raw):{};
    return m&&typeof m==='object'?m:{};
  }catch(_){ return {}; }
}
function saveDriverScheduleSeen(map){
  try{ localStorage.setItem(DRIVER_SCHEDULE_SEEN_KEY, JSON.stringify(map||{})); }catch(_){}
}
function driverOrderScheduleTag(o){
  if(!o||!o.id) return '';
  return `${o.vehicleAt||''}|${o.vehiclePlate||''}`;
}
function driverScheduleNotifyLine(o, prevTag){
  const num=o.sequentialNumber||'—';
  const when=o.vehicleAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.vehicleAt):'';
  const plate=String(o.vehiclePlate||'—').trim();
  const prevParts=String(prevTag||'').split('|');
  const prevWhen=prevParts[0]||'';
  const prevPlate=prevParts[1]||'';
  if(prevPlate&&plate&&prevPlate!==plate) return `№${num}: машина ${plate}, подача ${when}`;
  if(prevWhen&&prevWhen!==(o.vehicleAt||'')) return `№${num}: подача ${when}`;
  return `№${num}: обновление расписания`;
}
function maybeNotifyDriverScheduleUpdates(force){
  if(!DRIVER||!document.querySelector('#driver.show')) return;
  const orders=(state.orders||[]).filter(o=>{
    if(!o||o.cancelledAt) return false;
    if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return false;
    return typeof orderBelongsToDriver==='function'&&orderBelongsToDriver(o);
  });
  const seen=loadDriverScheduleSeen();
  const msgs=[];
  orders.forEach(o=>{
    if(!o||!o.id) return;
    const tag=driverOrderScheduleTag(o);
    const prev=seen[o.id];
    if(prev&&prev!==tag&&orderNeverStartedTrip(o)) msgs.push(driverScheduleNotifyLine(o, prev));
    seen[o.id]=tag;
  });
  saveDriverScheduleSeen(seen);
  if(!msgs.length) return;
  const showPush=typeof driverNotifyActive==='function'&&driverNotifyActive()&&(force||document.hidden);
  if(showPush&&typeof armadaShowNotification==='function'){
    armadaShowNotification('АРМАДА · расписание', msgs.slice(0,2).join(' · '), 'driver-schedule', 'driver');
  }
}
/** Системные напоминания, когда экран свёрнут / вкладка в фоне. */
function maybeDriverActionNotify(force){
  if(!DRIVER || !document.querySelector('#driver.show')) return;
  if(!force && !document.hidden) return;
  const enRoute=typeof awaitingArrive==='function'?awaitingArrive():[];
  const pending=typeof driverDepartQueue==='function'?driverDepartQueue():(typeof assignedPending==='function'?assignedPending():[]);
  const needClose=typeof shiftAwaitingClose==='function'?shiftAwaitingClose():false;
  if(enRoute && enRoute.length){
    const o=enRoute[0];
    driverNotify('АРМАДА · прибытие', `Заказ №${o.sequentialNumber}: отметьте «Прибыл на загрузку»`, 'arrive-'+o.id);
  } else if(pending && pending.length){
    const o=pending[0];
    driverNotify('АРМАДА · выезд', `Заказ №${o.sequentialNumber}: нажмите «Выехал»`, 'depart-'+o.id);
  } else if(needClose){
    driverNotify('АРМАДА · смена', 'Не забудьте закрыть смену и указать одометр на стоянке', 'close-shift');
  }
}
function updateDriverNetHint(){
  const el=$('driver-net'); if(!el) return;
  if(!DRIVER || !document.querySelector('#driver.show')){
    el.hidden=true; el.className='driver-net'; el.textContent=''; return;
  }
  if(navigator.onLine===false){
    el.hidden=false; el.className='driver-net show bad';
    el.textContent='Нет сети — смена и черновик сохранены на телефоне';
    return;
  }
  if(typeof syncOwnerSubscriptionWarning!=='undefined' && syncOwnerSubscriptionWarning){
    el.hidden=false; el.className='driver-net show';
    el.textContent=syncOwnerSubscriptionWarning;
    return;
  }
  if(syncStatus==='error'){
    el.hidden=false; el.className='driver-net show bad';
    const custom=typeof syncLastErrorMessage!=='undefined'&&syncLastErrorMessage;
    const human=custom?(typeof armadaUserFacingError==='function'?armadaUserFacingError(custom):custom):'';
    el.textContent=human||'Нет связи с сервером — данные на телефоне, отправим при появлении сети';
    return;
  }
  if(typeof syncPushDegraded!=='undefined' && syncPushDegraded && syncStatus==='ok'){
    el.hidden=false; el.className='driver-net show';
    el.textContent='Отправка на сервер — повторим автоматически';
    return;
  }
  if(typeof syncPullDegraded!=='undefined' && syncPullDegraded && syncStatus==='ok'){
    el.hidden=true;
    el.className='driver-net';
    el.textContent='';
    return;
  }
  if(syncStatus==='syncing'){
    el.hidden=false; el.className='driver-net show';
    el.textContent='Синхронизация…';
    return;
  }
  el.hidden=true; el.className='driver-net'; el.textContent='';
}
