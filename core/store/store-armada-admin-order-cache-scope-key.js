/* Хранилище (store.js): armadaAdminOrderCacheScopeKey, armadaClearLocalOrdersCache, armadaClearOrdersCacheOnAdminScopeChange … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function armadaAdminOrderCacheScopeKey(){
  try{
    const adm=typeof currentAdmin!=='undefined'?currentAdmin:null;
    if(!adm||!adm.id) return '';
    const role=typeof armadaApiTokenRole==='function'?armadaApiTokenRole():'';
    const filter=state&&state.adminOwnerFilter||'all';
    return `${adm.id}|${role}|${adm.spaceId||''}|${filter}`;
  }catch(_){ return ''; }
}
function armadaClearLocalOrdersCache(reason){
  state.orders=[];
  (state.shifts||[]).forEach(s=>{ if(s&&Array.isArray(s.orders)) s.orders=[]; });
  if(state.shift&&Array.isArray(state.shift.orders)) state.shift.orders=[];
  state.detailId=null;
  armadaOrdersPushedSig.clear();
  armadaShiftsPushedSig.clear();
  armadaOrderCacheScopeKey='';
  if(typeof syncSequentialCounter==='function') syncSequentialCounter();
  if(typeof persistLocalOnly==='function') persistLocalOnly();
  if(reason) console.info('order-cache-clear', reason);
}
function armadaClearOrdersCacheOnAdminScopeChange(){
  const key=armadaAdminOrderCacheScopeKey();
  if(!key) return false;
  if(armadaOrderCacheScopeKey&&armadaOrderCacheScopeKey!==key){
    armadaClearLocalOrdersCache('admin-scope-change');
  }
  armadaOrderCacheScopeKey=key;
  return true;
}
function adminOrderEntitySig(order){
  if(!order||!order.id) return '';
  const copy=structuredClone(order);
  delete copy._entityRev;
  return `${order.id}:${JSON.stringify(copy)}`;
}
function adminShiftEntitySig(shift){
  if(!shift||!shift.id) return '';
  const copy=shiftCloneForApi(shift);
  return `${shift.id}:${JSON.stringify(copy)}`;
}
function adminOrderNeedsPush(order){
  const sig=adminOrderEntitySig(order);
  if(!sig) return false;
  return armadaOrdersPushedSig.get(order.id)!==sig;
}
function adminShiftNeedsPush(shift){
  const sig=adminShiftEntitySig(shift);
  if(!sig) return false;
  return armadaShiftsPushedSig.get(shift.id)!==sig;
}
function markAdminOrderPushed(order){
  const sig=adminOrderEntitySig(order);
  if(sig) armadaOrdersPushedSig.set(order.id, sig);
}
function markAdminShiftPushed(shift){
  const sig=adminShiftEntitySig(shift);
  if(sig) armadaShiftsPushedSig.set(shift.id, sig);
}
async function upsertAdminOrderOnServer(order){
  if(!order||!order.id) return { ok:false, err:'no_order' };
  if(!String(order.spaceId||'').trim()) return { ok:false, err:'no_space_id' };
  let expectedRev=order._entityRev!=null?Number(order._entityRev):null;
  const hasRev=expectedRev!=null&&!Number.isNaN(expectedRev);
  for(let attempt=0; attempt<4; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 350*attempt));
    let { res, data }=await postAdminOrderPayload(order, false, hasRev?expectedRev:null);
    if(res.status===404){
      ({ res, data }=await postAdminOrderPayload(order, true, null));
    }
    if(res.status===503&&data&&data.error==='orders_entity_disabled'){
      return { ok:false, fallbackLegacy:true, err:'orders_entity_disabled' };
    }
    if(res.status===409&&data&&data.error==='rev_conflict'&&data.rev!=null){
      order._entityRev=Number(data.rev);
      expectedRev=order._entityRev;
      return {
        ok:false,
        err:'rev_conflict',
        rev:data.rev,
        message:'Заказ изменили на другом устройстве — обновите карточку',
      };
    }
    if(res.status===409&&data&&data.error==='order_already_exists'){
      if(data.rev!=null) order._entityRev=Number(data.rev);
      const patchRev=order._entityRev!=null?Number(order._entityRev):null;
      const patch=await postAdminOrderPayload(order, false, patchRev);
      if(patch.res.ok){
        await applyAdminOrderApiResponse(patch.data);
        if(patch.data.rev!=null) order._entityRev=Number(patch.data.rev);
        markAdminOrderPushed(order);
        return { ok:true, alreadyExists:true, dataEpoch:patch.data.dataEpoch };
      }
      await applyAdminOrderApiResponse(data);
      markAdminOrderPushed(order);
      return { ok:true, alreadyExists:true, dataEpoch:data.dataEpoch };
    }
    if(!res.ok){
      const msg=data.message||data.error||(`HTTP ${res.status}`);
      return { ok:false, err:data.error||'admin_order_failed', message:String(msg) };
    }
    await applyAdminOrderApiResponse(data);
    if(data.rev!=null) order._entityRev=Number(data.rev);
    markAdminOrderPushed(order);
    return { ok:true, dataEpoch:data.dataEpoch, rev:data.rev };
  }
  return { ok:false, err:'admin_order_conflict', message:'Не удалось сохранить заказ' };
}
async function upsertAdminShiftOnServer(shift){
  if(!shift||!shift.id) return { ok:false, err:'no_shift' };
  if(!String(shift.spaceId||'').trim()) return { ok:false, err:'no_space_id' };
  const expectedRev=shift._entityRev!=null?Number(shift._entityRev):null;
  const hasRev=expectedRev!=null&&!Number.isNaN(expectedRev);
  let res, data;
  if(hasRev){
    ({ res, data }=await patchShiftPayload(shift, expectedRev));
    if(res.status===404) ({ res, data }=await postShiftPayload(shift, null));
  }else{
    ({ res, data }=await postShiftPayload(shift, null));
    if(res.status===409&&data&&data.error==='shift_already_exists'){
      const rev=data.rev!=null?Number(data.rev):null;
      ({ res, data }=await patchShiftPayload(shift, rev));
    }
  }
  if(res.status===503&&data&&data.error==='shifts_entity_disabled'){
    return { ok:false, fallbackLegacy:true, err:'shifts_entity_disabled' };
  }
  if(!res.ok){
    const msg=data.message||data.error||(`HTTP ${res.status}`);
    return { ok:false, err:data.error||'shift_failed', message:String(msg) };
  }
  await applyShiftApiResponse(data);
  markAdminShiftPushed(shift);
  return { ok:true, dataEpoch:data.dataEpoch };
}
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
