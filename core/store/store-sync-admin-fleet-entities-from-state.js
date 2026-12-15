/* Хранилище (store.js): syncAdminFleetEntitiesFromState, snapshotStripOrdersShiftsForEntityApi, snapshotStripFleetForEntityApi … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function syncAdminFleetEntitiesFromState(opts={}){
  if(!armadaAdminFleetApiActive()) return { ok:true, skipped:true };
  await ensureArmadaApiToken({});
  if(armadaApiTokenRole()!=='admin'){
    return { ok:false, err:'not_admin_role' };
  }
  const kinds=[
    { kind:'vehicle', list:state.vehicles||[] },
    { kind:'driver', list:state.drivers||[] },
    { kind:'company', list:state.companies||[] },
  ];
  const onlyId=opts.onlyId?String(opts.onlyId):'';
  const onlyKind=opts.onlyKind||'';
  const adminSid=typeof armadaAdminTenantSpaceId==='function'?armadaAdminTenantSpaceId():'';
  for(const { kind, list } of kinds){
    if(onlyKind&&onlyKind!==kind) continue;
    for(const item of list){
      if(!item||!item.id) continue;
      if(adminSid&&String(item.spaceId||'').trim()!==adminSid) continue;
      if(!String(item.spaceId||'').trim()) continue;
      if(kind==='vehicle'&&!String(item.bodyTypeId||'').trim()) continue;
      if(onlyId&&item.id!==onlyId) continue;
      if(!fleetNeedsPush(kind, item)) continue;
      const r=await upsertFleetEntityOnServer(kind, item);
      if(r&&r.fallbackLegacy) return { ok:false, fallbackLegacy:true };
      // 15.12: неполная legacy-карточка (валидация 400: «Заполните: длина кузова…») или устаревшая ревизия
      // не должны срывать весь push — иначе не сохранялись профиль/контакты/телефон. Пропускаем такую запись.
      if(r&&!r.ok&&(r.status===400||r.err==='rev_conflict'||/params_required|required|invalid/i.test(String(r.err||'')+' '+String(r.message||'')))){
        try{ markFleetPushed(kind, item); }catch(_){}
        if(typeof console!=='undefined'&&console.warn) console.warn('admin fleet sync: пропущена запись', kind, item&&item.id, r.message||r.err);
        continue;
      }
      if(r&&!r.ok) return r;
    }
  }
  return { ok:true, fleetSync:true };
}
/** Одна запись парка — POST/PATCH entity API (логист). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
function snapshotStripOrdersShiftsForEntityApi(payload){
  if(!payload||typeof payload!=='object') return payload;
  if(!armadaAdminOrdersShiftsApiActive()) return payload;
  const out=structuredClone(payload);
  if(Array.isArray(out.orders)){
    const legacy=out.orders.filter(o=>o&&o.id&&!String(o.spaceId||'').trim());
    if(legacy.length) out.orders=legacy;
    else delete out.orders;
  }
  if(Array.isArray(out.shifts)){
    const legacySh=out.shifts.filter(s=>s&&s.id&&!String(s.spaceId||'').trim());
    if(legacySh.length) out.shifts=legacySh;
    else delete out.shifts;
  }
  return out;
}
function snapshotStripFleetForEntityApi(payload){
  if(!payload||typeof payload!=='object') return payload;
  if(!armadaAdminFleetApiActive()) return payload;
  const out=structuredClone(payload);
  delete out.vehicles;
  delete out.drivers;
  delete out.companies;
  return out;
}
/** Откат этапа 4: кабинеты/админы/настройки снова через PATCH /state. */
function armadaAdminLegacyTenantPush(){
  try{
    if(typeof window!=='undefined'&&window.ARMADA_ADMIN_LEGACY_TENANT_STATE) return true;
    if(typeof localStorage!=='undefined'&&localStorage.getItem('armada_admin_legacy_tenant_state')==='1') return true;
  }catch(_){}
  return false;
}
function armadaAdminTenantApiActive(){
  if(!API_BASE||armadaAdminLegacyTenantPush()) return false;
  return armadaApiTokenRole()==='admin';
}
/** Активный JWT admin (role token) — источник isSuper при armada-api. */
function armadaVerifiedAdminJwtPrincipal(){
  try{
    const t=armadaApiRoleToken();
    if(!t||armadaApiTokenExpiredOrSoon(t)) return null;
    const pl=decodeArmadaJwtPayload(t);
    const pr=armadaJwtAdminPrincipal(pl);
    if(!pr||!pr.adminId) return null;
    return {
      adminId:pr.adminId,
      isSuper:!!pr.isSuper,
      superCapable:!!pr.superCapable,
      superUntil:pr.superUntil!=null?pr.superUntil:null,
      spaceId:pl&&pl.spaceId!=null?pl.spaceId:null,
    };
  }catch(_){ return null; }
}
function armadaAdminIsSuperSession(){
  const hasApi=typeof API_BASE==='string'&&!!API_BASE;
  const jwtPr=armadaVerifiedAdminJwtPrincipal();
  if(hasApi){
    if(!jwtPr) return false;
    try{
      if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id&&currentAdmin.id!==jwtPr.adminId) return false;
    }catch(_){}
    return !!jwtPr.isSuper;
  }
  try{
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.isSuper) return true;
  }catch(_){}
  const p=decodeArmadaJwtPayload(armadaApiRoleToken());
  if(p&&String(p.role||'').trim()==='admin') return !!p.isSuper;
  return false;
}
