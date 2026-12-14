/* Функции из store.js (normalizeFinance, orderTariffDimensions, allOrders, invalidateAllOrdersCache …) — перенесено без изменений, фаза 7.4. Грузится ДО store.js. */
function normalizeFinance(f){
  const s=Object.assign({}, DEFAULT_FINANCE, f||{});
  let markup=+s.markupPercent; if(Number.isNaN(markup)) markup=15;
  s.markupPercent=Math.min(80, Math.max(0, markup));
  s.cityKmThreshold=(+s.cityKmThreshold>0)?+s.cityKmThreshold:100;
  s.suburbKmThreshold=(+s.suburbKmThreshold>0)?+s.suburbKmThreshold:30;
  s.minWorkHours=(+s.minWorkHours>=0)?+s.minWorkHours:4;
  s.podachaHours=(+s.podachaHours>=0)?+s.podachaHours:1;
  s.podachaEmptyKmLimit=(+s.podachaEmptyKmLimit>0)?+s.podachaEmptyKmLimit:20;
  s.defaultRatePerHourWork=(+s.defaultRatePerHourWork>0)?+s.defaultRatePerHourWork:0;
  s.defaultRatePerKmCash=(+s.defaultRatePerKmCash>0)?+s.defaultRatePerKmCash:80;
  s.ratePerKmOutsideKad=(+s.ratePerKmOutsideKad>0)?+s.ratePerKmOutsideKad:0;
  s.payloadFromTons=(+s.payloadFromTons>0)?+s.payloadFromTons:0;
  s.payloadToTons=(+s.payloadToTons>0)?+s.payloadToTons:5;
  s.lengthFromM=(+s.lengthFromM>0)?+s.lengthFromM:0;
  s.lengthToM=(+s.lengthToM>0)?+s.lengthToM:0;
  s.bodyMultReefer=clampMult(s.bodyMultReefer, 1.25);
  s.bodyMultDump=clampMult(s.bodyMultDump, 1.15);
  s.heavyTonsFrom=(+s.heavyTonsFrom>0)?+s.heavyTonsFrom:20;
  s.heavyMult=clampMult(s.heavyMult, 1.15);
  let fee=+s.logistFeePercent; if(Number.isNaN(fee)) fee=10;
  s.logistFeePercent=Math.min(40, Math.max(0, fee));
  const byType={};
  const src=f&&f.byType&&typeof f.byType==='object'?f.byType:{};
  Object.keys(src).forEach(id=>{
    const row=src[id];
    if(!row||typeof row!=='object') return;
    const rate=+row.ratePerHour;
    if(!(rate>0)) return;
    const hours=+row.minWorkHours;
    const podacha=+row.podachaHours;
    const km=+row.cityKmThreshold;
    const perKm=+row.ratePerKm;
    const emptyLim=+row.podachaEmptyKmLimit;
    const kad=+row.ratePerKmKad;
    const fromTons=+row.payloadFromTons;
    const toTons=+row.payloadToTons;
    const lenFrom=+row.lengthFromM;
    const lenTo=+row.lengthToM;
    byType[String(id)]={
      ratePerHour:rate,
      payloadFromTons:(row.payloadFromTons===''||row.payloadFromTons==null||!(fromTons>0))?0:fromTons,
      payloadToTons:(row.payloadToTons===''||row.payloadToTons==null||!(toTons>0))?0:toTons,
      lengthFromM:(row.lengthFromM===''||row.lengthFromM==null||!(lenFrom>0))?0:lenFrom,
      lengthToM:(row.lengthToM===''||row.lengthToM==null||!(lenTo>0))?0:lenTo,
      minWorkHours:(row.minWorkHours===''||row.minWorkHours==null||Number.isNaN(hours))?s.minWorkHours:hours,
      podachaHours:(row.podachaHours===''||row.podachaHours==null||Number.isNaN(podacha))?s.podachaHours:podacha,
      podachaEmptyKmLimit:(row.podachaEmptyKmLimit===''||row.podachaEmptyKmLimit==null||!(emptyLim>0))?s.podachaEmptyKmLimit:emptyLim,
      cityKmThreshold:(row.cityKmThreshold===''||row.cityKmThreshold==null||!(km>0))?s.cityKmThreshold:km,
      ratePerKm:(row.ratePerKm===''||row.ratePerKm==null||!(perKm>0))?s.defaultRatePerKmCash:perKm,
      ratePerKmKad:(row.ratePerKmKad===''||row.ratePerKmKad==null||!(kad>0))?0:kad
    };
  });
  s.byType=byType;
  const normRule=(row,fallbackBody)=>{
    if(!row||typeof row!=='object') return null;
    const rate=+row.ratePerHour;
    const body=String(row.bodyTypeId||fallbackBody||'').trim();
    return {
      id:String(row.id||fallbackBody||uuid()).slice(0,40),
      bodyTypeId:body,
      payloadFromTons:(+row.payloadFromTons>0)?+row.payloadFromTons:0,
      payloadToTons:(+row.payloadToTons>0)?+row.payloadToTons:0,
      lengthFromM:(+row.lengthFromM>0)?+row.lengthFromM:0,
      lengthToM:(+row.lengthToM>0)?+row.lengthToM:0,
      widthM:(+row.widthM>0)?+row.widthM:0,
      heightM:(+row.heightM>0)?+row.heightM:0,
      ratePerHour:(rate>0)?rate:0,
      minWorkHours:(+row.minWorkHours>=0)?+row.minWorkHours:s.minWorkHours,
      podachaHours:(+row.podachaHours>=0)?+row.podachaHours:s.podachaHours,
      podachaEmptyKmLimit:(+row.podachaEmptyKmLimit>0)?+row.podachaEmptyKmLimit:s.podachaEmptyKmLimit,
      cityKmThreshold:(+row.cityKmThreshold>0)?+row.cityKmThreshold:s.cityKmThreshold,
      ratePerKm:(+row.ratePerKm>0)?+row.ratePerKm:s.defaultRatePerKmCash,
      ratePerKmKad:(+row.ratePerKmKad>0)?+row.ratePerKmKad:0
    };
  };
  let tariffRules=Array.isArray(f&&f.tariffRules)?f.tariffRules.map(r=>normRule(r)).filter(Boolean):[];
  if(!tariffRules.length){
    Object.keys(byType).forEach(id=>{ const r=normRule(byType[id], id); if(r) tariffRules.push(r); });
  }
  s.tariffRules=tariffRules;
  return s;
}
/** Параметры для тарифа = требования груза; после назначения ТС — подставляем машину, если в заявке пусто. */
function orderTariffDimensions(o){
  if(!o) return {bodyGroup:'board', bodyTypeId:'', payloadTons:0, lengthM:0};
  let payloadTons=+o.reqPayloadTons||0;
  let lengthM=+o.reqLengthM||0;
  const assigned=(o.vehiclePlate&&typeof vehicle==='function')?vehicle(o.vehiclePlate, o.ownCompanyId||null):null;
  if(assigned){
    if(!(payloadTons>0)&&+assigned.payloadTons>0) payloadTons=+assigned.payloadTons;
    if(!(lengthM>0)&&+assigned.bodyLengthM>0) lengthM=+assigned.bodyLengthM;
  }
  let widthM=+o.reqWidthM||0;
  let heightM=+o.reqHeightM||0;
  if(assigned){
    if(!(widthM>0)&&+assigned.bodyWidthM>0) widthM=+assigned.bodyWidthM;
    if(!(heightM>0)&&+assigned.bodyHeightM>0) heightM=+assigned.bodyHeightM;
  }
  let vtypeId='';
  if(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0]) vtypeId=String(o.vehicleTypeIds[0]).trim();
  else if(o.vehicleTypeId) vtypeId=String(o.vehicleTypeId).trim();
  const bodyGroup=String(o.reqBodyType||'').trim()||mapVtypeToBodyType(vtypeId)||(assigned&&assigned.bodyTypeId)||'board';
  return {bodyGroup, bodyTypeId:vtypeId||bodyGroup, payloadTons, lengthM, widthM, heightM};
}
function allOrders(){
  const epoch=state.dataEpoch;
  if(_allOrdersSortedCache&&_allOrdersSortedCache.epoch===epoch) return _allOrdersSortedCache.list;
  const list=(state.orders||[]).slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  _allOrdersSortedCache={epoch,list};
  return list;
}
function invalidateAllOrdersCache(){ _allOrdersSortedCache=null; }
function touchSyncServerOk(){
  syncLastServerOkAt=Date.now();
  syncPushDegraded=false;
}
function syncServerRecentlyOk(){
  return syncLastServerOkAt>0 && (Date.now()-syncLastServerOkAt)<SYNC_SERVER_OK_GRACE_MS;
}
function scheduleSyncPushRetry(){
  if(syncPushRetryTimer) return;
  syncPushRetryTimer=setTimeout(()=>{
    syncPushRetryTimer=null;
    if(navigator.onLine===false) return;
    const run=armadaCustomerMustNotPatchState()
      ?flushCustomerPortalSyncQueue()
      :pushServerStateQueued();
    run
      .then(()=>applySyncPushSuccess())
      .catch(err=>applySyncPushFailure(err, 'sync push retry'));
  }, 8000);
}
function applySyncPushSuccess(){
  touchSyncServerOk();
  syncStatus='ok';
  syncLastErrorMessage='';
  syncPullDegraded=false;
  pullFailCount=0;
  if(typeof updateDriverNetHint==='function') updateDriverNetHint();
  if(typeof updateSyncHint==='function') updateSyncHint();
}
function armadaGetSyncStatus(){ return syncStatus; }
function armadaClearSyncPushRetry(){
  if(syncPushRetryTimer){ clearTimeout(syncPushRetryTimer); syncPushRetryTimer=null; }
}
function applySyncPushFailure(err, ctx){
  console.warn(ctx||'sync push', err);
  syncLastErrorMessage=err&&err.message?String(err.message):'';
  syncOwnerSubscriptionWarning='';
  syncPushDegraded=true;
  if(navigator.onLine===false){
    syncStatus='local';
  } else if(syncServerRecentlyOk()){
    syncStatus='ok';
  } else {
    syncStatus='error';
  }
  scheduleSyncPushRetry();
  if(typeof updateDriverNetHint==='function') updateDriverNetHint();
  if(typeof updateSyncHint==='function') updateSyncHint();
}
/** Компании с парком (наша / перевозчик) в текущем кабинете. */
function catalogSpaceIds(){
  return new Set((state.spaces||[]).map(s=>s&&s.id).filter(Boolean));
}
/** Компании для селекта «Компания» в справочнике (только companies[], не spaces). */
function catalogCompaniesForSelect(){
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  const spaceIds=catalogSpaceIds();
  return (state.companies||[]).filter(c=>{
    if(!c||!c.id||spaceIds.has(c.id)) return false;
    if(!inSpace(c)) return false;
    return companyHasRole(c,'own')||companyHasRole(c,'carrier');
  });
}
function catalogFleetCompanies(){
  return catalogCompaniesForSelect();
}
/** Выбранная компания для фильтра вкладок (null = все компании в кабинете). */
function catalogScopeCompanyId(){
  return catalogDriverCompanyId||null;
}
function driverInCatalogScope(d, scopeCompanyId, viewSpaceId){
  if(!d) return false;
  if(typeof companyInMySpace==='function'){
    const co=d.companyId?findCompanyById(d.companyId):null;
    if(co && !companyInMySpace(co)) return false;
    if(!co && d.spaceId && viewSpaceId && d.spaceId!==viewSpaceId) return false;
  }
  if(scopeCompanyId) return d.companyId===scopeCompanyId;
  if(viewSpaceId){
    if(d.spaceId===viewSpaceId) return true;
    const co=d.companyId?findCompanyById(d.companyId):null;
    return !!(co&&co.spaceId===viewSpaceId);
  }
  const co=d.companyId?findCompanyById(d.companyId):null;
  return co?typeof companyInMySpace==='function'?companyInMySpace(co):true:false;
}
