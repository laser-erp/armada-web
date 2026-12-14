/* Хранилище (store.js): ensurePublicTransportCatalogFromApi, orderHasDriverVehicleAssigned, pushRepairedAssignmentsIfNeeded … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function ensurePublicTransportCatalogFromApi(scope){
  if(typeof API_BASE!=='string'||!API_BASE) return false;
  const slug=scope&&scope.portalSlug?String(scope.portalSlug).trim():'';
  const q=slug?`?z=${encodeURIComponent(slug)}`:'';
  try{
    const res=await fetchWithTimeout(`${API_BASE}/public/transport-orders/bootstrap${q}`, {
      headers:{ Accept:'application/json' },
    }, 12000);
    const data=await res.json().catch(()=>({}));
    if(!res.ok) return false;
    const co=data.company;
    const sp=data.space;
    const adm=data.ownerAdmin;
    if(!co||!co.id) return false;
    state.companies=state.companies||[];
    const idx=state.companies.findIndex(c=>c&&c.id===co.id);
    const merged={ ...(idx>=0?state.companies[idx]:{}), ...co, roles:co.roles||['own','carrier'] };
    if(idx>=0) state.companies[idx]=merged;
    else state.companies.unshift(merged);
    if(sp&&sp.id){
      state.spaces=state.spaces||[];
      const si=state.spaces.findIndex(s=>s&&s.id===sp.id);
      const sm={ ...(si>=0?state.spaces[si]:{}), ...sp };
      if(si>=0) state.spaces[si]=sm;
      else state.spaces.unshift(sm);
    }
    if(adm&&adm.id){
      state.admins=state.admins||[];
      const ai=state.admins.findIndex(a=>a&&a.id===adm.id);
      const am={ ...(ai>=0?state.admins[ai]:{}), id:adm.id, name:adm.name, spaceId:adm.spaceId };
      if(ai>=0) state.admins[ai]=am;
      else state.admins.push(am);
    }
    if(data.dataEpoch!=null) state.dataEpoch=Number(data.dataEpoch)||state.dataEpoch;
    if(typeof persistLocalOnly==='function') persistLocalOnly();
    return true;
  }catch(err){
    console.warn('public transport bootstrap', err);
    return false;
  }
}
/** Пилот / портал — POST /public/leads (без sync JWT). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Гость order.html — POST /public/transport-orders (без роли customer). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Заявка с портала заказчика — POST /customer/orders (не PATCH всего state). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Назначены реальный водитель и ТС (не заглушки логиста/биржи). Дублируется в order-documents.js для /a/ и /z/. */
function orderHasDriverVehicleAssigned(o){
  if(!o) return false;
  const drv=String(o.driverName||'').trim();
  const plate=String(o.vehiclePlate||'').trim();
  if(!drv||!plate||drv==='Биржа'||drv==='Диспетчер'||drv==='—'||plate==='—') return false;
  if(typeof waitingLogistDriver==='function'&&waitingLogistDriver(drv)) return false;
  return true;
}
/** После reconcile: если назначение восстановлено из docs/transportApp — сразу на сервер (только админ). */
async function pushRepairedAssignmentsIfNeeded(beforeSnap){
  if(typeof currentAdmin==='undefined'||!currentAdmin) return false;
  if(!Array.isArray(beforeSnap)||!beforeSnap.length) return false;
  const repaired=(state.orders||[]).some(o=>{
    const b=beforeSnap.find(x=>x.id===o.id);
    if(!b) return false;
    const assignChanged=b.d!==o.driverName||b.p!==o.vehiclePlate||b.f!==o.ownFleetDriverId;
    if(!assignChanged) return false;
    return typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o);
  });
  if(!repaired) return false;
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('repair-assign-push');
  persistLocalOnly();
  if(typeof persistOrderAssignmentImmediate==='function'){
    const r=await persistOrderAssignmentImmediate();
    return !!(r&&r.ok);
  }
  persist();
  return true;
}
function orderAssignmentRepairSnap(){
  return (state.orders||[]).map(o=>({id:o.id,d:o.driverName,p:o.vehiclePlate,f:o.ownFleetDriverId}));
}
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/** Подтянуть новую эпоху с сервера без перезагрузки и без повторного PIN. */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
function stopAutoSync(){
  if(autoSyncTimer){ clearTimeout(autoSyncTimer); autoSyncTimer=null; }
  if(typeof armadaLiveEventsStop==='function') armadaLiveEventsStop();
}
function startAutoSync(){
  stopAutoSync();
  if(typeof armadaLiveEventsStart==='function') armadaLiveEventsStart();
  const tick=()=>{
    if(!document.hidden) pullRemoteUpdates('poll');
    autoSyncTimer=setTimeout(tick, autoSyncIntervalMs());
  };
  autoSyncTimer=setTimeout(tick, autoSyncIntervalMs());
}
