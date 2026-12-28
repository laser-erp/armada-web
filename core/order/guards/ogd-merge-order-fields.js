/* Функции из core/order/order-guards.js (mergeOrderFields, armadaRemotePayloadIncludesOrders, orderPreserveOnServerPrune, localOrdersToPreserveOnRemoteMerge …) — перенесено без изменений, фаза 7.4. Грузится ДО core/order/order-guards.js. */

function mergeOrderFields(cur, lo){
  if(!cur||!lo) return false;
  let changed=false;
  const prefer=[
    'departOdometer','startOdometer','endOdometer','previousOdometer',
    'emptyKmBefore','loadedKm','emptyKmAfter',
    'linkEmptyAfterToNext','emptyAfterLinkedFromNext',
    'bookedPlate','bookStatus','bookConfirmedAt','bookRejectedAt','vehicleAt','freeAt',
    'departAt','arrivedAt','endAt','parkingAt','closedAt',
    // Выезд с погрузки / ночёвка: без них свежая копия водителя теряла «Выехал с погрузки» (прогон 27.10 10:09)
    'loadedAt','loadedDepartAt','staysLoadedOvernight','overnightNights',
    // №129: НЭП водителя ЭТрН — серверная копия без неё не затирает локальную
    'etrnDriverNep',
    'timeToOrderMin','timeLoadedMin','timeToParkingMin','timeTotalMin',
    'timeToOrderHours','timeLoadedHours','timeToParkingHours','timeTotalHours',
    'fuelPricePerLiter','fuelLiters','fuelTotalCost','fuelRemainingLiters','fuelType','refuelFull','refuelOdometer','fuelManualEntries',
    'rateCash','rateWithVat','rateWithoutVat','freight','paymentForm','workHours',
    'discountForClient','discountReason','discountKind','discountPercent',
    'loading','unloading','loadingAddress','unloadingAddress','customer'
  ];
  const closeKeys=new Set(['departOdometer','startOdometer','endOdometer','previousOdometer','emptyKmBefore','loadedKm','emptyKmAfter','departAt','arrivedAt','endAt','parkingAt','closedAt']);
  // №129: отметки водителя «принял»/«сдал» — объединяем (у одной копии может быть только «принял», у другой — и «сдал»)
  if(lo.etrnDriverNep&&typeof lo.etrnDriverNep==='object'){
    const curN=cur.etrnDriverNep&&typeof cur.etrnDriverNep==='object'?cur.etrnDriverNep:{};
    const merged=Object.assign({}, lo.etrnDriverNep, curN);
    Object.keys(lo.etrnDriverNep).forEach(k=>{ if(merged[k]==null&&lo.etrnDriverNep[k]!=null) merged[k]=lo.etrnDriverNep[k]; });
    if(JSON.stringify(merged)!==JSON.stringify(cur.etrnDriverNep||null)){ cur.etrnDriverNep=merged; changed=true; }
  }
  prefer.forEach(k=>{
    if(k==='etrnDriverNep') return;
    const a=cur[k], b=lo[k];
    if(b==null||b==='') return;
    if(shouldBlockPhantomCloseMerge(cur, k)) return;
    if(a==null||a===''){ cur[k]=b; changed=true; return; }
  });
  // Если локальная копия явно полнее — забираем недостающие метки времени/закрытия
  if(orderProgressScore(lo)>orderProgressScore(cur)){
    prefer.forEach(k=>{
      if(k==='etrnDriverNep') return;
      if(shouldBlockPhantomCloseMerge(cur, k)) return;
      if(lo[k]!=null && lo[k]!=='' && cur[k]!==lo[k]){ cur[k]=lo[k]; changed=true; }
    });
  } else if(looksClosedOrder(lo) && !looksClosedOrder(cur) && !isUnassignedPortalOrder(cur)){
    ['endOdometer','loadedKm','emptyKmAfter','closedAt','endAt','parkingAt'].forEach(k=>{
      if(shouldBlockPhantomCloseMerge(cur, k)) return;
      if(lo[k]!=null && lo[k]!==''){ cur[k]=lo[k]; changed=true; }
    });
  }
  if(mergeOrderAssignmentFields(cur, lo)) changed=true;
  if(mergeOrderEtrn(cur, lo)) changed=true;
  return changed;
}

function armadaRemotePayloadIncludesOrders(remote){
  return !!(remote&&typeof remote==='object'&&Array.isArray(remote.orders));
}

function orderPreserveOnServerPrune(o){
  if(!o||!o.id) return false;
  if(typeof deletedOrderIdSet==='function'&&deletedOrderIdSet().has(o.id)) return false;
  if(typeof state!=='undefined'&&state&&state.detailId&&String(state.detailId)===String(o.id)) return true;
  if(customerPortalPendingOrderIds().has(o.id)) return true;
  if(o._localPendingSync===true) return true;
  return false;
}

function localOrdersToPreserveOnRemoteMerge(localOrders, remote){
  if(!armadaRemotePayloadIncludesOrders(remote)) return [];
  const remoteIds=new Set((remote.orders||[]).filter(o=>o&&o.id).map(o=>o.id));
  return (localOrders||[]).filter(lo=>{
    if(!lo||!lo.id) return false;
    if(remoteIds.has(lo.id)) return true;
    return orderPreserveOnServerPrune(lo);
  });
}

function pruneLocalOrdersAbsentFromRemote(remote){
  if(!armadaRemotePayloadIncludesOrders(remote)) return false;
  const remoteIds=new Set(remote.orders.filter(o=>o&&o.id).map(o=>o.id));
  let changed=false;
  const keepOrder=(o)=>{
    if(!o||!o.id) return false;
    if(remoteIds.has(o.id)) return true;
    return orderPreserveOnServerPrune(o);
  };
  const before=(state.orders||[]).length;
  state.orders=(state.orders||[]).filter(o=>keepOrder(o));
  if((state.orders||[]).length!==before) changed=true;
  const pruneList=(list)=>{
    if(!Array.isArray(list)) return list;
    const next=list.filter(o=>keepOrder(o));
    if(next.length!==list.length) changed=true;
    return next;
  };
  (state.shifts||[]).forEach(s=>{
    if(s&&Array.isArray(s.orders)) s.orders=pruneList(s.orders);
  });
  if(state.shift&&Array.isArray(state.shift.orders)) state.shift.orders=pruneList(state.shift.orders);
  if(typeof syncSequentialCounter==='function'&&syncSequentialCounter()) changed=true;
  return changed;
}

function mergeLocalOrders(localOrders){
  if(!Array.isArray(localOrders)||!localOrders.length) return false;
  let changed=false;
  const byId=new Map((state.orders||[]).map(o=>[o.id,o]));
  const dead=deletedOrderIdSet();
  localOrders.forEach(lo=>{
    if(!lo||!lo.id) return;
    if(lo.cancelledAt){
      if(dead.has(lo.id)) return;
      const curCancelled=byId.get(lo.id);
      if(curCancelled&&!curCancelled.cancelledAt&&typeof applyOrderCancellation==='function'){
        applyOrderCancellation(curCancelled,{
          reason:lo.cancelReason,
          cancelledBy:lo.cancelledBy,
          at:lo.cancelledAt,
        });
        changed=true;
      }
      return;
    }
    if(dead.has(lo.id)) return; // удалённый заказ не воскрешаем из localStorage
    const cur=byId.get(lo.id);
    if(!cur){
      if(!orderPreserveOnServerPrune(lo)) return;
      state.orders=(state.orders||[]);
      state.orders.unshift(lo);
      byId.set(lo.id, lo);
      changed=true;
      return;
    }
    if(mergeTwoOrderCopies(cur, lo)) changed=true;
  });
  return changed;
}

function mergeRemoteOrderAssignments(remote){
  if(!remote||typeof remote!=='object') return false;
  const remoteOrders=Array.isArray(remote.orders)?remote.orders:[];
  if(!remoteOrders.length) return false;
  let changed=false;
  const byId=new Map((state.orders||[]).map(o=>[o.id,o]));
  const dead=typeof deletedOrderIdSet==='function'?deletedOrderIdSet():new Set();
  remoteOrders.forEach(ro=>{
    if(!ro||!ro.id||ro.cancelledAt||dead.has(ro.id)) return;
    let cur=byId.get(ro.id);
    if(!cur){
      const pull=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(ro);
      if(pull){
        state.orders=(state.orders||[]);
        state.orders.unshift(structuredClone(ro));
        byId.set(ro.id, state.orders[0]);
        cur=state.orders[0];
        changed=true;
      }else return;
    }
    const roOk=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(ro);
    const curOk=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(cur);
    if(roOk&&!curOk){
      if(mergeOrderAssignmentFields(cur, ro)) changed=true;
      if(typeof healPhantomPortalClose==='function'&&healPhantomPortalClose(cur)) changed=true;
      if(healOrderDriverAssignment(cur)) changed=true;
    }else if(roOk&&curOk){
      if(mergeOrderFields(cur, ro)) changed=true;
      if(ro.ownFleetDriverId&&!cur.ownFleetDriverId){
        cur.ownFleetDriverId=ro.ownFleetDriverId;
        changed=true;
      }
      if(ro.ownFleetDriverId&&cur.ownFleetDriverId&&String(ro.ownFleetDriverId)!==String(cur.ownFleetDriverId)){
        if(mergeOrderAssignmentFields(cur, ro)) changed=true;
        if(healOrderDriverAssignment(cur)) changed=true;
      }
    }else if(!roOk&&!curOk){
      if(mergeOrderFields(cur, ro)) changed=true;
    }
  });
  return changed;
}

function reconcileOrdersAfterSync(){
  let changed=false;
  if(typeof migrateLegacyDriverIds==='function'&&migrateLegacyDriverIds()) changed=true;
  if(typeof migrateRepairOrderOwnersBySpace==='function'&&migrateRepairOrderOwnersBySpace()) changed=true;
  (state.orders||[]).forEach(o=>{
    if(typeof healPhantomPortalTrip==='function'&&healPhantomPortalTrip(o)) changed=true;
    if(typeof healPortalInboxDriverStub==='function'&&healPortalInboxDriverStub(o)) changed=true;
    if(healOrderDriverAssignment(o)) changed=true;
    if(typeof healPhantomPortalClose==='function'&&healPhantomPortalClose(o)) changed=true;
    if(typeof syncOrderDocsOnAssign==='function'&&syncOrderDocsOnAssign(o)) changed=true;
  });
  if(healOrphanOrdersIntoShifts()) changed=true;
  if(typeof syncSequentialCounter==='function'&&syncSequentialCounter()) changed=true;
  return changed;
}
