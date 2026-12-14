/* Хранилище (store.js): armadaReconcileAdminCabinetLocalState, armadaRecordInAdminTenant, armadaClampStateToAdminTenant … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function armadaReconcileAdminCabinetLocalState(reason){
  if(typeof API_BASE!=='string'||!API_BASE) return false;
  try{
    if(typeof syncAdminSessionFromRoleJwt==='function') syncAdminSessionFromRoleJwt();
  }catch(_){}
  const jwtPr=typeof armadaVerifiedAdminJwtPrincipal==='function'?armadaVerifiedAdminJwtPrincipal():null;
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id){
    if(jwtPr&&jwtPr.adminId===currentAdmin.id){
      currentAdmin.isSuper=!!jwtPr.isSuper;
      const jwtSid=jwtPr.spaceId?String(jwtPr.spaceId).trim():'';
      if(jwtSid&&!currentAdmin.spaceId) currentAdmin.spaceId=jwtSid;
    }else if(jwtPr){
      currentAdmin.isSuper=false;
    }else{
      currentAdmin.isSuper=false;
    }
  }
  let changed=false;
  if(jwtPr&&!jwtPr.isSuper){
    const sid=jwtPr.spaceId?String(jwtPr.spaceId).trim():'';
    if(sid){
      const f=state.adminOwnerFilter||'all';
      if(f==='all'||f!==sid){
        state.adminOwnerFilter=sid;
        changed=true;
      }
    }
    try{
      const cacheRaw=localStorage.getItem(LOCAL_CACHE_KEY);
      if(cacheRaw){
        const p=JSON.parse(cacheRaw);
        const scope=Array.isArray(p&&p.cacheScope)?p.cacheScope.map(String):[];
        const badScope=sid&&(scope.length>1||scope.some(x=>x&&x!==sid));
        const foreignOrders=sid&&Array.isArray(state.orders)&&state.orders.some(o=>o&&o.spaceId&&String(o.spaceId)!==sid);
        if(badScope||foreignOrders){
          localStorage.removeItem(LOCAL_CACHE_KEY);
          armadaStateEtagClear();
          changed=true;
        }
      }
    }catch(_){}
    if(typeof armadaClampStateToAdminTenant==='function'&&armadaClampStateToAdminTenant()) changed=true;
    if(typeof armadaClearOrdersCacheOnAdminScopeChange==='function') armadaClearOrdersCacheOnAdminScopeChange();
    if(changed&&typeof persistLocalOnly==='function') persistLocalOnly();
    if(typeof saveAdminSession==='function'&&currentAdmin) saveAdminSession();
  }
  if(reason) console.info('admin-cabinet-reconcile', reason, { changed, super:!!(jwtPr&&jwtPr.isSuper) });
  return changed;
}
function armadaRecordInAdminTenant(rec, sid){
  if(!rec||typeof rec!=='object'||!sid) return false;
  const os=rec.spaceId!=null?String(rec.spaceId).trim():'';
  const ps=rec.partnerSpaceId!=null?String(rec.partnerSpaceId).trim():'';
  const cs=rec.carrierSpaceId!=null?String(rec.carrierSpaceId).trim():'';
  if(os&&os!==sid&&(ps!==sid&&cs!==sid)) return false;
  if(!os&&!ps&&!cs) return false;
  return os===sid||ps===sid||cs===sid;
}
/** Убрать из памяти чужие space после sync-каталога или 304 (только кабинет логиста, не супер). */
function armadaClampStateToAdminTenant(){
  const sid=armadaAdminTenantSpaceId();
  if(!sid) return false;
  if(typeof armadaAdminIsSuperSession==='function'&&armadaAdminIsSuperSession()) return false;
  const keepSpace=(x)=>armadaRecordInAdminTenant(x, sid);
  let changed=false;
  const filt=(key)=>{
    const prev=state[key];
    if(!Array.isArray(prev)||!prev.length) return;
    const next=prev.filter(keepSpace);
    if(next.length!==prev.length){ state[key]=next; changed=true; }
  };
  ['drivers','vehicles','companies','customers','admins','invoices','contracts','shifts'].forEach(filt);
  if(Array.isArray(state.spaces)&&state.spaces.length){
    const next=state.spaces.filter(s=>s&&s.id===sid);
    if(next.length!==state.spaces.length){ state.spaces=next; changed=true; }
  }
  if(Array.isArray(state.driverInvites)&&state.driverInvites.length){
    const next=state.driverInvites.filter(inv=>!inv||!inv.spaceId||String(inv.spaceId).trim()===sid);
    if(next.length!==state.driverInvites.length){ state.driverInvites=next; changed=true; }
  }
  if(Array.isArray(state.customerPortalInvites)&&state.customerPortalInvites.length){
    const next=state.customerPortalInvites.filter(inv=>!inv||!inv.spaceId||String(inv.spaceId).trim()===sid);
    if(next.length!==state.customerPortalInvites.length){ state.customerPortalInvites=next; changed=true; }
  }
  if(Array.isArray(state.orders)&&state.orders.length){
    const next=state.orders.filter(o=>armadaRecordInAdminTenant(o, sid));
    if(next.length!==state.orders.length){ state.orders=next; changed=true; }
  }
  if(Array.isArray(state.shifts)&&state.shifts.length){
    const next=state.shifts.filter(s=>keepSpace(s));
    if(next.length!==state.shifts.length){ state.shifts=next; changed=true; }
  }
  if(changed&&typeof invalidateAllOrdersCache==='function') invalidateAllOrdersCache();
  return changed;
}
/** Sync bootstrap: только epoch/seq, без списков кабинетов (вход — verify-*). */
function mergeLoginCatalogFromRemote(p){
  if(!p||typeof p!=='object') return;
  if(p.dataEpoch!=null) state.dataEpoch=Number(p.dataEpoch)||state.dataEpoch;
  if(p.seq!=null) state.seq=p.seq;
}
async function syncDriversCatalogForLogin(showProgress){
  if(typeof API_BASE==='string'&&API_BASE) return false;
  if(typeof showProgress==='function') showProgress('Загрузка данных…');
  if(typeof initCloudSync==='function'){
    try{ await initCloudSync(); return true; }catch(_){}
  }
  if(navigator.onLine!==false && typeof refreshAuthFromServer==='function'){
    return await refreshAuthFromServer({pin:'sync', meta:{role:'driver'}});
  }
  return false;
}
