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
      // 17.12 P0 (инцидент staging 00:18): ответ супер-режима (/admin/super/hub | /admin/super/spaces/:id/state) —
      // частичный срез (slim spaces/orders, пустые компании/парк; без полного admins). Его нельзя применять
      // через applyPayload/полный merge: иначе state.spaces сужается/пустеет, а migrateSpaces создаёт dup-пространства
      // всем админам. Применяем только super-merge, как в pullRemoteUpdates, и не запускаем миграции.
      if(rec.superScope && typeof armadaSuperMergeHub==='function' && typeof armadaSuperMergeSpace==='function'){
        const f=state.adminOwnerFilter||'all';
        if(f==='all') armadaSuperMergeHub(rec.payload);
        else if(f!=='_none') armadaSuperMergeSpace(rec.payload, f);
        writeLocalStorageSnapshot();
        if(currentAdmin&&typeof scheduleAdminRerender==='function') scheduleAdminRerender();
        syncStatus='ok';
        touchSyncServerOk();
        console.info('init-cloud-sync', 'super-scope', f);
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
      // Если на сервере больше заказов (например, после импорта истории бота),
      // серверный срез важнее локальной эпохи: иначе клиент навсегда застревает на старом кэше.
      const remoteHasMoreOrders=Array.isArray(remote.orders)
        && Array.isArray(state.orders)
        && remote.orders.length>state.orders.length;
      const replaceStaleLocal = remoteHasMoreOrders && localEpoch>remoteEpoch;
      // Сервер — источник правды при старте, если эпоха не ниже локальной.
      // Раньше при равной эпохе «более новый» localStorage затирал очистку на сервере.
      if(remoteEpoch>=localEpoch || !localEpoch || remoteHasMoreOrders){
        const localShifts=replaceStaleLocal?[]:(state.shifts||[]).map(s=>structuredClone(s));
        const localOrders=replaceStaleLocal?[]:(state.orders||[]).map(o=>structuredClone(o));
        const preserve=typeof localOrdersToPreserveOnRemoteMerge==='function'
          ?localOrdersToPreserveOnRemoteMerge(localOrders, remote)
          :localOrders;
        applyPayload(remote, {keepShifts:localShifts, keepOrders:preserve, remoteSeq:true, remoteWinsAuth:true});
        // 16.12: после стартового /state помечаем «уже на сервере» то, что совпало с remote, — иначе первый же
        // persist пере-PATCH-ил все ТС/заказы/смены (rev рос без правок, а ответы по чужим записям затирали карточку).
        if(typeof seedAdminEntityPushBaselineAfterRemoteMerge==='function') seedAdminEntityPushBaselineAfterRemoteMerge(remote);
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
        if(typeof seedAdminEntityPushBaselineAfterRemoteMerge==='function') seedAdminEntityPushBaselineAfterRemoteMerge(remote);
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
  /* staff-кабинеты (медик/механик) висят на том же «данные обновились»: super-scope pull после входа
     и minor-merge не шлют sync:pulled:admin, но зовут scheduleAdminRerender — перерисовываем и их. */
  if(typeof refreshStaffCabinetAfterSync==='function') refreshStaffCabinetAfterSync();
  if(typeof renderAdminDebounced==='function') renderAdminDebounced();
  else if(typeof renderAdmin==='function') renderAdmin();
}
