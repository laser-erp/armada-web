/* Общий код приложения (app.js): armadaLocalizeChatVisibleText, add, plates … — перенесено из app.js без изменений, фаза 7.4. */
function armadaLocalizeChatVisibleText(text){
  let s=String(text??'');
  if(!s) return s;
  if(typeof normalizeLegacyOrderDayInText==='function') s=normalizeLegacyOrderDayInText(s);
  const trimmed=s.trim();
  if(/^(failed to fetch|networkerror|unauthorized|forbidden|not found|internal server error|bad request)$/i.test(trimmed))
    return armadaUserFacingError(trimmed);
  if(/^[a-z][a-z0-9_.-]{0,40}$/i.test(trimmed) && !/[а-яё]/i.test(trimmed))
    return armadaChatCodeLabel(trimmed);
  s=armadaLocalizeIsoDatesInText(s);
  s=armadaLocalizeEnAmPmDatesInText(s);
  s=armadaReplaceChatCodesInText(s);
  s=armadaLocalizeChatUiWords(s);
  ARMADA_CHAT_SERVER_PHRASES.forEach(([rx, ru])=>{ s=s.replace(rx, ru); });
  return s;
}
/* armadaLocalizeChatHtml → cabinets/customer/blocks/portal/customer-portal-helpers.js (фаза 7.3) */
function add(a,t){
  const raw=String(t??'');
  const text=typeof armadaLocalizeChatVisibleText==='function'?armadaLocalizeChatVisibleText(raw):raw;
  state.messages.push({author:a,text,at:new Date().toISOString()});
  renderChat();
}
function plates(){
  // Авто фирмы активного водителя
  const coId=DRIVER_COMPANY_ID || resolveDriverOrderBinding(DRIVER,'').ownCompanyId;
  const out=[];
  if(coId){
    for(const v of fleetVehiclesForCompany(coId)) if(v&&v.plate&&!out.includes(v.plate)) out.push(v.plate);
  }
  // 14.12 БАГИ №222: назначенная водителю машина (из его карточки или активного заказа) должна быть в списке,
  // даже если она не попала в общий парк фирмы (рассинхрон подбора и парка).
  try{
    const rec=typeof findDriverRecord==='function'?(findDriverRecord(DRIVER, coId||null)||findDriverRecord(DRIVER, null)):null;
    const own=rec&&typeof vehicleForDriver==='function'?vehicleForDriver(rec):null;
    if(own&&own.plate&&!out.includes(own.plate)) out.unshift(own.plate);
    for(const o of (state.orders||[])){
      if(o&&o.vehiclePlate&&(typeof looksClosedOrder!=='function'||!looksClosedOrder(o))&&String(o.driverName||'').trim()===String(DRIVER||'').trim()&&!out.includes(o.vehiclePlate)) out.unshift(o.vehiclePlate);
    }
    for(const o of (state.shifts||[])){
      if(o&&!o.endedAt&&o.vehiclePlate&&String(o.driverName||'').trim()===String(DRIVER||'').trim()&&!out.includes(o.vehiclePlate)) out.unshift(o.vehiclePlate);
    }
  }catch(_){}
  if(out.length) return out;
  const mine=myCatalogVehicles();
  if(mine.length) return mine.map(v=>v.plate);
  return (state.vehicles||[]).map(v=>v.plate);
}
function vehicle(plate, companyId){
  const list=state.vehicles||[];
  // 16.12: «М 277 НО 198» и «М277НО 198» — один номер (пробелы/регистр/латинские двойники);
  // раньше точное сравнение не находило карточку ТС и бралась норма 20 вместо нормы авто.
  const norm=(p)=>{
    const lat={A:'А',B:'В',E:'Е',K:'К',M:'М',H:'Н',O:'О',P:'Р',C:'С',T:'Т',Y:'У',X:'Х'};
    return String(p||'').toUpperCase().replace(/[\s\-_.]/g,'').replace(/[ABEKMHOPCTYX]/g,ch=>lat[ch]||ch);
  };
  const key=norm(plate);
  const same=(v)=>v&&norm(v.plate)===key;
  if(companyId){
    const hit=list.find(v=>same(v) && v.companyId===companyId);
    if(hit) return hit;
  }
  return list.find(same)||{plate,consumptionPer100Km:20};
}
function normalizeWorkItem(w){
  if(w==null) return null;
  if(typeof w==='string'){
    const text=w.trim();
    return text?{text, how:''}:null;
  }
  const text=String(w.text||w.name||'').trim();
  if(!text) return null;
  return {text, how:String(w.how||w.detail||w.desc||'').trim()};
}
function workText(w){ return (normalizeWorkItem(w)||{}).text||''; }
function workHow(w){ return (normalizeWorkItem(w)||{}).how||''; }
function worksEqual(a,b){
  const aa=Array.isArray(a)?a:[], bb=Array.isArray(b)?b:[];
  if(aa.length!==bb.length) return false;
  return aa.every((w,i)=>workText(w)===workText(bb[i]) && workHow(w)===workHow(bb[i]));
}
/* workItemHtml → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
/* checklistItemHtml → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
function normalizeServiceInterval(iv){
  if(!iv) return null;
  const name=String(iv.name||'').trim();
  if(!name) return null;
  const everyKm=numOrNull(iv.everyKm);
  const everyMonths=numOrNull(iv.everyMonths);
  const works=Array.isArray(iv.works)
    ? iv.works.map(normalizeWorkItem).filter(Boolean)
    : [];
  return {
    id:iv.id||uuid(),
    name,
    everyKm:everyKm>0?everyKm:null,
    everyMonths:everyMonths>0?everyMonths:null,
    lastDate:iv.lastDate||null,
    lastOdometer:numOrNull(iv.lastOdometer),
    note:String(iv.note||'').trim(),
    works
  };
}
function normalizeMaterialLine(m){
  if(!m) return null;
  const name=String(m.name||'').trim();
  if(!name) return null;
  const qty=+(m.qty>0?m.qty:1);
  const unitCost=+(m.unitCost>0?m.unitCost:0);
  const sum=round2(m.sum!=null&&+m.sum>=0?+m.sum:qty*unitCost);
  return {name, qty, unitCost, sum};
}
function normalizeChecklistItem(it){
  if(it==null) return null;
  if(typeof it==='string'){
    const text=it.trim();
    return text?{id:uuid(), text, how:'', done:false}:null;
  }
  const text=String(it.text||it.name||'').trim();
  if(!text) return null;
  return {id:it.id||uuid(), text, how:String(it.how||it.detail||it.desc||'').trim(), done:!!it.done};
}
/* checklistFromWorks → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
/** Подтянуть описание «как делать» в уже созданные чек-листы из интервала. */
function enrichChecklistHowFromIntervals(v){
  if(!v) return false;
  let changed=false;
  const byIv=new Map((v.serviceIntervals||[]).map(iv=>{
    const map=new Map();
    (iv.works||[]).forEach(w=>{ const t=workText(w), h=workHow(w); if(t&&h) map.set(t,h); });
    return [iv.id, map];
  }));
  (v.maintenanceLogs||[]).forEach(log=>{
    if(!log||!log.checklist||!log.checklist.length) return;
    const map=log.intervalId?byIv.get(log.intervalId):null;
    const allMaps=[...(byIv.values())];
    log.checklist.forEach(it=>{
      if(!it||!it.text||it.how) return;
      let how=map?map.get(it.text):'';
      if(!how){
        for(const m of allMaps){ if(m.has(it.text)){ how=m.get(it.text); break; } }
      }
      if(how){ it.how=how; changed=true; }
    });
  });
  return changed;
}
function checklistProgress(list){
  const items=Array.isArray(list)?list:[];
  const total=items.length;
  const done=items.filter(x=>x&&x.done).length;
  return {total, done, all:total>0 && done===total, pct:total?Math.round(done*100/total):0};
}
function normalizeMaintenanceLog(log){
  if(!log) return null;
  const title=String(log.title||'').trim();
  if(!title) return null;
  const materials=(Array.isArray(log.materials)?log.materials:[]).map(normalizeMaterialLine).filter(Boolean);
  const materialsCost=round2(materials.reduce((s,m)=>s+(m.sum||0),0) || (+log.materialsCost||0));
  const workCost=round2(+log.workCost||0);
  const checklist=(Array.isArray(log.checklist)?log.checklist:[])
    .map(normalizeChecklistItem).filter(Boolean);
  const prog=checklistProgress(checklist);
  return {
    id:log.id||uuid(),
    date:log.date||new Date().toISOString().slice(0,10),
    odometer:numOrNull(log.odometer),
    kind:['service','repair','parts'].includes(log.kind)?log.kind:'repair',
    title,
    materials,
    materialsCost,
    workCost,
    total:round2(materialsCost+workCost),
    intervalId:log.intervalId||null,
    note:String(log.note||'').trim(),
    checklist,
    checklistDone:prog.all,
    createdAt:log.createdAt||new Date().toISOString()
  };
}
