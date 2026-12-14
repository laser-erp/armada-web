/* Функции из core/order/order-guards.js (armadaActiveDriverName, shiftLocalMergeAllowed, shiftPreserveOnDriverPrune, pruneLocalShiftsAbsentFromRemote …) — перенесено без изменений, фаза 7.4. Грузится ДО core/order/order-guards.js. */

function armadaActiveDriverName(){
  const g=typeof globalThis!=='undefined'?globalThis:null;
  if(g&&g.DRIVER) return g.DRIVER;
  return typeof DRIVER!=='undefined'?DRIVER:null;
}

/** Локальную открытую смену не подмешивать, если она не этого водителя или «призрак» без driverId. */
function shiftLocalMergeAllowed(ls){
  if(!ls||!ls.id) return false;
  const driverName=armadaActiveDriverName();
  if(ls.endedAt){
    if(driverName&&typeof shiftBelongsToDriver==='function'&&!shiftBelongsToDriver(ls)) return false;
    return true;
  }
  if(driverName){
    if(typeof shiftBelongsToDriver!=='function'||!shiftBelongsToDriver(ls)) return false;
    if(typeof shiftAssignedDriverId==='function'&&!shiftAssignedDriverId(ls)) return false;
  }
  return true;
}

function shiftPreserveOnDriverPrune(s){
  if(!s||!s.id) return false;
  if(s.endedAt) return true;
  if(typeof shiftBelongsToDriver!=='function'||!shiftBelongsToDriver(s)) return false;
  if(s._entityRev==null||s._localPendingSync===true) return true;
  return false;
}

/** После sync: открытые смены, которых нет в ответе сервера, закрыть локально (призрак / закрыта на сервере). */
function pruneLocalShiftsAbsentFromRemote(remote){
  if(!remote||typeof remote!=='object'||!Array.isArray(remote.shifts)) return false;
  if(!armadaActiveDriverName()) return false;
  const remoteIds=new Set(remote.shifts.filter(s=>s&&s.id).map(s=>s.id));
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s||s.endedAt||remoteIds.has(s.id)) return;
    if(shiftPreserveOnDriverPrune(s)) return;
    s.endedAt=new Date().toISOString();
    s.abandoned=true;
    changed=true;
  });
  if(state.shift&&!state.shift.endedAt&&!remoteIds.has(state.shift.id)&&!shiftPreserveOnDriverPrune(state.shift)){
    state.shift.endedAt=new Date().toISOString();
    state.shift.abandoned=true;
    state.shift=null;
    changed=true;
  }else if(state.shift&&state.shift.id){
    const canon=(state.shifts||[]).find(x=>x&&x.id===state.shift.id);
    if(canon&&canon.endedAt) state.shift=null;
  }
  return changed;
}

/** Закрыть локальные открытые смены, не принадлежащие текущему водителю. */
function pruneDriverGhostOpenShifts(){
  if(!armadaActiveDriverName()||typeof shiftBelongsToDriver!=='function') return false;
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s||s.endedAt||shiftBelongsToDriver(s)) return;
    s.endedAt=new Date().toISOString();
    s.abandoned=true;
    changed=true;
  });
  if(state.shift&&!state.shift.endedAt&&!shiftBelongsToDriver(state.shift)){
    state.shift.endedAt=new Date().toISOString();
    state.shift.abandoned=true;
    state.shift=null;
    changed=true;
  }
  return changed;
}
