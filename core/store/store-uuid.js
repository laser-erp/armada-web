/* Хранилище (store.js): uuid, formatPhone, isValidRuMobilePhone … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function uuid(){
  try{
    const c=globalThis.crypto;
    if(c&&typeof c.randomUUID==='function'){
      return c.randomUUID.call(c);
    }
  }catch(_){}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
    const r=Math.random()*16|0;
    const v=c==='x'?r:(r&0x3|0x8);
    return v.toString(16);
  });
}
/** Канонический JSON (ключи объектов по алфавиту) — сигнатуры «уже отправлено» не зависят от порядка ключей.
 *  Нужен для сравнения локальной правки с ответом entity API: сервер отдаёт data с другим порядком ключей. */
function armadaStableJson(value){
  if(value===null||typeof value!=='object') return JSON.stringify(value);
  if(Array.isArray(value)) return '['+value.map(v=>armadaStableJson(v===undefined?null:v)).join(',')+']';
  const keys=Object.keys(value).filter(k=>value[k]!==undefined).sort();
  return '{'+keys.map(k=>JSON.stringify(k)+':'+armadaStableJson(value[k])).join(',')+'}';
}
/** Единый формат: +7XXXXXXXXXX — order.html грузит только store.js (без app.js). */
function formatPhone(raw){
  let d=String(raw??'').replace(/\D/g,'');
  if(!d) return '';
  if(d.length===11 && d[0]==='8') d='7'+d.slice(1);
  if(d.length===10) d='7'+d;
  if(d.length===11 && d[0]==='7') return '+'+d;
  if(d.length>11 && d[0]==='7') return '+'+d.slice(0,11);
  if(d.length>=10) return '+7'+d.slice(-10);
  return '';
}
/** Мобильный РФ: +79XXXXXXXXX (не ИНН и не городской в профиле админа). */
function isValidRuMobilePhone(raw){
  const f=formatPhone(raw);
  if(!f) return false;
  const d=f.replace(/\D/g,'');
  return d.length===11 && d[0]==='7' && d[1]==='9';
}
function numOrNull(raw){
  const n=+String(raw??'').replace(',','.');
  return (n>0 && !Number.isNaN(n))?n:null;
}
/** Минимальная нормализация ТС для initCloudSync на публичной форме. */
function normalizeFleetVehicle(v){
  if(!v) return null;
  const plate=String(v.plate||'').trim();
  if(!plate) return null;
  const out={
    id:v.id||uuid(),
    plate,
    consumptionPer100Km:(+v.consumptionPer100Km>0)?+v.consumptionPer100Km:20,
    makeModel:String(v.makeModel||'').trim(),
    payloadTons:numOrNull(v.payloadTons),
    stsMaxMassKg:numOrNull(v.stsMaxMassKg),
    stsCurbMassKg:numOrNull(v.stsCurbMassKg),
    axles:(Number.isInteger(+v.axles)&&+v.axles>=1&&+v.axles<=9)?+v.axles:null,
    loadMethods:(Array.isArray(v.loadMethods)?v.loadMethods:[]).map(x=>String(x||'').trim()).filter((x,i,a)=>x&&a.indexOf(x)===i&&(typeof CUST_LOAD_METHODS==='undefined'||CUST_LOAD_METHODS.some(m=>m.id===x))),
    bodyLengthM:numOrNull(v.bodyLengthM),
    bodyWidthM:numOrNull(v.bodyWidthM),
    bodyHeightM:numOrNull(v.bodyHeightM),
    loadingFloorHeightM:numOrNull(v.loadingFloorHeightM),
    bodyTypeId:(function(){
      const raw=v.bodyTypeId?String(v.bodyTypeId).trim():'';
      if(!raw) return null;
      if(raw==='furgon') return 'van';
      return raw;
    })(),
    hasTrailer:!!v.hasTrailer,
    trailerPlate:v.hasTrailer?String(v.trailerPlate||'').trim():'',
    spaceId:v.spaceId||null,
    companyId:v.companyId||null,
    companyName:v.companyName||null,
    currentOdometer:numOrNull(v.currentOdometer),
    stsSeries:String(v.stsSeries||'').trim(),
    stsNumber:String(v.stsNumber||'').trim(),
    vin:String(v.vin||'').trim()||null,
    stsPhoto:v.stsPhoto||null,
    osagoValidUntil:String(v.osagoValidUntil||'').trim(),
    diagnosticCardValidUntil:String(v.diagnosticCardValidUntil||'').trim(),
    maintenanceValidUntil:String(v.maintenanceValidUntil||'').trim(),
    assignedDriverIds:(Array.isArray(v.assignedDriverIds)?v.assignedDriverIds:[]).map(String).filter(Boolean),
    crewName:String(v.crewName||'').trim(),
    serviceIntervals:Array.isArray(v.serviceIntervals)?v.serviceIntervals:[],
    maintenanceLogs:Array.isArray(v.maintenanceLogs)?v.maintenanceLogs:[]
  };
  // масса по СТС (F.1 − G) задаёт грузоподъёмность автоматически; ручной тоннаж — только без этих полей
  if(typeof vehicleStsMassCalc==='function'){
    const stsCalc=vehicleStsMassCalc(out.stsMaxMassKg, out.stsCurbMassKg);
    if(stsCalc.state==='ok') out.payloadTons=stsCalc.tons;
  }
  if(v.modelId) out.modelId=String(v.modelId).trim();
  if(v.catalogType) out.catalogType=String(v.catalogType).trim();
  if(v.catalogCorrectedByOwner) out.catalogCorrectedByOwner=true;
  if(v.catalogBenchmark&&typeof v.catalogBenchmark==='object') out.catalogBenchmark=v.catalogBenchmark;
  if(v.axles!=null&&+v.axles>0) out.axles=+v.axles;
  if(v.enginePower!=null&&+v.enginePower>0) out.enginePower=+v.enginePower;
  if(v.crane&&typeof v.crane==='object') out.crane=v.crane;
  if(v.rates===null) out.rates=null;
  else if(v.rates&&typeof v.rates==='object') out.rates=v.rates;
  if(v.schedule&&typeof v.schedule==='object') out.schedule=v.schedule;
  if(v.location&&typeof v.location==='object') out.location=v.location;
  if(v.rating&&typeof v.rating==='object') out.rating=v.rating;
  if(v._entityRev!=null&&!Number.isNaN(Number(v._entityRev))) out._entityRev=Number(v._entityRev);
  const fr=typeof globalThis!=='undefined'?globalThis.armadaFleetRates:null;
  if(fr&&fr.normalizeVehicleFleetMeta){
    if(out.rates===null) fr.normalizeVehicleFleetMeta(Object.assign({}, out, {rates:null}));
    else fr.normalizeVehicleFleetMeta(out);
  }
  return out;
}
function migrateStagingSpaceOwnCompany(){
  let changed=false;
  const sp=(state.spaces||[]).find(s=>s&&s.id==='staging-space');
  const canonicalId='staging-company';
  if(sp){
    if(sp.ownCompanyId!==canonicalId){
      sp.ownCompanyId=canonicalId;
      changed=true;
    }
    const before=(state.companies||[]).length;
    state.companies=(state.companies||[]).filter(c=>{
      if(!c||c.spaceId!==sp.id||c.id===canonicalId) return true;
      if(typeof isSpaceShadowCompany==='function'&&isSpaceShadowCompany(c)){
        changed=true;
        return false;
      }
      return true;
    });
    if((state.companies||[]).length!==before) changed=true;
    const co=findCompanyById(canonicalId);
    if(co){
      const roles=(co.roles||[]).slice();
      if(!roles.includes('own')){ roles.push('own'); changed=true; }
      if(!roles.includes('carrier')){ roles.push('carrier'); changed=true; }
      if(roles.join()!==(co.roles||[]).join()) co.roles=roles;
      if(co.spaceId!==sp.id){ co.spaceId=sp.id; changed=true; }
    }
  }
  return changed;
}
function migrateRolesTariffsFinal(){
  let changed=false;
  if(typeof migrateStagingSpaceOwnCompany==='function'&&migrateStagingSpaceOwnCompany()) changed=true;
  const fr=typeof globalThis!=='undefined'?globalThis.armadaFleetRates:null;
  (state.companies||[]).forEach(c=>{
    const roles=c.roles||[];
    if((roles.includes('own')||roles.includes('carrier'))&&fr&&fr.buildCompanyRatesByTypeFromVehicles){
      if(fr.buildCompanyRatesByTypeFromVehicles(c, state.vehicles||[])) changed=true;
    }
    if(fr&&fr.normalizeCompanyRatesByType&&fr.normalizeCompanyRatesByType(c)) changed=true;
  });
  (state.vehicles||[]).forEach(v=>{
    if(!v) return;
    const vid=String(v.id||'');
    const staging=vid.startsWith('staging-vehicle-')||(v.companyId==='staging-company'&&v.spaceId==='staging-space');
    if(staging&&v.rates!=null){ v.rates=null; changed=true; }
  });
  (state.orders||[]).forEach(o=>{
    if(typeof syncOrderPricingFields==='function'&&syncOrderPricingFields(o)) changed=true;
  });
  return changed;
}
function normalizeAllPhones(){
  let changed=false;
  const fix=v=>{
    const f=formatPhone(v);
    if(!v && !f) return v||'';
    if(f && f!==v){ changed=true; return f; }
    return v||'';
  };
  (state.drivers||[]).forEach(d=>{
    const next=fix(d.phone);
    if(next!==(d.phone||'')) d.phone=next;
  });
  (state.companies||[]).forEach(c=>{
    (c.phones||[]).forEach(p=>{ if(p && p.number!=null){ const n=fix(p.number); if(n!==p.number) p.number=n; } });
    (c.contacts||[]).forEach(ct=>{
      (ct.phones||[]).forEach(p=>{ if(p && p.number!=null){ const n=fix(p.number); if(n!==p.number) p.number=n; } });
      if(ct.phone){ const n=fix(ct.phone); if(n!==ct.phone){ ct.phone=n; changed=true; } }
    });
    (c.drivers||[]).forEach(d=>{
      const n=fix(d.phone); if(n!==(d.phone||'')) d.phone=n;
    });
  });
  (state.orders||[]).forEach(o=>{
    if(o.contactPhone!=null){ const n=fix(o.contactPhone); if(n!==o.contactPhone){ o.contactPhone=n; changed=true; } }
    if(o.loadingContactPhone!=null){ const n=fix(o.loadingContactPhone); if(n!==o.loadingContactPhone){ o.loadingContactPhone=n; changed=true; } }
    if(o.unloadingContactPhone!=null){ const n=fix(o.unloadingContactPhone); if(n!==o.unloadingContactPhone){ o.unloadingContactPhone=n; changed=true; } }
    if(o.driverPhone!=null){ const n=fix(o.driverPhone); if(n!==o.driverPhone){ o.driverPhone=n; changed=true; } }
    if(o.transportApp && o.transportApp.driverPhone!=null){
      const n=fix(o.transportApp.driverPhone);
      if(n!==o.transportApp.driverPhone){ o.transportApp.driverPhone=n; changed=true; }
    }
  });
  return changed;
}
