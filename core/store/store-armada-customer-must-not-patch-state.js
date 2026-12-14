/* Хранилище (store.js): armadaCustomerMustNotPatchState, armadaDriverLegacyStatePush, armadaDriverMustNotPatchState … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function armadaCustomerMustNotPatchState(){
  if(!API_BASE) return false;
  if(armadaApiTokenRole()==='customer') return true;
  if(armadaCustomerPortalActive()) return true;
  try{
    if(typeof currentCustomer!=='undefined'&&currentCustomer) return true;
  }catch(_){}
  return false;
}
/** Откат этапа 2: водитель снова PATCH /state (localStorage armada_driver_legacy_state=1). */
function armadaDriverLegacyStatePush(){
  try{
    if(typeof window!=='undefined'&&window.ARMADA_DRIVER_LEGACY_STATE) return true;
    if(typeof localStorage!=='undefined'&&localStorage.getItem('armada_driver_legacy_state')==='1') return true;
  }catch(_){}
  return false;
}
function armadaDriverMustNotPatchState(){
  if(!API_BASE||armadaDriverLegacyStatePush()) return false;
  return armadaApiTokenRole()==='driver';
}
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Смена водителя — POST/PATCH /shifts (не PATCH всего state). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Откат этапа 1–2: заказы/смены логиста снова через PATCH /state. */
function armadaAdminLegacyOrdersShiftsPush(){
  try{
    if(typeof window!=='undefined'&&window.ARMADA_ADMIN_LEGACY_ORDERS_SHIFTS_STATE) return true;
    if(typeof localStorage!=='undefined'&&localStorage.getItem('armada_admin_legacy_orders_shifts_state')==='1') return true;
  }catch(_){}
  return false;
}
function armadaAdminOrdersShiftsApiActive(){
  if(!API_BASE||armadaAdminLegacyOrdersShiftsPush()) return false;
  const role=armadaApiTokenRole();
  return role==='admin'||role==='owner_driver';
}
