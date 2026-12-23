/* Функции store.js (syncAdminOrdersAndShiftsFromState, armadaAdminLegacyFleetPush, armadaAdminFleetApiActive) — перенесено без изменений (разделение >200 строк). */
async function syncAdminOrdersAndShiftsFromState(opts={}){
  if(!armadaAdminOrdersShiftsApiActive()) return { ok:true, skipped:true };
  await ensureArmadaApiToken({});
  const syncRole=armadaApiTokenRole();
  if(syncRole!=='admin'&&syncRole!=='owner_driver'){
    return { ok:false, err:'not_admin_role' };
  }
  const onlyOrderId=opts.onlyOrderId?String(opts.onlyOrderId):'';
  const onlyShiftId=opts.onlyShiftId?String(opts.onlyShiftId):'';
  const adminSid=typeof armadaAdminTenantSpaceId==='function'?armadaAdminTenantSpaceId():'';
  // №191: частник отправляет только заказы своего кабинета и взятые им (partnerSpaceId), не чужие заказы биржи
  let ownerSid='';
  if(syncRole==='owner_driver'){
    try{ const pr=decodeArmadaJwtPayload(armadaApiRoleToken()); ownerSid=String((pr&&pr.spaceId)||'').trim(); }catch(_){}
    if(!ownerSid&&typeof ownerDriverSpaceId==='function'){ try{ ownerSid=String(ownerDriverSpaceId()||'').trim(); }catch(_){} }
  }
  for(const order of state.orders||[]){
    if(!order||!order.id) continue;
    if(adminSid&&!armadaRecordInAdminTenant(order, adminSid)) continue;
    if(syncRole==='owner_driver'&&(!ownerSid||(order.spaceId!==ownerSid&&order.partnerSpaceId!==ownerSid))) continue;
    if(!String(order.spaceId||'').trim()&&!order.partnerSpaceId) continue;
    if(onlyOrderId&&order.id!==onlyOrderId) continue;
    // 16.12: защита даже если adminOrderNeedsPush переопределён — slim-проекции не пушим
    if(typeof adminOrderPushable==='function'&&!adminOrderPushable(order)) continue;
    if(!adminOrderNeedsPush(order)) continue;
    const r=await upsertAdminOrderOnServer(order);
    if(r&&r.fallbackLegacy) return { ok:false, fallbackLegacy:true };
    // 15.12: один устаревший заказ (rev_conflict — изменён на другом устройстве) больше НЕ срывает
    // весь push: иначе не доходило до админов/профиля/парка и «Сохранить» в «Профиле логиста»
    // (телефон/ФИО) молча терялось. Устаревший заказ пропускаем — он обновится из /state.
    if(r&&!r.ok&&r.err==='rev_conflict'){
      markAdminOrderPushed(order);
      if(typeof console!=='undefined'&&console.warn) console.warn('admin order rev_conflict — пропущен', order.id);
      continue;
    }
    if(r&&!r.ok) return r;
  }
  for(const shift of state.shifts||[]){
    if(!shift||!shift.id) continue;
    if(shift._hubSlim) continue; // 17.12 P0: компактная смена из super-hub — не пушим как полную
    if(adminSid&&!armadaRecordInAdminTenant(shift, adminSid)) continue;
    if(!String(shift.spaceId||'').trim()) continue;
    if(onlyShiftId&&shift.id!==onlyShiftId) continue;
    if(!adminShiftNeedsPush(shift)) continue;
    const r=await upsertAdminShiftOnServer(shift);
    if(r&&r.fallbackLegacy) return { ok:false, fallbackLegacy:true };
    if(r&&!r.ok&&r.err==='rev_conflict'){
      markAdminShiftPushed(shift);
      if(typeof console!=='undefined'&&console.warn) console.warn('admin shift rev_conflict — пропущен', shift.id);
      continue;
    }
    if(r&&!r.ok) return r;
  }
  return { ok:true, ordersShiftsSync:true };
}
/** Откат этапа 3: логист снова пишет парк через PATCH /state (localStorage armada_admin_legacy_fleet_state=1). */
function armadaAdminLegacyFleetPush(){
  try{
    if(typeof window!=='undefined'&&window.ARMADA_ADMIN_LEGACY_FLEET_STATE) return true;
    if(typeof localStorage!=='undefined'&&localStorage.getItem('armada_admin_legacy_fleet_state')==='1') return true;
  }catch(_){}
  return false;
}
function armadaAdminFleetApiActive(){
  if(!API_BASE||armadaAdminLegacyFleetPush()) return false;
  return armadaApiTokenRole()==='admin';
}
