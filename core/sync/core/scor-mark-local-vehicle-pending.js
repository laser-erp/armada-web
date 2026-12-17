/* Функции из core/sync/sync-core.js (markLocalVehiclePending, pendingLocalVehiclesFromState, mergePendingLocalVehicles, applyPayload …) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-core.js. */
function markLocalVehiclePending(id){
  if(id!=null&&id!=='') pendingLocalVehicleIds.add(String(id));
}
function pendingLocalVehiclesFromState(){
  if(!pendingLocalVehicleIds.size) return [];
  return (state.vehicles||[]).filter(v=>v&&pendingLocalVehicleIds.has(String(v.id))).map(v=>structuredClone(v));
}
function mergePendingLocalVehicles(local){
  if(!Array.isArray(local)||!local.length) return;
  const key=v=>`${String(v.spaceId||'')}|${String(v.plate||'').replace(/\s/g,'').toLowerCase()}`;
  const localSig=v=>{
    if(typeof armadaFleetItemSig==='function') return armadaFleetItemSig('vehicle', v);
    try{ return JSON.stringify(v); }catch(_){ return ''; }
  };
  local.forEach(v=>{
    const byId=state.vehicles.findIndex(x=>x&&String(x.id)===String(v.id));
    const idx=byId>=0?byId:state.vehicles.findIndex(x=>x&&x.plate&&key(x)===key(v));
    if(idx<0){ state.vehicles.push(v); return; }
    // 16.12 (Евгений: «Погрузочная высота не сохраняется»): pending-правка существующей машины
    // (карточка ТС сохраняет локально и отправляет PATCH) не должна затираться ответом другого
    // запроса/полного payload, пока сервер не подтвердил именно эту версию.
    const remote=state.vehicles[idx];
    if(localSig(remote)===localSig(v)) pendingLocalVehicleIds.delete(String(v.id)); // сервер уже знает эту версию
    else state.vehicles[idx]=v; // локальная правка новее — держим до подтверждения PATCH
  });
}
function applyPayload(p, opts){
  if(!p||typeof p!=='object') return;
  // 17.12 P0: superScopeApply — частичный срез супер-режима (/admin/super/spaces/:id/state).
  // Не подменяем полные state.spaces/state.admins срезом и не запускаем migrateSpaces/migrateAdmins
  // (иначе migrateSpaces создаёт dup-пространства админам, чьих space нет в срезе — инцидент 00:18).
  const superScopeApply=!!(opts&&opts.superScopeApply);
  const keepVehicles=pendingLocalVehiclesFromState();
  const keepShifts=opts&&opts.keepShifts;
  const keepOrders=opts&&opts.keepOrders;
  // Сначала tombstone (+ RETIRED), потом фильтр заказов — иначе дубль снова попадает в список
  unionDeletedOrderIds(p.deletedOrderIds||[]);
  state.deletedDriverKeys=Array.isArray(p.deletedDriverKeys)?p.deletedDriverKeys:[];
  state.shifts=Array.isArray(p.shifts)?p.shifts:[];
  (state.shifts||[]).forEach(s=>{ if(Array.isArray(s.orders)) s.orders=stripCancelledFromOrders(s.orders); });
  // Явный массив orders с сервера (в т.ч. []) — закон. Не поднимаем заказы из смен.
  state.orders=Array.isArray(p.orders)?stripCancelledFromOrders(p.orders):[];
  // remoteSeq: сервер задаёт счётчик № базы целиком (после удаления дубля можно сжать нумерацию).
  // Иначе Math.max не даёт seq уменьшиться со старой вкладки.
  if(opts&&opts.remoteSeq) state.seq=Number(p.seq)||0;
  else state.seq=Math.max(Number(p.seq)||0, Number(state.seq)||0);
  const cloudApi=typeof API_BASE==='string'&&!!API_BASE;
  state.vehicles=Array.isArray(p.vehicles)
    ?p.vehicles.map(normalizeFleetVehicle).filter(Boolean)
    :(cloudApi?[]:DEFAULT_VEHICLES.map(v=>normalizeFleetVehicle(v)).filter(Boolean));
  mergePendingLocalVehicles(keepVehicles);
  state.drivers=Array.isArray(p.drivers)?p.drivers:(p.drivers&&p.drivers.length?p.drivers:(cloudApi?[]:DEFAULT_DRIVERS.map(d=>({...d}))));
  state.customers=Array.isArray(p.customers)?p.customers:[];
  // 17.12 P0: урезанный payload (entity-ответ / super-push без коллекций) не должен стирать локальные
  // компании; отсутствие ключа companies = «не загружено», явный массив — источник правды.
  if(Array.isArray(p.companies)) state.companies=p.companies;
  else if(!(Array.isArray(state.companies)&&state.companies.length)) state.companies=[];
  state.finance=Object.assign({}, DEFAULT_FINANCE, p.finance||{});
  // 17.12 P0: не затираем полный state.spaces пустым/отсутствующим полем (частичный срез, entity-ответ,
  // super-push без spaces) — иначе armadaEnsureAdminSpaceInState пересоздавал кабинет stub-ом (инцидент 01:06).
  const localSpaces=Array.isArray(state.spaces)?state.spaces:[];
  const incomingSpaces=Array.isArray(p.spaces)?p.spaces:null;
  if(superScopeApply && localSpaces.length){
    // частичный срез: полный список кабинетов уже в state — не сужаем их до среза
  } else if(incomingSpaces && (incomingSpaces.length || !localSpaces.length)){
    state.spaces=incomingSpaces;
  } else if(!localSpaces.length){
    state.spaces=[];
  }
  if(typeof applyBillingPayload==='function') applyBillingPayload(p.billing);
  else if(p.billing&&typeof p.billing==='object') state.billing=p.billing;
  if(typeof applyEpdBySpacePayload==='function') applyEpdBySpacePayload(p.epdBySpace);
  else if(p.epdBySpace&&typeof p.epdBySpace==='object') state.epdBySpace=p.epdBySpace;
  state.invoices=Array.isArray(p.invoices)?p.invoices:[];
  if(typeof applyDocTemplatesPayload==='function') applyDocTemplatesPayload(p.docTemplates);
  else if(p.docTemplates&&typeof p.docTemplates==='object') state.docTemplates=p.docTemplates;
  state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:''}, state.settings||{}, p.settings||{});
  state.driverInvites=Array.isArray(p.driverInvites)?p.driverInvites:[];
  state.customerPortalInvites=Array.isArray(p.customerPortalInvites)?p.customerPortalInvites:[];
  state.customerPortalLeads=Array.isArray(p.customerPortalLeads)?p.customerPortalLeads.map(normalizeCustomerPortalLead).filter(Boolean):[];
  state.contracts=Array.isArray(p.contracts)?p.contracts.map(c=>typeof normalizeContract==='function'?normalizeContract(c):c):[];
  state.contractsCounter=(p.contractsCounter&&typeof p.contractsCounter==='object')?p.contractsCounter:{year:new Date().getFullYear(), mainSeq:0, tripSeq:{}};
  state.opsLog=Array.isArray(p.opsLog)?p.opsLog:[];
  if(p.marketingMax&&typeof p.marketingMax==='object') state.marketingMax=p.marketingMax;
  if(typeof migrateMarketingMax==='function') migrateMarketingMax();
  if(p.marketingSocial&&typeof p.marketingSocial==='object') state.marketingSocial=p.marketingSocial;
  if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
  state.dataEpoch=Number(p.dataEpoch)||0;
  if(typeof mergeAdminAuthFromRemote==='function'){
    // 17.12 P0: в частичном супер-срезе admins урезаны; полный список уже в state — не смешиваем
    if(!(superScopeApply && Array.isArray(state.admins) && state.admins.length)) mergeAdminAuthFromRemote(p, opts);
  }
  if(!(state.finance.markupPercent>=0)) state.finance.markupPercent=15;
  if(state.finance.markupPercent>80) state.finance.markupPercent=80;
  if(!(state.finance.cityKmThreshold>0)) state.finance.cityKmThreshold=100;
  if(!(state.finance.minWorkHours>=0)) state.finance.minWorkHours=4;
  if(!(state.finance.podachaHours>=0)) state.finance.podachaHours=1;
  if(!(state.finance.podachaEmptyKmLimit>0)) state.finance.podachaEmptyKmLimit=20;
  if(!(state.finance.defaultRatePerHourWork>=0)) state.finance.defaultRatePerHourWork=0;
  if(!(state.finance.defaultRatePerKmCash>0)) state.finance.defaultRatePerKmCash=80;
  state.finance=normalizeFinance(state.finance);
  // Только если поле orders вообще отсутствовало в старых дампах.
  if(!('orders' in p) && state.shifts.length && !state.orders.length){
    state.orders=stripCancelledFromOrders(state.shifts.flatMap(s=>s.orders||[]));
  }
  if(keepShifts && typeof mergeLocalShifts==='function') mergeLocalShifts(keepShifts);
  if(keepOrders && typeof mergeLocalOrders==='function') mergeLocalOrders(keepOrders);
  state.orders=stripCancelledFromOrders(state.orders);
  state.orders.forEach(o=>{
    if(o.customer==null) o.customer="";
    if(o.driverPercent==null && typeof driverPercent==='function') o.driverPercent=driverPercent(o.driverName||DRIVER);
    ensureRoutePoints(o);
  });
  if(typeof migrateCompanies==='function') migrateCompanies();
  if(typeof migrateContractsRegistry==='function') migrateContractsRegistry();
  if(!superScopeApply && typeof migrateAdmins==='function') migrateAdmins();
  if(typeof migrateRolesTariffsFinal==='function'&&migrateRolesTariffsFinal()) bumpDataEpoch('roles-tariffs-final');
  migrateDriverOwners();
  if(!superScopeApply) migrateSpaces();
  if(typeof migrateBilling==='function') migrateBilling();
  if(typeof migrateDriverOrderOwners==='function') migrateDriverOrderOwners();
  if(typeof migrateRepairOrderOwnersBySpace==='function') migrateRepairOrderOwnersBySpace();
  if(typeof migrateShiftOwners==='function') migrateShiftOwners();
  migrateDriverPins();
  if(typeof migrateDedupeAdminMirrorDrivers==='function') migrateDedupeAdminMirrorDrivers();
  migrateCompanyFinance();
  if(typeof healVehicleOdometersFromShifts==='function') healVehicleOdometersFromShifts();
  if(typeof ensureManufacturerServiceIntervals==='function') ensureManufacturerServiceIntervals();
  if(typeof migrateEtoFromMessages==='function') migrateEtoFromMessages();
  // Заказы только в смене (потерялись из state.orders) — поднять в общий список
  (state.shifts||[]).forEach(s=>{
    (s.orders||[]).forEach(o=>{
      if(!o||!o.id) return;
      if(deletedOrderIdSet().has(o.id)) return;
      if(!(state.orders||[]).some(x=>x.id===o.id)){
        state.orders.push(o);
      }
    });
  });
  state.orders=stripCancelledFromOrders(state.orders);
  // Наоборот: заказы в списке, но выпали из смены — вернуть в смену + чат
  if(typeof healOrphanOrdersIntoShifts==='function') healOrphanOrdersIntoShifts();
  if(typeof healAllOrders==='function') healAllOrders();
  migrateArmadaSxOrderReqs();
  if(typeof purgeCancelledOrders==='function') purgeCancelledOrders();
  if(typeof pruneInvoicesForDeletedOrders==='function') pruneInvoicesForDeletedOrders();
  if(typeof migrateRestoreNechaevDriver==='function') migrateRestoreNechaevDriver();
  purgeDeletedDrivers();
  syncSequentialCounter();
  if(typeof syncAdminAsDriverNav==='function') syncAdminAsDriverNav();
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
  if(typeof armadaClampStateToAdminTenant==='function') armadaClampStateToAdminTenant();
}

function abortQueuedStatePush(){
  clearTimeout(persistTimer);
  persistTimer=null;
  syncPushQueued=false;
}

async function awaitSyncPushInFlightCapped(maxMs){
  const cap=Math.max(1000, Number(maxMs)||12000);
  if(!syncPushInFlight) return;
  await Promise.race([
    syncPushInFlight.catch(()=>{}),
    new Promise(r=>setTimeout(r, cap)),
  ]);
  abortQueuedStatePush();
}

function isPushServerStateSuccess(res){
  if(!res||typeof res!=='object') return false;
  if(res.ok===true) return true;
  if(res.syncReadOnly===true) return true;
  if(res.customerOrderSync===true) return true;
  if(res.merged===true) return true;
  if(res.aborted===true) return false;
  if(res.ok===false) return false;
  if(res.ignoredAuthFields&&res.ignoredAuthFields.length) return false;
  if(res.aborted===false) return true;
  return false;
}

function pushServerStateFailureMessage(res, err){
  const base='Не сохранилось на сервере, повторим автоматически';
  const tail=err&&err.message
    ?String(err.message)
    :(res&&(res.reason||res.err||res.message)?String(res.reason||res.err||res.message):'');
  return tail?`${base}: ${tail}`:base;
}

function assertPushServerStateSuccess(res){
  if(res&&res.ignoredAuthFields&&res.ignoredAuthFields.length){
    const e=new Error(res.message||'ignored_auth_fields');
    e.ignoredAuthFields=res.ignoredAuthFields;
    throw e;
  }
  if(!isPushServerStateSuccess(res)){
    const e=new Error(pushServerStateFailureMessage(res));
    if(res&&res.reason) e.pushReason=res.reason;
    throw e;
  }
  return res;
}

function pushServerStateQueued(){
  if(syncPushInFlight){
    syncPushQueued=true;
    return syncPushInFlight;
  }
  // 16.12: запоминаем версию pending-машины на старте пуша; снимаем защиту только если она не изменилась
  // (пользователь мог сохранить карточку ещё раз, пока пуш летел — такую правку сервер ещё не видел).
  const sentPendingVehicles=new Map();
  pendingLocalVehicleIds.forEach(id=>{
    const cur=(state.vehicles||[]).find(v=>v&&String(v.id)===String(id));
    sentPendingVehicles.set(String(id), cur&&typeof armadaFleetItemSig==='function'?armadaFleetItemSig('vehicle',cur):'');
  });
  const push=pushServerState()
    .then(res=>assertPushServerStateSuccess(res))
    .then(res=>{
      sentPendingVehicles.forEach((sig,id)=>{
        if(!sig){ pendingLocalVehicleIds.delete(id); return; }
        const cur=(state.vehicles||[]).find(v=>v&&String(v.id)===String(id));
        const curSig=cur&&typeof armadaFleetItemSig==='function'?armadaFleetItemSig('vehicle',cur):'';
        if(curSig===sig) pendingLocalVehicleIds.delete(id); // ушла именно эта версия — снимаем защиту
      });
      return res;
    }); // ушли на сервер — снимаем защиту
  // 14.12 БАГИ №219: если запрос завис без ответа, «Синхронизация…» не должна висеть вечно — через 30 с показываем ошибку и повторяем.
  let timer=null;
  const timeout=new Promise((_,rej)=>{ timer=setTimeout(()=>rej(new Error('Сервер не ответил за 30 с — повторим автоматически')), 30000); });
  syncPushInFlight=Promise.race([push, timeout])
    .finally(()=>{
      if(timer) clearTimeout(timer);
      syncPushInFlight=null;
      if(syncPushQueued){
        syncPushQueued=false;
        pushServerStateQueued();
      }
    });
  return syncPushInFlight;
}
