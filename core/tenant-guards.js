/* АРМАДА core — tenant guards и inbox helpers (фаза 1.3) */
function companyInMySpace(c){
  if(!c) return false;
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f==='all') return true;
    if(f==='_none') return !c.spaceId;
    return c.spaceId===f;
  }
  const sid=currentSpaceId();
  if(!sid) return !c.spaceId;
  return c.spaceId===sid;
}

function isTechnicalDeployCheckOrder(o){
  if(!o) return false;
  const seq=o.sequentialNumber;
  if(seq!=null&&seq!==''&&Number(seq)>0) return false;
  const blob=[o.customer,o.routeBrief,o.loadingAddress,o.unloadingAddress,o.notes,o.comment,o.route]
    .filter(Boolean).join(' ').toLowerCase();
  return blob.includes('vps deploy check')||/\bdeploy\s+check\b/i.test(blob);
}

function canAdminSeeOrder(o){
  if(!o || !currentAdmin) return false;
  if(typeof adminSuperUiActive==='function'&&adminSuperUiActive()) return true;
  if(isTechnicalDeployCheckOrder(o)) return false;
  const openEx=!!(o.onExchange && !o.closedAt && o.startOdometer==null);
  if(openEx){
    const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
    const orderSid=o.spaceId||null;
    const foreign=orderSid&&sid&&orderSid!==sid;
    if(foreign&&isPortalSubmittedOrderForAdmin(o)) return false;
    if(!foreign||adminLogistExchangeBrowseEnabled()) return true;
  }
  if(isPartnerOnOrder(o)) return true;
  // Обычный админ — только заказы своей зоны, не «чужой owner с чужим space»
  return orderBelongsToAdmin(o, currentAdmin.id);
}

function isUnassignedPortalOrder(o){
  return portalOrderNeedsLogistAssign(o);
}

function isLogistInboxOrder(o){
  if(!o || looksClosedOrder(o) || o.cancelledAt || o.onExchange || o.startOdometer!=null) return false;
  return portalOrderNeedsLogistAssign(o);
}

function healPhantomPortalClose(o){
  if(!o||o.cancelledAt||!orderNeverStartedTrip(o)) return false;
  if(!orderHasPhantomCloseMarkers(o)) return false;
  const portal=typeof orderKeepsLogist==='function'&&orderKeepsLogist(o);
  const unassigned=typeof isUnassignedPortalOrder==='function'&&isUnassignedPortalOrder(o);
  const assigned=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o);
  if(!portal && !unassigned && !assigned) return false;
  let changed=false;
  ['closedAt','endAt','parkingAt','endOdometer','loadedKm','emptyKmAfter'].forEach(k=>{
    if(o[k]!=null&&o[k]!==''){ o[k]=null; changed=true; }
  });
  return changed;
}

function healFalseClosedInboxOrder(o){
  return healPhantomPortalClose(o);
}

function healPhantomPortalTrip(o){
  if(!o||o.cancelledAt) return false;
  if(typeof orderKeepsLogist!=='function'||!orderKeepsLogist(o)) return false;
  if(typeof orderHasDriverVehicleAssigned==='function'){
    if(orderHasDriverVehicleAssigned(o)) return false;
  }else{
    const drv=String(o.driverName||'').trim();
    const plate=String(o.vehiclePlate||'').trim();
    if(drv&&plate&&drv!=='Диспетчер'&&drv!=='Биржа'&&drv!=='—'&&plate!=='—'){
      if(typeof waitingLogistDriver!=='function'||!waitingLogistDriver(drv)) return false;
    }
  }
  if(o.startOdometer==null&&o.departOdometer==null) return false;
  let changed=false;
  ['startOdometer','departOdometer','departAt','arrivedAt','endOdometer','loadedKm','emptyKmAfter','closedAt','endAt','parkingAt'].forEach(k=>{
    if(o[k]!=null&&o[k]!==''){ o[k]=null; changed=true; }
  });
  return changed;
}

function adminKanbanColumnKey(o){
  if(!o||o.cancelledAt||(o.closedAt&&o.cancelReason)) return null;
  if(typeof healPhantomPortalTrip==='function') healPhantomPortalTrip(o);
  if(looksClosedOrder(o)) return 'closed';
  if(o.onExchange&&o.startOdometer==null) return 'exchange';
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)&&o.startOdometer==null&&!o.onExchange){
    return 'assigned';
  }
  if(typeof isLogistInboxOrder==='function'&&isLogistInboxOrder(o)) return 'inbox';
  // «В пути на погрузку» остаётся в «Назначен»; «В работе» — с прибытия на погрузку
  if(o.startOdometer!=null||o.arrivedAt) return 'progress';
  return 'assigned';
}
