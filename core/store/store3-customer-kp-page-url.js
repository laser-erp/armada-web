/* Функции из store.js (customerKpPageUrl, armadaVtypeDeckHeightM, armadaCargoRoadHeightViolation, armadaHeightRoadWarningText …) — перенесено без изменений, фаза 7.4. Грузится ДО store.js. */
function customerKpPageUrl(){
  const origin=(typeof location!=='undefined'&&location.origin)?location.origin:'';
  const q=new URLSearchParams();
  try{
    const sc=typeof getPortalScope==='function'?getPortalScope():null;
    if(sc&&sc.portalSlug) q.set('z', sc.portalSlug);
    const label=typeof portalScopeCarrierLabel==='function'?portalScopeCarrierLabel():'';
    if(label) q.set('carrier', label);
  }catch(_){}
  const qs=q.toString();
  return `${origin}/kp-zakaz.html${qs?'?'+qs:''}`;
}
function armadaVtypeDeckHeightM(vtypeId){
  const id=String(vtypeId||'').trim();
  if(id&&ARMADA_SX_VTYPE_DECK_HEIGHT_M[id]>0) return ARMADA_SX_VTYPE_DECK_HEIGHT_M[id];
  return 1;
}
function armadaCargoRoadHeightViolation(vtypeId, cargoHeightM){
  const cargo=+cargoHeightM;
  if(!(cargo>0)) return null;
  const deck=armadaVtypeDeckHeightM(vtypeId);
  const sum=Math.round((deck+cargo)*100)/100;
  if(sum<=ARMADA_ROAD_HEIGHT_LIMIT_M) return null;
  return {deck, cargo, sum, limit:ARMADA_ROAD_MAX_HEIGHT_M};
}
function armadaHeightRoadWarningText(v){
  if(!v) return '';
  const d=String(v.deck).replace('.',',');
  const c=String(v.cargo).replace('.',',');
  const s=String(v.sum).replace('.',',');
  return `Пол кузова ${d} м + высота груза ${c} м = ${s} м. По приложению № 1 к Правилам перевозок грузов (постановление Правительства РФ № 2200 от 21.12.2020) допустимая высота транспортного средства с грузом — не более 4 м от поверхности дороги.\n\nВам требуется негабаритная перевозка (разрешение и маршрут). Выберите другой тип ТС, если изменение высоты груза не допустимо.`;
}
function applyVehicleTypeDefaultReqs(o, onlyEmpty){
  if(!o||typeof o!=='object') return o;
  const vtid=(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0])||'';
  const def=ARMADA_SX_VTYPE_DEFAULT_REQS[vtid]||null;
  if(!def) return o;
  const fill=(k,v)=>{
    if(!(v>0)) return;
    if(onlyEmpty && (o[k]>0)) return;
    o[k]=v;
  };
  fill('reqPayloadTons', def.reqPayloadTons);
  fill('reqLengthM', def.reqLengthM);
  fill('reqWidthM', def.reqWidthM);
  fill('reqHeightM', def.reqHeightM);
  if(!o.reqBodyType&&typeof mapVtypeToBodyType==='function') o.reqBodyType=mapVtypeToBodyType(vtid);
  if(!(o.cargoVolumeM3>0)&&o.reqLengthM>0&&o.reqWidthM>0&&o.reqHeightM>0){
    o.cargoVolumeM3=Math.round(o.reqLengthM*o.reqWidthM*o.reqHeightM*10)/10;
  }
  return o;
}
function migrateArmadaSxOrderReqs(){
  let changed=false;
  (state.orders||[]).forEach(o=>{
    if(!o||o.source!=='armada_sx') return;
    const before=JSON.stringify([o.reqPayloadTons,o.reqLengthM,o.reqWidthM,o.reqHeightM,o.cargoVolumeM3]);
    applyVehicleTypeDefaultReqs(o, true);
    const after=JSON.stringify([o.reqPayloadTons,o.reqLengthM,o.reqWidthM,o.reqHeightM,o.cargoVolumeM3]);
    if(before!==after) changed=true;
  });
  if(changed) bumpDataEpoch('armada-sx-req-defaults');
  return changed;
}
function armadaPublicOrderUrl(opts){
  const o=opts&&typeof opts==='object'?opts:{};
  const origin=(typeof location!=='undefined'&&location.origin)?location.origin:ARMADA_LIVE_ORIGIN;
  const q=new URLSearchParams();
  const vtype=String(o.vtype||o.type||'').trim().toLowerCase();
  if(vtype) q.set('vtype', vtype);
  q.set('source', String(o.source||'armada.sx').trim()||'armada.sx');
  const qs=q.toString();
  return `${origin}/order.html${qs?'?'+qs:''}`;
}
function armadaCustomerPortalOrderUrl(opts){
  const o=opts&&typeof opts==='object'?opts:{};
  const origin=(typeof location!=='undefined'&&location.origin)?location.origin:ARMADA_LIVE_ORIGIN;
  const q=new URLSearchParams();
  const vtype=String(o.vtype||o.type||'').trim().toLowerCase();
  if(vtype) q.set('vtype', vtype);
  const source=String(o.source||'armada.sx').trim();
  if(source) q.set('source', source);
  let base=`${origin}/z/`;
  try{
    const sc=typeof getPortalScope==='function'?getPortalScope():null;
    if(sc&&sc.portalSlug) base=`${origin}/z/${encodeURIComponent(sc.portalSlug)}/`;
  }catch(_){}
  const qs=q.toString();
  return qs?`${base}?${qs}`:base;
}
function normalizeArmadaSxVtype(raw){
  const id=String(raw||'').trim().toLowerCase();
  if(!id) return '';
  if(id==='other') return 'other';
  if(typeof custVehicleTypeMeta==='function' && custVehicleTypeMeta(id)) return id;
  const hit=ARMADA_SX_ORDER_VTYPES.find(x=>x.id===id);
  return hit?hit.id:'';
}
function backFromEntryLogin(opts){
  const fromAdmin=opts&&opts.fromAdmin;
  if(fromAdmin && (typeof currentAdmin!=='undefined'&&currentAdmin || typeof restoreAdminSession==='function'&&restoreAdminSession())){
    if(typeof show==='function') show('admin');
    if(typeof renderAdmin==='function') renderAdmin();
    return;
  }
  if(typeof isDedicatedEntryUrl==='function' && isDedicatedEntryUrl()){
    const href=typeof globalThis.armadaPublicLandingHref==='function'
      ?globalThis.armadaPublicLandingHref(typeof location!=='undefined'?location.search:'')
      :'/landing.html';
    try{ location.assign(href); return; }catch(_){}
  }
  setEntryMode(null);
  armadaGoPublicLanding();
}
/** Прод-хосты: VPS и основной домен приложения. */
function isArmadaProdHost(hostname){
  const h=(hostname||'').toLowerCase();
  return h==='app.armada.sx'||h==='staging.app.armada.sx'||h==='aptown1.fvds.ru'||h==='176.12.67.35';
}
function custExtraVehicleTypes(){return ATI_BODY_TYPES.filter(x=>!CUST_FORM_VTYPE_IDS.has(x.id));}
function custVehicleTypeMeta(id){return ATI_BODY_TYPES.find(x=>x.id===id)||null;}
function custVtypeMatchesQuery(type,q){
  const nq=String(q||'').trim().toLowerCase();
  if(!nq) return true;
  const hay=((type.ati||'')+' '+(type.label||'')+' '+(type.keywords||[]).join(' ')).toLowerCase();
  if(hay.includes(nq)) return true;
  return hay.split(/[\s,./()+'\-]+/).filter(Boolean).some(w=>w.startsWith(nq));
}
function filterCustVehicleTypesByQuery(q){
  const nq=String(q||'').trim().toLowerCase();
  if(!nq) return [];
  return ATI_BODY_TYPES.filter(t=>custVtypeMatchesQuery(t,nq));
}
function bodyTypeInputLabel(id){
  const hit=ATI_BODY_TYPES.find(x=>x.id===id)||BODY_TYPES.find(x=>x.id===id);
  return hit?(hit.label||hit.ati):'';
}
function custVehicleTypeDisplayLabel(idOrType){
  const t=typeof idOrType==='object'&&idOrType? idOrType : custVehicleTypeMeta(idOrType);
  if(t) return t.label||t.ati||t.id||'';
  return typeof bodyTypeInputLabel==='function'?bodyTypeInputLabel(idOrType):String(idOrType||'');
}
/** Есть ли для типа кузова своя запись в таблице способов (иначе custLoadMethodsForBodyType даёт общий набор — «уточнить у перевозчика»). */
function custLoadMethodsHasRecord(vtype){
  const id=String(vtype||'').trim();
  if(!id) return false;
  return !!(CUST_SPECIALIZED_LOAD_IDS[id]||id==='tent'||id==='dump'||CUST_REAR_ONLY_VEHICLE_TYPES.has(id)||id==='isotherm'
    ||['board','open','platform','shalanda'].includes(id));
}
function custLoadMethodsForBodyType(vtype){
  const id=String(vtype||'').trim();
  if(!id) return CUST_LOAD_METHODS.map(x=>x.id);
  if(CUST_SPECIALIZED_LOAD_IDS[id]) return CUST_SPECIALIZED_LOAD_IDS[id].slice();
  if(id==='tent') return CUST_TENT_LOAD_IDS.slice();
  if(id==='dump') return CUST_DUMP_LOAD_IDS.slice();
  if(CUST_REAR_ONLY_VEHICLE_TYPES.has(id)) return id==='van'?['rear','tail_lift']:['rear'];
  if(id==='isotherm') return ['rear','tail_lift'];
  if(['board','open','platform','shalanda'].includes(id)) return CUST_OPEN_LOAD_IDS.slice();
  return ['top','side','rear','tail_lift','ramps'];
}
function custUnloadMethodsForBodyType(vtype){
  return custLoadMethodsForBodyType(vtype);
}
function custLoadMethodsForVehicleTypes(types){
  const ids=(types||[]).filter(Boolean);
  if(!ids.length) return [];
  const set=new Set();
  ids.forEach(v=>custLoadMethodsForBodyType(v).forEach(x=>set.add(x)));
  return CUST_LOAD_METHODS.filter(m=>set.has(m.id)).map(m=>m.id);
}
function custUnloadMethodsForVehicleTypes(types){
  return custLoadMethodsForVehicleTypes(types);
}
function yandexMapsApiKey(){
  return String((state.settings&&state.settings.yandexMapsApiKey)||'').trim();
}
function custPackagingLabel(id){
  return (CUST_PACKAGING_TYPES.find(x=>x.id===id)||{}).label||'';
}
function custVehicleTypeLabel(id){
  const hit=CUST_CLOSED_VEHICLE_TYPES.find(x=>x.id===id);
  if(hit) return hit.label;
  const refr=CUST_REFR_VEHICLE_TYPES.find(x=>x.id===id);
  if(refr) return refr.label;
  const open=CUST_OPEN_VEHICLE_TYPES.find(x=>x.id===id);
  if(open) return open.label;
  if(id===CUST_ISOTHERM_VEHICLE_TYPE.id) return CUST_ISOTHERM_VEHICLE_TYPE.label;
  return bodyTypeInputLabel(id)||id;
}
function custLoadMethodLabel(id){
  return (CUST_LOAD_METHODS.find(x=>x.id===id)||{}).label||id;
}
function custUnloadMethodLabel(id){
  return custLoadMethodLabel(id);
}
function bodyTypeLabel(id){
  return (BODY_TYPES.find(x=>x.id===id)||{}).label||'';
}
