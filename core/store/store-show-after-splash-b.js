/* Вторая половина core/store/store-show-after-splash.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-show-after-splash.js. */
function syncSequentialCounter(){
  purgeDeadOrdersEverywhere();
  let changed=false;
  if(repairDuplicateOrderSequentialNumbers()) changed=true;
  const floor=maxLiveOrderSequentialNumber();
  const seq=Number(state.seq)||0;
  const next=Math.max(seq, floor);
  if(next!==seq){ state.seq=next; changed=true; }
  const byId=new Map((state.orders||[]).map(o=>[o.id,o]));
  (state.shifts||[]).forEach(s=>{
    if(!Array.isArray(s.orders)) return;
    s.orders.forEach((o,idx)=>{
      const live=byId.get(o.id);
      if(live) s.orders[idx]=live;
    });
  });
  return changed;
}
function nextSequentialNumber(){
  syncSequentialCounter();
  state.seq=(Number(state.seq)||0)+1;
  return state.seq;
}
function normalizeCustomerPortalLead(raw){
  if(!raw||typeof raw!=='object') return null;
  const kindRaw=String(raw.kind||'portal').trim().toLowerCase();
  const kind=kindRaw==='transport'?'transport':kindRaw==='pilot'?'pilot':kindRaw==='self_signup'?'self_signup':'portal';
  const company=String(raw.company||raw.companyName||'').trim();
  const phone=typeof formatPhone==='function'?formatPhone(raw.phone||''):String(raw.phone||'').trim();
  const contactName=String(raw.contactName||raw.name||'').trim();
  if(kind==='transport'){
    if(!phone) return null;
    if(!company && !contactName) return null;
  }else if(kind==='pilot'){
    if(!phone) return null;
    if(!company && !contactName) return null;
  }else if(kind==='self_signup'){
    if(!phone || !company) return null;
  }else if(!company||!phone) return null;
  const inn=String(raw.inn||'').replace(/\D/g,'');
  const vehicleTypeId=normalizeArmadaSxVtype(raw.vehicleTypeId||raw.vtype||'');
  const pilotRole=String(raw.pilotRole||raw.role||'').trim().toLowerCase()||null;
  const city=String(raw.city||'').trim()||null;
  const fleetSize=String(raw.fleetSize||raw.vehicles||raw.fleet||'').trim()||null;
  const workNeeds=String(raw.workNeeds||raw.work_needs||'').trim()||null;
  const pilotProject=raw.pilotProject===true||raw.pilot_project===true||String(raw.pilotProject||'').toLowerCase()==='true';
  return {
    id:raw.id||uuid(),
    kind,
    company:company||contactName||'—',
    inn:inn||null,
    phone,
    contactName:contactName||null,
    workNeeds,
    pilotProject,
    comment:String(raw.comment||'').trim()||null,
    carrierHint:String(raw.carrierHint||raw.carrier||'').trim()||null,
    pilotRole,
    city,
    fleetSize,
    vehicleTypeId:vehicleTypeId||null,
    cargoWeightKg:numOrNull(raw.cargoWeightKg),
    cargoPlaces:numOrNull(raw.cargoPlaces),
    cargoVolumeM3:numOrNull(raw.cargoVolumeM3),
    reqLengthM:numOrNull(raw.reqLengthM||raw.cargoLengthM),
    reqWidthM:numOrNull(raw.reqWidthM||raw.cargoWidthM),
    reqHeightM:numOrNull(raw.reqHeightM||raw.cargoHeightM),
    loadAddress:String(raw.loadAddress||raw.address||'').trim()||null,
    unloadAddress:String(raw.unloadAddress||'').trim()||null,
    vehicleAt:String(raw.vehicleAt||'').trim()||null,
    source:String(raw.source||'').trim()||null,
    orderId:raw.orderId||null,
    customerId:raw.customerId||null,
    spaceId:raw.spaceId||null,
    logistCompanyId:raw.logistCompanyId||null,
    logistCompanyName:raw.logistCompanyName||null,
    status:raw.status==='blocked'?'blocked':raw.status==='done'?'done':'pending',
    adminId:raw.adminId||null,
    createdAt:raw.createdAt||new Date().toISOString(),
    doneAt:raw.doneAt||null,
    blockedAt:raw.blockedAt||null
  };
}
function migrateCustomerPortalLeads(){
  state.customerPortalLeads=(state.customerPortalLeads||[]).map(normalizeCustomerPortalLead).filter(Boolean);
  migrateTransportLeadsInboxOnly();
}
/** Заявка transport → заказ во «Входящие»; pilot/portal — вкладка «Заявки на подключение»; сбой без orderId — Активность. */
function migrateTransportLeadsInboxOnly(){
  let changed=false;
  (state.customerPortalLeads||[]).forEach(l=>{
    if(l.kind!=='transport'||l.status!=='pending'||!l.orderId) return;
    l.status='done';
    l.doneAt=l.doneAt||new Date().toISOString();
    changed=true;
  });
  if(changed) bumpDataEpoch('transport-lead-inbox');
  return changed;
}
