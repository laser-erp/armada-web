/* Функции из core/order/order-guards.js (adminOrderPastPickup, shouldBlockPhantomCloseMerge, orderProgressScore, mergeOrderAssignmentFields …) — перенесено без изменений, фаза 7.4. Грузится ДО core/order/order-guards.js. */

function adminOrderPastPickup(o, nowMs){
  if(!o||o.cancelledAt||(o.closedAt&&o.cancelReason)) return false;
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return false;
  if(o.startOdometer!=null||o.arrivedAt||o.departOdometer!=null) return false;
  const at=o.vehicleAt;
  if(!at) return false;
  const t=Date.parse(at);
  if(!Number.isFinite(t)) return false;
  const now=nowMs!=null?nowMs:Date.now();
  return t<now;
}

function shouldBlockPhantomCloseMerge(cur, k){
  const closeKeys=new Set(['departOdometer','startOdometer','endOdometer','previousOdometer','emptyKmBefore','loadedKm','emptyKmAfter','departAt','arrivedAt','endAt','parkingAt','closedAt']);
  if(!cur||!closeKeys.has(k)) return false;
  if(typeof isUnassignedPortalOrder==='function'&&isUnassignedPortalOrder(cur)) return true;
  if(orderNeverStartedTrip(cur)&&typeof orderKeepsLogist==='function'&&orderKeepsLogist(cur)) return true;
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(cur)&&cur.startOdometer==null) return true;
  return false;
}

/** Полнота заказа для merge: закрытый с одометрами всегда выше «открытой дырки». */
function orderProgressScore(o){
  if(!o) return 0;
  let n=0;
  if(o.departOdometer!=null) n+=2;
  if(o.startOdometer!=null) n+=3;
  if(o.endOdometer!=null) n+=4;
  if(o.loadedKm!=null) n+=2;
  if(o.emptyKmBefore!=null) n+=1;
  if(o.emptyKmAfter!=null) n+=1;
  if(o.departAt) n+=1;
  if(o.arrivedAt) n+=1;
  if(o.loadedDepartAt) n+=1;
  if(o.endAt) n+=1;
  if(o.parkingAt) n+=1;
  if(o.closedAt || (typeof looksClosedOrder==='function' && looksClosedOrder(o))) n+=6;
  return n;
}

function mergeOrderAssignmentFields(cur, lo){
  if(!cur||!lo) return false;
  let changed=false;
  const curA=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(cur);
  const loA=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(lo);
  if(curA&&!loA) return false;
  if(loA&&!curA){
    ORDER_ASSIGN_KEYS.forEach(k=>{
      if(lo[k]!=null&&lo[k]!==''&&cur[k]!==lo[k]){ cur[k]=lo[k]; changed=true; }
    });
    if(lo.transportApp&&!cur.transportApp){ cur.transportApp=lo.transportApp; changed=true; }
    if(lo.overloadAck&&!cur.overloadAck){ cur.overloadAck=lo.overloadAck; changed=true; }
    if(lo.customerDriverDocsConfirm&&!cur.customerDriverDocsConfirm){
      cur.customerDriverDocsConfirm=structuredClone(lo.customerDriverDocsConfirm);
      changed=true;
    }
    if(lo.customerDriverDocsConfirmRev!=null&&cur.customerDriverDocsConfirmRev!==lo.customerDriverDocsConfirmRev){
      cur.customerDriverDocsConfirmRev=lo.customerDriverDocsConfirmRev;
      changed=true;
    }
    if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(cur);
  }else if(loA&&curA){
    const loDrv=String(lo.ownFleetDriverId||lo.driverId||'');
    const curDrv=String(cur.ownFleetDriverId||cur.driverId||'');
    if(loDrv&&curDrv&&loDrv!==curDrv){
      const loRev=orderAssignmentMergeRevision(lo);
      const curRev=orderAssignmentMergeRevision(cur);
      if(loRev>curRev||(loRev===curRev&&lo.customerDriverDocsConfirm&&!cur.customerDriverDocsConfirm)){
        ORDER_ASSIGN_KEYS.forEach(k=>{
          if(lo[k]!=null&&lo[k]!==''&&cur[k]!==lo[k]){ cur[k]=lo[k]; changed=true; }
        });
        if(lo.transportApp){ cur.transportApp=structuredClone(lo.transportApp); changed=true; }
        if(lo.customerDriverDocsConfirm){
          cur.customerDriverDocsConfirm=structuredClone(lo.customerDriverDocsConfirm);
          changed=true;
        }
        if(lo.customerDriverDocsConfirmRev!=null&&cur.customerDriverDocsConfirmRev!==lo.customerDriverDocsConfirmRev){
          cur.customerDriverDocsConfirmRev=lo.customerDriverDocsConfirmRev;
          changed=true;
        }
        if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(cur);
      }
    }
  }
  return changed;
}

function mergeTwoOrderCopies(cur, lo){
  if(!cur||!lo) return false;
  let changed=false;
  const keepAssign=orderAssignmentSnapshot(cur);
  const keepBookLink=snapshotOrderBookAndLink(cur);
  // БАГИ №159: копия с бо́льшим прогрессом рейса (водитель отметил «выехал») целиком ложилась поверх локальной вместе с ЭТрН —
  // подпись логиста (T2), ещё не дошедшая до сервера, терялась. Локальные подписанные титулы сохраняем.
  const keepEtrn=cur.etrn&&typeof cur.etrn==='object'?structuredClone(cur.etrn):null;
  if(orderProgressScore(lo)>orderProgressScore(cur)){
    Object.assign(cur, lo);
    restoreOrderBookAndLinkIfLost(cur, keepBookLink);
    if(keepEtrn){
      if(cur.etrn&&cur.etrn===lo.etrn) cur.etrn=structuredClone(lo.etrn);
      if(typeof carryOrderEtrnSignatures==='function') carryOrderEtrnSignatures({ etrn:keepEtrn }, cur);
    }
    changed=true;
  } else if(mergeOrderFields(cur, lo)){
    changed=true;
  }
  if(mergeOrderAssignmentFields(cur, lo)) changed=true;
  if(restoreOrderAssignmentIfLost(cur, keepAssign)) changed=true;
  if(mergeOrderEtrn(cur, lo)) changed=true;
  if(typeof healPhantomPortalClose==='function'&&healPhantomPortalClose(cur)) changed=true;
  return changed;
}

function mergeRemoteShiftClosures(remote){
  if(!remote||typeof remote!=='object') return false;
  const remoteShifts=Array.isArray(remote.shifts)?remote.shifts:[];
  if(!remoteShifts.length) return false;
  let changed=false;
  const byId=new Map((state.shifts||[]).map(s=>[s.id,s]));
  remoteShifts.forEach(rs=>{
    if(!rs||!rs.id||!rs.endedAt) return;
    const cur=byId.get(rs.id);
    if(!cur||cur.endedAt) return;
    cur.endedAt=rs.endedAt;
    if(rs.parkingOdometer!=null) cur.parkingOdometer=rs.parkingOdometer;
    if(rs.lastOdometerPoint!=null) cur.lastOdometerPoint=rs.lastOdometerPoint;
    if(rs.completedAt) cur.completedAt=rs.completedAt;
    if(rs.abandoned!=null) cur.abandoned=rs.abandoned;
    changed=true;
  });
  if(state.shift&&state.shift.id){
    const canon=byId.get(state.shift.id);
    if(canon&&canon.endedAt){ state.shift=null; changed=true; }
  }
  return changed;
}

/**
 * БАГИ №143: логист не видел ЕТО водителя 23–97 с. Свои действия логиста поднимают эпоху данных только локально,
 * запись смены водителем поднимает серверную на 1 — пока серверная ≤ локальной, sync брал с сервера лишь закрытия смен.
 * Версия строки таблицы смен (_entityRev) — надёжнее эпохи: у логиста/сотрудников (не у водителя — у него свои правки)
 * берём серверную смену, если её версия выше, и новые смены, которых ещё нет локально. Заказы и чат смены — объединяем.
 */
function mergeRemoteShiftsNewerRev(remote){
  if(typeof DRIVER!=='undefined'&&DRIVER) return false;
  if(!remote||typeof remote!=='object'||!Array.isArray(remote.shifts)) return false;
  let changed=false;
  state.shifts=state.shifts||[];
  const byId=new Map(state.shifts.map(s=>[s&&s.id,s]));
  remote.shifts.forEach(rs=>{
    if(!rs||!rs.id) return;
    const rr=Number(rs._entityRev);
    if(!(rr>0)) return;
    const cur=byId.get(rs.id);
    if(!cur){
      state.shifts.unshift(structuredClone(rs));
      changed=true;
      return;
    }
    if(cur._localPendingSync===true) return;
    if(!(rr>(Number(cur._entityRev)||0))) return;
    const keepOrders=cur.orders, keepMsgs=cur.messages;
    Object.assign(cur, structuredClone(rs));
    cur.orders=keepOrders||rs.orders||[];
    cur.messages=keepMsgs||rs.messages||[];
    if(typeof mergeShiftOrders==='function') mergeShiftOrders(cur, rs);
    if(typeof mergeShiftMessages==='function') mergeShiftMessages(cur, rs);
    changed=true;
  });
  return changed;
}
