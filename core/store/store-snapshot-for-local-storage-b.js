/* Вторая половина core/store/store-snapshot-for-local-storage.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-snapshot-for-local-storage.js. */
function snapshot(){
  const orders=stripTombstonedOrders(state.orders);
  const shifts=(state.shifts||[]).map(s=>{
    const copy={...s};
    if(Array.isArray(copy.orders)) copy.orders=stripTombstonedOrders(copy.orders);
    return copy;
  });
  return {
    shifts,
    orders,
    seq:state.seq,
    vehicles:state.vehicles,
    drivers:state.drivers,
    customers:state.customers,
    companies:state.companies,
    finance:state.finance,
    admins:state.admins,
    adminLogins:state.adminLogins,
    adminPresence:state.adminPresence,
    spaces:state.spaces,
    settings:state.settings,
    deletedOrderIds:Array.from(deletedOrderIdSet()),
    deletedDriverKeys:Array.isArray(state.deletedDriverKeys)?state.deletedDriverKeys:[],
    driverInvites:Array.isArray(state.driverInvites)?state.driverInvites:[],
    customerPortalInvites:Array.isArray(state.customerPortalInvites)?state.customerPortalInvites:[],
    dataEpoch:Number(state.dataEpoch)||0,
    billing:typeof billingSnapshotSlice==='function'?billingSnapshotSlice():state.billing,
    epdBySpace:typeof epdBySpaceSnapshotSlice==='function'?epdBySpaceSnapshotSlice():(state.epdBySpace||{}),
    invoices:Array.isArray(state.invoices)?state.invoices:[],
    docTemplates:typeof docTemplatesSnapshotSlice==='function'?docTemplatesSnapshotSlice():state.docTemplates,
    customerPortalLeads:Array.isArray(state.customerPortalLeads)?state.customerPortalLeads:[],
    contracts:Array.isArray(state.contracts)?state.contracts.map(c=>Object.assign({},c)):[],
    contractsCounter:state.contractsCounter&&typeof state.contractsCounter==='object'?Object.assign({tripSeq:{}}, state.contractsCounter):{year:new Date().getFullYear(), mainSeq:0, tripSeq:{}},
    opsLog:Array.isArray(state.opsLog)?state.opsLog:[],
    marketingMax:typeof marketingMaxSnapshotSlice==='function'?marketingMaxSnapshotSlice():state.marketingMax,
    marketingSocial:typeof marketingSocialSnapshotSlice==='function'?marketingSocialSnapshotSlice():state.marketingSocial,
    savedAt:new Date().toISOString(),
    appBuild:APP_BUILD
  };
}
function marketingMaxSnapshotSlice(){
  if(typeof migrateMarketingMax==='function') migrateMarketingMax();
  const mm=state.marketingMax||{ bot:{ token:'', chatId:'', enabled:false }, queue:[] };
  return {
    bot:{
      token:String(mm.bot&&mm.bot.token||''),
      chatId:String(mm.bot&&mm.bot.chatId||''),
      enabled:!!(mm.bot&&mm.bot.enabled)
    },
    queue:Array.isArray(mm.queue)?mm.queue.slice():[]
  };
}
function marketingSocialSnapshotSlice(){
  if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
  const ms=state.marketingSocial||{ telegramChannelUrl:'', vkGroupUrl:'' };
  return {
    telegramChannelUrl:String(ms.telegramChannelUrl||''),
    vkGroupUrl:String(ms.vkGroupUrl||'')
  };
}
function scorePayload(p){
  if(!p||typeof p!=='object') return 0;
  return (p.orders&&p.orders.length||0)*10 + (p.shifts&&p.shifts.length||0)*3
    + (p.companies&&p.companies.length||0) + (p.customers&&p.customers.length||0) + (p.seq||0);
}
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/** Водитель без владельца → админ с тем же ФИО (после migrateAdmins). */
function migrateDriverOwners(){
  let changed=false;
  (state.drivers||[]).forEach(d=>{
    if(d.ownerAdminId) return;
    const adm=(state.admins||[]).find(a=>samePersonName(a.name, d.name));
    if(adm){ d.ownerAdminId=adm.id; d.ownerAdminName=adm.name; changed=true; }
  });
  return changed;
}
function defaultFirmNameForAdmin(adminName){
  const n=(adminName||'').trim().toLowerCase();
  if(n.includes('нечаев')) return 'ИП Нечаев А.С.';
  if(n.includes('наволоцк')) return 'ООО «Армада»';
  return adminName||'Фирма';
}
function slugifyPortalSlug(name, id){
  let s=String(name||'').trim().toLowerCase()
    .replace(/^(ооо|ип|ооо\s+|ип\s+)\s*/i,'')
    .replace(/[«»"'„]/g,'')
    .replace(/[^a-z0-9]+/g,'-')
    .replace(/^-+|-+$/g,'')
    .slice(0,24);
  if(s.length>=3 && /^[a-z0-9][a-z0-9-]*$/.test(s)) return s;
  const tail=String(id||'').replace(/-/g,'').slice(0,8);
  return 'p'+(tail||'x');
}
function findSpaceByPortalSlug(slug){
  const s=String(slug||'').trim().toLowerCase();
  if(!s) return null;
  return (state.spaces||[]).find(sp=>String(sp.portalSlug||'').toLowerCase()===s)||null;
}
function normalizeRouteTemplate(t){
  if(!t||typeof t!=='object') return null;
  const load=String(t.loadingAddress||'').trim();
  const unload=String(t.unloadingAddress||'').trim();
  const name=String(t.name||'').trim();
  if(!name||!load||!unload) return null;
  return {
    id:t.id||uuid(),
    name,
    loadingAddress:load,
    unloadingAddress:unload,
    loadingContactName:String(t.loadingContactName||'').trim(),
    loadingContactPhone:String(t.loadingContactPhone||'').trim(),
    unloadingContactName:String(t.unloadingContactName||'').trim(),
    unloadingContactPhone:String(t.unloadingContactPhone||'').trim(),
    createdAt:t.createdAt||new Date().toISOString()
  };
}
