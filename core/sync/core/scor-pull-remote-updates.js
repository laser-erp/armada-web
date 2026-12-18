/* Функции из core/sync/sync-core.js (pullRemoteUpdates) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-core.js. */

async function pullRemoteUpdates(reason){
  const customerPull=reason==='customer-open'||reason==='customer-refresh';
  const fastPoll=reason==='poll'&&armadaSessionFastPollEnabled();
  if(!armadaBackgroundRemoteSyncEnabled() && !customerPull && !fastPoll) return false;
  if(autoSyncBusy) return false;
  if(!navigator.onLine) return false;
  if(Date.now()<pullBackoffUntil) return false;
  // Не мешаем активному вводу закрытия/создания — только если шаг idle или просмотр
  const busyStep=state.orderStep&&state.orderStep!=='idle'&&state.orderStep!=='postCloseWhere';
  if(busyStep && reason==='poll') return false;
  autoSyncBusy=true;
  try{
    if(typeof armadaClearOrdersCacheOnAdminScopeChange==='function') armadaClearOrdersCacheOnAdminScopeChange();
    const rec=await fetchServerState();
    if(!rec) return false;
    if(rec.unchanged){
      if(typeof armadaClampStateToAdminTenant==='function'&&armadaClampStateToAdminTenant()){
        writeLocalStorageSnapshot();
        if(currentAdmin&&typeof scheduleAdminRerender==='function') scheduleAdminRerender();
      }
      touchSyncServerOk();
      updateSyncHint();
      return false;
    }
    pbRecordId=rec.id;
    const remote=rec.payload||{};
    if(rec.superScope&&typeof armadaSuperMergeHub==='function'&&typeof armadaSuperMergeSpace==='function'){
      const f=state.adminOwnerFilter||'all';
      if(f==='all') armadaSuperMergeHub(remote);
      else if(f!=='_none') armadaSuperMergeSpace(remote, f);
      writeLocalStorageSnapshot();
      if(currentAdmin&&typeof scheduleAdminRerender==='function') scheduleAdminRerender();
      touchSyncServerOk();
      updateSyncHint();
      console.info('auto-sync', reason, 'super-scope', f);
      return true;
    }
    const remoteEpoch=Number(remote.dataEpoch)||0;
    const localEpoch=Number(state.dataEpoch)||0;
    const remoteHasMoreOrders=Array.isArray(remote.orders)
      && Array.isArray(state.orders)
      && remote.orders.length>state.orders.length;
    const replaceStaleLocal = remoteHasMoreOrders && remoteEpoch<=localEpoch;
    if(remoteEpoch<=localEpoch && !remoteHasMoreOrders){
      let minor=false;
      if(typeof mergeRemoteShiftClosures==='function'&&mergeRemoteShiftClosures(remote)){
        bumpDataEpoch('poll-remote-shift-close');
        minor=true;
      }
      // №143: смены с более новой версией строки — без ожидания эпохи (логист/сотрудники)
      if(typeof mergeRemoteShiftsNewerRev==='function'&&mergeRemoteShiftsNewerRev(remote)) minor=true;
      if(typeof pruneLocalShiftsAbsentFromRemote==='function'&&pruneLocalShiftsAbsentFromRemote(remote)) minor=true;
      if(typeof pruneLocalOrdersAbsentFromRemote==='function'&&pruneLocalOrdersAbsentFromRemote(remote)) minor=true;
      if(typeof mergeRemoteOrderAssignments==='function'&&mergeRemoteOrderAssignments(remote)) minor=true;
      if(minor){
        writeLocalStorageSnapshot();
        if(currentAdmin&&typeof scheduleAdminRerender==='function') scheduleAdminRerender();
        touchSyncServerOk();
        updateSyncHint();
        console.info('auto-sync', reason, 'remote-prune epoch', remoteEpoch);
        return true;
      }
      return false;
    }
    const localShifts=replaceStaleLocal?[]:(state.shifts||[]).map(s=>structuredClone(s));
    const localOrders=replaceStaleLocal?[]:(state.orders||[]).map(o=>structuredClone(o));
    const localInvoices=replaceStaleLocal?[]:(state.invoices||[]).map(i=>structuredClone(i));
    const liveShift=(!replaceStaleLocal && state.shift && !state.shift.endedAt) ? structuredClone(state.shift) : null;
    const inDriver=!!DRIVER && !!document.querySelector('#driver.show');
    const inAdmin=!!currentAdmin && !inDriver;
    const detailId=state.detailId;
    const keepStep=state.orderStep;
    const keepDraft=state.draft?structuredClone(state.draft):{};
    const keepMessages=(state.messages||[]).slice();
    const keepUiStep=state.step;
    const ordersOpen=!!document.querySelector('#orders-panel.show');
    const cabinetOpen=!!document.querySelector('#cabinet-panel.show');
    applyPayload(remote, {remoteSeq:true, remoteWinsAuth:true});
    if(typeof seedAdminEntityPushBaselineAfterRemoteMerge==='function') seedAdminEntityPushBaselineAfterRemoteMerge(remote);
    mergeLocalShifts(localShifts);
    if(liveShift) mergeLocalShifts([liveShift]);
    mergeLocalOrders(localOrders);
    if(typeof mergeLocalInvoices==='function') mergeLocalInvoices(localInvoices);
    if(typeof mergeRemoteOrderAssignments==='function') mergeRemoteOrderAssignments(remote);
    const assignSnapBefore=typeof orderAssignmentRepairSnap==='function'?orderAssignmentRepairSnap():[];
    if(typeof pruneLocalOrdersAbsentFromRemote==='function') pruneLocalOrdersAbsentFromRemote(remote);
    if(typeof pruneLocalShiftsAbsentFromRemote==='function') pruneLocalShiftsAbsentFromRemote(remote);
    if(typeof reconcileOrdersAfterSync==='function') reconcileOrdersAfterSync();
    else if(typeof healOrphanOrdersIntoShifts==='function') healOrphanOrdersIntoShifts();
    migrateEtoFromMessages();
    writeLocalStorageSnapshot();
    if(inAdmin&&typeof pushRepairedAssignmentsIfNeeded==='function') await pushRepairedAssignmentsIfNeeded(assignSnapBefore);
    // фаза 7.1: ядро сообщает «данные обновлены», кабинет обновляет свои экраны сам (core/core-events.js)
    if(inDriver){
      armadaCoreEmit('sync:pulled:driver', { keepStep, keepDraft, keepUiStep, keepMessages, ordersOpen, cabinetOpen });
    } else if(inAdmin){
      armadaCoreEmit('sync:pulled:admin', { detailId });
    } else if(typeof currentCustomer!=='undefined' && currentCustomer || document.querySelector('#customer-portal.show')){
      armadaCoreEmit('sync:pulled:customer', {});
    }
    syncStatus='ok';
    syncPullDegraded=false;
    pullFailCount=0;
    pullBackoffUntil=0;
    touchSyncServerOk();
    updateSyncHint();
    console.info('auto-sync', reason, 'epoch', remoteEpoch);
    return true;
  }catch(err){
    syncPullDegraded=true;
    pullFailCount=Math.min(pullFailCount+1, 12);
    const is429=err&&(err.httpStatus===429||/rate_limit/i.test(String(err.message||'')));
    const expBase=is429?2000*Math.pow(2, Math.min(pullFailCount, 8)):4000*pullFailCount;
    const retryExtra=is429&&err.retryAfterMs?err.retryAfterMs:0;
    pullBackoffUntil=Date.now()+Math.max(retryExtra, Math.min(SYNC_BACKOFF_MAX_MS, expBase));
    updateSyncHint();
    console.warn('auto-sync', reason, err);
    return false;
  }finally{
    autoSyncBusy=false;
  }
}
