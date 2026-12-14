/* Хранилище (store.js): lookupPartyByInnApiFns, lookupPartyByInn, networkSlow … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function lookupPartyByInnApiFns(inn, key){
  const clean=String(inn||'').replace(/\D/g,'');
  const url=`https://api-fns.ru/api/egr?req=${encodeURIComponent(clean)}&key=${encodeURIComponent(key)}`;
  const res=await fetch(url);
  const text=await res.text();
  if(!res.ok) throw new Error('API-ФНС: '+text.slice(0,160));
  let data;
  try{ data=JSON.parse(text); }catch(_){ throw new Error('API-ФНС: неверный ответ'); }
  if(data.error) throw new Error(String(data.error));
  const item=(data.items&&data.items[0])||null;
  if(!item) throw new Error('По ИНН ничего не найдено (API-ФНС)');
  if(item.ЮЛ){
    const ul=item.ЮЛ;
    return {
      name:ul.НаимСокрЮЛ||ul.НаимПолнЮЛ||'',
      inn:ul.ИНН||clean,
      ogrn:ul.ОГРН||'',
      kpp:ul.КПП||'',
      address:pickApiFnsAddress(ul.Адрес),
      director:(ul.Руководитель&&ul.Руководитель.ФИОПолн)||''
    };
  }
  if(item.ИП){
    const ip=item.ИП;
    const fio=ip.ФИОПолн||ip.ФИОПолнЗАГС||'';
    return {
      name:fio?('ИП '+fio):'ИП',
      inn:ip.ИННФЛ||clean,
      ogrn:ip.ОГРНИП||'',
      kpp:'',
      address:pickApiFnsAddress(ip.Адрес),
      director:fio
    };
  }
  throw new Error('API-ФНС: неизвестный формат ответа');
}
async function lookupPartyByInn(inn){
  const clean=String(inn||'').replace(/\D/g,'');
  if(!isValidInn(clean)) throw new Error('Некорректный ИНН');
  if(!API_BASE) throw new Error('Проверка ИНН доступна только при работе через сервер');
  const token=typeof armadaApiToken==='function'?armadaApiToken():'';
  const path=token?'/inn-lookup':'/public/inn-lookup';
  const headers={ Accept:'application/json', 'Content-Type':'application/json' };
  if(token) headers.Authorization='Bearer '+token;
  const res=await fetchWithTimeout(`${API_BASE}${path}`, {
    method:'POST',
    headers,
    body:JSON.stringify({ inn:clean }),
  }, 25000);
  const data=await res.json().catch(()=>({}));
  if(res.status===503&&data.error==='lookup_not_configured'){
    throw new Error('Автопроверка ИНН не настроена — введите название вручную');
  }
  if(!res.ok){
    const msg=data.message||data.error||('Ошибка проверки ИНН ('+res.status+')');
    throw new Error(msg);
  }
  if(!data.party||!String(data.party.name||'').trim()){
    throw new Error('По ИНН ничего не найдено');
  }
  return data.party;
}
function networkSlow(){
  try{
    const c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    if(!c) return false;
    if(c.saveData) return true;
    const t=c.effectiveType;
    return t==='slow-2g'||t==='2g'||t==='3g';
  }catch(_){ return false; }
}
function autoSyncIntervalMs(){
  try{
    if(typeof document!=='undefined' && !document.hidden){
      const fast=AUTO_SYNC_VISIBLE_MS;
      if(networkSlow()) return Math.min(AUTO_SYNC_SLOW_MS, 15*1000);
      return fast;
    }
  }catch(_){}
  return networkSlow()?AUTO_SYNC_SLOW_MS:AUTO_SYNC_MS;
}
async function fetchWithTimeout(url, options, timeoutMs){
  const ms=timeoutMs||FETCH_TIMEOUT_MS;
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(), ms);
  try{
    return await fetch(url, {...(options||{}), signal:ctrl.signal});
  }finally{ clearTimeout(timer); }
}
function isQuotaExceededError(err){
  if(!err) return false;
  const n=err&&err.name;
  if(n==='QuotaExceededError') return true;
  const code=err&&err.code;
  if(code===22||code===1014) return true;
  const msg=String(err.message||err||'');
  return /quota/i.test(msg);
}
/** Уменьшить снимок для localStorage, не трогая критичные поля смен/заказов. */
function compactPayloadForLocalStorage(payload, opts){
  const level=(opts&&opts.level)||1;
  if(!payload||typeof payload!=='object') return payload;
  const openShiftId=opts&&opts.openShiftId;
  const o=structuredClone(payload);
  if(Array.isArray(o.opsLog)){
    if(level>=3) o.opsLog=[];
    else if(level>=2) o.opsLog=o.opsLog.slice(0,8);
    else if(o.opsLog.length>20) o.opsLog=o.opsLog.slice(0,20);
  }
  if(Array.isArray(o.shifts)){
    o.shifts=o.shifts.map(sh=>{
      if(!sh||typeof sh!=='object') return sh;
      const copy={...sh};
      const isOpen=openShiftId&&copy.id===openShiftId;
      if(!isOpen){
        delete copy.messages;
        delete copy.draft;
        delete copy.uiStep;
        delete copy.orderStep;
      }else if(Array.isArray(copy.messages)&&copy.messages.length>120){
        copy.messages=copy.messages.slice(-120);
      }
      if(level>=2&&Array.isArray(copy.orders)){
        copy.orders=copy.orders.map(ord=>{
          if(!ord||typeof ord!=='object') return ord;
          const c={...ord};
          delete c.messages;
          delete c.chat;
          return c;
        });
      }
      return copy;
    });
    if(level>=2&&o.shifts.length>50){
      const sorted=[...o.shifts].sort((a,b)=>new Date(b.startedAt||0)-new Date(a.startedAt||0));
      const keep=new Set(sorted.slice(0,50).map(s=>s&&s.id).filter(Boolean));
      if(openShiftId) keep.add(openShiftId);
      o.shifts=o.shifts.filter(s=>s&&keep.has(s.id));
    }
  }
  if(level>=3){
    if(Array.isArray(o.customerPortalLeads)&&o.customerPortalLeads.length>25){
      o.customerPortalLeads=o.customerPortalLeads.slice(-25);
    }
    delete o.adminPresence;
  }
  return o;
}
function armadaLocalCacheActive(){
  try{
    if(typeof window!=='undefined'&&window.ARMADA_LEGACY_FULL_LOCAL_STATE) return false;
    if(typeof localStorage!=='undefined'&&localStorage.getItem('armada_legacy_full_local_state')==='1') return false;
  }catch(_){}
  return true;
}
/** spaceId водителя/собственника для узкого localStorage-кэша (без app.js на /v/). */
function driverSessionScopeSpaceId(){
  try{
    const tok=typeof armadaApiToken==='function'?armadaApiToken():'';
    const p=tok&&typeof decodeArmadaJwtPayload==='function'?decodeArmadaJwtPayload(tok):null;
    if(p){
      const role=String(p.role||'').trim();
      if((role==='driver'||role==='owner_driver')&&p.spaceId) return p.spaceId;
      if(role==='owner_driver'&&typeof ownerDriverRecordFromJwtClaims==='function'){
        const od=ownerDriverRecordFromJwtClaims();
        if(od&&od.spaceId) return od.spaceId;
      }
      if(p.companyId&&typeof spaceIdForDriverCompany==='function'){
        const sid=spaceIdForDriverCompany(p.companyId);
        if(sid) return sid;
      }
    }
  }catch(_){}
  try{
    if(typeof ownerDriverTrustedSpaceId==='function'){
      const sid=ownerDriverTrustedSpaceId();
      if(sid) return sid;
    }
  }catch(_){}
  try{
    const cid=typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null;
    if(cid&&typeof spaceIdForDriverCompany==='function'){
      const sid=spaceIdForDriverCompany(cid);
      if(sid) return sid;
    }
    if(typeof DRIVER!=='undefined'&&DRIVER){
      const list=state.drivers||[];
      let d=cid?list.find(x=>x&&samePersonName(x.name,DRIVER)&&x.companyId===cid):null;
      if(!d) d=list.find(x=>x&&samePersonName(x.name,DRIVER));
      if(d&&d.spaceId) return d.spaceId;
    }
  }catch(_){}
  return null;
}
