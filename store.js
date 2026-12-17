/* АРМАДА store: state / persist / PocketBase (phase2 chunk B) */
const APP_BUILD=(typeof globalThis!=='undefined'&&globalThis.ARMADA_APP_BUILD)||'2026-12-16-rollback-528559af';
try{ initEntryFromPage(); }catch(_){}
/** Backend API (S0). Локально → armada-api; на проде → Caddy prefix. */
const API_BASE=(()=>{
  if(typeof location==='undefined') return '';
  const h=location.hostname;
  if(h==='localhost'||h==='127.0.0.1') return 'http://127.0.0.1:8787';
  if(isArmadaProdHost(h)) return `${location.origin}/armada-api`;
  return '';
})();
/** UUID без HTTPS: crypto.randomUUID на http:// часто недоступен и ломал «Открыть смену». */
/* uuid, formatPhone, isValidRuMobilePhone … → core/store/store-uuid.js (фаза 7.4) */
/** Общая база на VPS; с GitHub Pages тоже ходим сюда (нужен HTTP-сайт приложения). */
const PB_BASE=(function(){
  const h=location.hostname;
  if(isArmadaProdHost(h)) return location.origin;
  return ARMADA_LIVE_ORIGIN;
})();
console.info("АРМАДА build", APP_BUILD, "PB", PB_BASE);
const saved=loadInitialLocalPayload();
/** Группа для списка карточек тарифа в кабинете (борт / тент / фургон …). */
/* tariffRuleUiGroup, tariffRuleDimSort, compareTariffRulesForUi … → core/store/store-tariff-rule-ui-group.js (фаза 7.4) */
/* financeFromTariffRule, tariffRuleHumanLabel, findTariffRuleForOrder … → core/store/store-finance-from-tariff-rule.js (фаза 7.4) */
const state={
  step:"idle", orderStep:"idle", messages:[], shift:null,
  shifts:saved.shifts||[], orders:Array.isArray(saved.orders)?saved.orders:[], seq:saved.seq||0,
  vehicles:saved.vehicles&&saved.vehicles.length?saved.vehicles:(typeof API_BASE==='string'&&API_BASE?[]:DEFAULT_VEHICLES.map(v=>({...v}))),
  drivers:saved.drivers&&saved.drivers.length?saved.drivers:(typeof API_BASE==='string'&&API_BASE?[]:DEFAULT_DRIVERS.map(d=>({...d}))),
  customers:Array.isArray(saved.customers)?saved.customers:[],
  companies:Array.isArray(saved.companies)?saved.companies:[],
  finance:Object.assign({}, DEFAULT_FINANCE, saved.finance||{}),
  admins:Array.isArray(saved.admins)?saved.admins:[],
  adminLogins:Array.isArray(saved.adminLogins)?saved.adminLogins:[],
  adminPresence:Array.isArray(saved.adminPresence)?saved.adminPresence:[],
  spaces:Array.isArray(saved.spaces)?saved.spaces:[],
  settings:Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:''}, saved.settings||{}),
  dataEpoch:Number(saved.dataEpoch)||0,
  deletedOrderIds:Array.isArray(saved.deletedOrderIds)?saved.deletedOrderIds.slice():[],
  driverInvites:Array.isArray(saved.driverInvites)?saved.driverInvites:[],
  customerPortalInvites:Array.isArray(saved.customerPortalInvites)?saved.customerPortalInvites:[],
  light:{}, draft:{}, error:"", adminFilter:"all", adminOwnerFilter:"all", detailId:null,
  adminExpandedGroups: (saved.adminExpandedGroups && typeof saved.adminExpandedGroups==='object')?saved.adminExpandedGroups:{},
  billing:(saved.billing && typeof saved.billing==='object')?saved.billing:{spaces:{}},
  epdBySpace:(saved.epdBySpace && typeof saved.epdBySpace==='object')?saved.epdBySpace:{},
  invoices:Array.isArray(saved.invoices)?saved.invoices:[],
  docTemplates:(saved.docTemplates && typeof saved.docTemplates==='object')?saved.docTemplates:{spaces:{}},
  customerPortalLeads:Array.isArray(saved.customerPortalLeads)?saved.customerPortalLeads:[],
  contracts:Array.isArray(saved.contracts)?saved.contracts:[],
  contractsCounter:(saved.contractsCounter&&typeof saved.contractsCounter==='object')?saved.contractsCounter:{year:new Date().getFullYear(), mainSeq:0, tripSeq:{}}
};
if(!(state.finance.markupPercent>=0)) state.finance.markupPercent=15;
if(state.finance.markupPercent>80) state.finance.markupPercent=80;
if(!(state.finance.cityKmThreshold>0)) state.finance.cityKmThreshold=100;
if(!(state.finance.minWorkHours>=0)) state.finance.minWorkHours=4;
if(!(state.finance.podachaHours>=0)) state.finance.podachaHours=1;
if(!(state.finance.podachaEmptyKmLimit>0)) state.finance.podachaEmptyKmLimit=20;
if(!(state.finance.defaultRatePerHourWork>=0)) state.finance.defaultRatePerHourWork=0;
if(!(state.finance.defaultRatePerKmCash>0)) state.finance.defaultRatePerKmCash=80;
state.finance=normalizeFinance(state.finance);
// Миграция только если в localStorage вообще не было массива orders
if(!Array.isArray(saved.orders) && state.shifts.length){
  state.orders=state.shifts.flatMap(s=>s.orders||[]);
}
const $ = id => document.getElementById(id);
const SPLASH_STARTED_MS=Date.now();
/* statePushPayloadIsServiceMetaOnly, snapshotStripEntityCollectionsForApi, patchServerStatePayload … → core/store/store-state-push-payload-is-service-meta-only.js (фаза 7.4) */
/** Заказчик не меняет PIN админов/водителей — не слать plain pin в PATCH (ignored_auth_fields). */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/** Сохранить PIN админа локально и сразу отправить на сервер (без debounce). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Сохранить карточку водителя сразу на сервер (PIN и поля). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Сохранить справочник компаний на сервер сразу (без debounce). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Назначение водителя/ТС — сразу на сервер (без debounce 2.2 с). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Изменения ЭТрН в заказе — entity API (не PATCH всего state). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** T1 грузоотправителя по ссылке /z/?etrn-t1=…&t=… (без входа заказчика). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** order.html: компания-получатель с сервера (без sync GET /state и PIN sync). */
/* ensurePublicTransportCatalogFromApi, orderHasDriverVehicleAssigned, pushRepairedAssignmentsIfNeeded … → core/store/store-ensure-public-transport-catalog-from-api.js (фаза 7.4) */
if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange', ()=>{
    if(document.hidden) stopAutoSync();
    else startAutoSync();
  });
  let syncStorageTimer=null;
  window.addEventListener('storage', (e)=>{
    if(e.key!==KEY || !e.newValue) return;
    clearTimeout(syncStorageTimer);
    syncStorageTimer=setTimeout(()=>{
      try{
        const parsed=JSON.parse(e.newValue);
        const remoteEpoch=Number(parsed.dataEpoch)||0;
        const localEpoch=Number(state.dataEpoch)||0;
        if(remoteEpoch<=localEpoch) return;
        unionDeletedOrderIds(parsed.deletedOrderIds||[]);
        const localShifts=(state.shifts||[]).map(s=>structuredClone(s));
        const localOrders=(state.orders||[]).map(o=>structuredClone(o));
        const localInvoices=(state.invoices||[]).map(i=>structuredClone(i));
        const liveShift=state.shift && !state.shift.endedAt ? structuredClone(state.shift) : null;
        applyPayload(parsed, {remoteSeq:true});
        if(typeof seedAdminEntityPushBaselineAfterRemoteMerge==='function') seedAdminEntityPushBaselineAfterRemoteMerge(parsed);
        if(typeof mergeLocalShifts==='function'){
          mergeLocalShifts(localShifts);
          if(liveShift) mergeLocalShifts([liveShift]);
        }
        if(typeof mergeLocalOrders==='function') mergeLocalOrders(localOrders);
        if(typeof mergeLocalInvoices==='function') mergeLocalInvoices(localInvoices);
        if(typeof healOrphanOrdersIntoShifts==='function') healOrphanOrdersIntoShifts();
        if(typeof migrateEtoFromMessages==='function') migrateEtoFromMessages();
    writeLocalStorageSnapshot();
        syncStatus='ok';
        if(typeof updateSyncHint==='function') updateSyncHint();
        if(typeof updateDriverNetHint==='function') updateDriverNetHint();
        if(currentAdmin) scheduleAdminRerender();
        if(typeof maybeNotifyAdminInboxUpdates==='function') maybeNotifyAdminInboxUpdates();
        if(DRIVER && typeof renderDriverBanner==='function') renderDriverBanner();
        if(typeof maybeNotifyDriverScheduleUpdates==='function') maybeNotifyDriverScheduleUpdates();
        if(typeof maybeNotifyCustomerOrderUpdates==='function') maybeNotifyCustomerOrderUpdates();
        if(typeof currentCustomer!=='undefined' && currentCustomer && typeof renderCustomerPortal==='function') renderCustomerPortal();
      }catch(err){ console.warn('storage-tab sync', err); }
    }, 120);
  });
}
(function wrapEntryRouteApply(){
  const raw=typeof window!=='undefined'?window.__armadaApplyEntryRoute:null;
  if(typeof raw!=='function') return;
  window.__armadaApplyEntryRoute=function(){
    try{
      if(typeof currentAdmin!=='undefined'&&currentAdmin&&typeof isAdminPinOk==='function'&&isAdminPinOk()) return true;
      if(document.querySelector('#admin.show')) return true;
    }catch(_){}
    return raw();
  };
})();
