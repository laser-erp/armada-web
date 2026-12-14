/* Функции из core/sync/sync-core.js (initCloudSync, scheduleAdminRerender) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-core.js. */

async function initCloudSync(){
  // 14.12 БАГИ №219: стартовая отправка тоже с ограничением по времени, иначе «Синхронизация…» может висеть вечно
  const pushInit=()=>Promise.race([
    pushServerState(),
    new Promise((_,rej)=>setTimeout(()=>rej(new Error('Сервер не ответил за 30 с — повторим автоматически')), 30000)),
  ]);
  if(!API_BASE){
    syncStatus='local';
    if(typeof updateSyncHint==='function') updateSyncHint();
    return;
  }
  syncStatus='syncing';
  try{
    const rec=await fetchServerState(INIT_FETCH_MS);
    if(rec){
      pbRecordId=rec.id;
      if(rec.unchanged){
        if(typeof armadaClampStateToAdminTenant==='function') armadaClampStateToAdminTenant();
        syncStatus='ok';
        touchSyncServerOk();
        return;
      }
      if(!rec.payload){
        await pushInit();
        syncStatus='ok';
        touchSyncServerOk();
        return;
      }
      const remote=rec.payload;
      if(armadaRemotePayloadIsLoginBootstrap(remote)){
        mergeLoginCatalogFromRemote(remote);
        if(typeof mergeAdminAuthFromRemote==='function') mergeAdminAuthFromRemote(remote, {remoteWinsAuth:true});
        if(typeof migrateSpaces==='function') migrateSpaces();
        if(typeof migrateDriverPins==='function') migrateDriverPins();
        if(typeof migrateAdmins==='function') migrateAdmins();
        persistLocalOnly();
        syncStatus='ok';
        touchSyncServerOk();
        return;
      }
      const remoteEpoch=Number(remote.dataEpoch)||0;
      const localEpoch=Number(state.dataEpoch)||0;
      // Сервер — источник правды при старте, если эпоха не ниже локальной.
      // Раньше при равной эпохе «более новый» localStorage затирал очистку на сервере.
      if(remoteEpoch>=localEpoch || !localEpoch){
        const localShifts=(state.shifts||[]).map(s=>structuredClone(s));
        const localOrders=(state.orders||[]).map(o=>structuredClone(o));
        const preserve=typeof localOrdersToPreserveOnRemoteMerge==='function'
          ?localOrdersToPreserveOnRemoteMerge(localOrders, remote)
          :localOrders;
        applyPayload(remote, {keepShifts:localShifts, keepOrders:preserve, remoteSeq:true, remoteWinsAuth:true});
        if(typeof healOrphanOrdersIntoShifts==='function') healOrphanOrdersIntoShifts();
        migrateEtoFromMessages();
        const assignSnapBefore=typeof orderAssignmentRepairSnap==='function'?orderAssignmentRepairSnap():[];
        if(typeof pruneLocalOrdersAbsentFromRemote==='function') pruneLocalOrdersAbsentFromRemote(remote);
        if(typeof reconcileOrdersAfterSync==='function') reconcileOrdersAfterSync();
    writeLocalStorageSnapshot();
        if(typeof pushRepairedAssignmentsIfNeeded==='function') await pushRepairedAssignmentsIfNeeded(assignSnapBefore);
      } else {
        // Локальная эпоха выше — tombstone удалений с сервера всё равно применяем.
        unionDeletedOrderIds(remote.deletedOrderIds||[]);
        if(typeof purgeDeadOrdersEverywhere==='function') purgeDeadOrdersEverywhere();
        if(typeof pruneInvoicesForDeletedOrders==='function') pruneInvoicesForDeletedOrders();
        if(typeof mergeRemoteOrderAssignments==='function'&&mergeRemoteOrderAssignments(remote)) bumpDataEpoch('merge-remote-assign-init');
        if(typeof pruneLocalOrdersAbsentFromRemote==='function') pruneLocalOrdersAbsentFromRemote(remote);
        if(typeof reconcileOrdersAfterSync==='function') reconcileOrdersAfterSync();
        if(typeof mergeAdminAuthFromRemote==='function'){
          mergeAdminAuthFromRemote(remote, {remoteWinsAuth:true});
        }
        if(typeof migrateAdmins==='function') migrateAdmins();
        if(typeof migrateSpaces==='function') migrateSpaces();
        if(typeof migrateDriverPins==='function') migrateDriverPins();
        persistLocalOnly();
        await pushInit();
      }
    } else {
      await pushInit();
    }
    if(typeof armadaClearOrdersCacheOnAdminScopeChange==='function') armadaClearOrdersCacheOnAdminScopeChange();
    syncStatus='ok';
    touchSyncServerOk();
  }catch(err){
    applySyncPushFailure(err, 'PB init');
  }
}

function scheduleAdminRerender(){
  if(typeof renderAdminDebounced==='function') renderAdminDebounced();
  else if(typeof renderAdmin==='function') renderAdmin();
}
