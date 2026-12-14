/* Кабинет ТК: просроченные заявки, перенос времени подачи, смены в админ-виде (adminOrderIsOverdue … shiftBelongsToAdminView). Фаза 7.3, перенесено без изменений из app.js. */
/** Просроченная подача — отдельный список логиста (как бейдж в канбане). */
function adminOrderIsOverdue(o, nowMs){
  return typeof adminOrderPastPickup==='function'&&adminOrderPastPickup(o, nowMs);
}
/* adminOrderIsOverdue → cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js (фаза 7.3) */
function adminOverdueOrdersVisible(){
  const pool=(typeof canAdminSeeOrder==='function'&&typeof matchesOwnerFilter==='function')
    ? (state.orders||[]).filter(o=>canAdminSeeOrder(o)&&matchesOwnerFilter(o))
    : (state.orders||[]);
  return pool.filter(o=>adminOrderIsOverdue(o));
}
/* adminOverdueOrdersVisible → cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js (фаза 7.3) */
function adminOverdueOrdersCount(){
  return adminOverdueOrdersVisible().length;
}
/* adminOverdueOrdersCount → cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js (фаза 7.3) */
/** Перенос даты подачи с историей (уведомление заказчику — SSE order_pickup_rescheduled). */
async function rescheduleOrderVehicleAt(orderId, newVehicleAt, reason){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o||!newVehicleAt) return {ok:false, message:'Нет заказа или даты'};
  if(currentAdmin && typeof canAdminSeeOrder==='function'&&!canAdminSeeOrder(o)){
    return {ok:false, message:'Нет доступа'};
  }
  if(o.cancelledAt||(o.closedAt&&o.cancelReason)) return {ok:false, message:'Заказ отменён'};
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return {ok:false, message:'Заказ уже закрыт'};
  const prev=o.vehicleAt||null;
  if(prev===newVehicleAt) return {ok:false, message:'Дата не изменилась'};
  const hist=Array.isArray(o.vehicleAtHistory)?o.vehicleAtHistory.slice():[];
  const actor=typeof currentAdminCancelActor==='function'?currentAdminCancelActor():null;
  hist.push({
    at:new Date().toISOString(),
    from:prev,
    to:newVehicleAt,
    reason:String(reason||'').trim()||'Перенос даты',
    by:actor?{id:actor.id||'',name:actor.name||'',role:actor.role||'admin'}:{role:'admin'},
  });
  o.vehicleAtHistory=hist;
  o.vehicleAt=newVehicleAt;
  if(typeof computeFreeAt==='function') o.freeAt=computeFreeAt(newVehicleAt, o, typeof financeForOrder==='function'?financeForOrder(o):null);
  bumpDataEpoch('rescheduleVehicleAt');
  if(typeof persistAdminOrderImmediate==='function'){
    const r=await persistAdminOrderImmediate(o,{isNew:false});
    if(typeof persistLocalOnly==='function') persistLocalOnly();
    if(!r||!r.ok) return {ok:false, message:(r&&r.message)||'Не сохранилось'};
    return {ok:true};
  }
  persist();
  return {ok:true};
}
/* rescheduleOrderVehicleAt → cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js (фаза 7.3) */
/** Дозаполнить одометр после автозакрытия (логист или водитель). */
async function fillShiftParkingOdometerAfterAutoClose(shiftId, value){
  const s=(state.shifts||[]).find(x=>x&&x.id===shiftId);
  if(!s) return {ok:false, message:'Смена не найдена'};
  return commitAutoClosedShiftParkingOdometer(s, value, {source:'manual', note:'вручную логистом'});
}
/* fillShiftParkingOdometerAfterAutoClose → cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js (фаза 7.3) */
/** Видимость смены: супер в «Все кабинеты» — любая; в выбранном кабинете — как у логиста space. */
function shiftBelongsToAdminView(s){
  if(!s || !currentAdmin) return false;
  if(typeof adminSuperUiActive==='function' && adminSuperUiActive()) return true;
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  const viewSid=typeof catalogViewSpaceId==='function'?catalogViewSpaceId():null;
  const sid=shiftSpaceId(s);
  if(my && s.ownCompanyId && s.ownCompanyId===my.id) return true;
  if(s.ownerAdminId && s.ownerAdminId===currentAdmin.id) return true;
  if(viewSid && sid && sid===viewSid) return true;
  if(!viewSid && currentAdmin.spaceId && sid && sid===currentAdmin.spaceId) return true;
  if(my && s.vehiclePlate && typeof fleetVehiclesForCompany==='function'){
    if(fleetVehiclesForCompany(my.id).some(v=>v.plate===s.vehiclePlate)) return true;
  }
  if(my && s.driverId && (state.drivers||[]).some(d=>d&&String(d.id)===String(s.driverId) && d.companyId===my.id)) return true;
  return false;
}
