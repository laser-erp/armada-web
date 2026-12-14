/* Хранилище (store.js): snapshotForLocalStorage, persistSnapshotToLocalStorage, snapshot … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function snapshotForLocalStorage(){
  const full=snapshot();
  if(!armadaDriverWriteSessionActive()) return full;
  const name=armadaDriverSessionName();
  const companyId=armadaDriverCompanyIdForStorage();
  let o=structuredClone(full);
  o.opsLog=[];
  o.adminPresence={};
  o.customerPortalLeads=[];
  o.invoices=[];
  o.contracts=[];
  o.docTemplates={};
  o.marketingMax={bot:{token:'',chatId:'',enabled:false},queue:[]};
  o.marketingSocial={telegramChannelUrl:'',vkGroupUrl:''};
  o.admins=[];
  o.adminLogins=[];
  if(o.epdBySpace&&typeof o.epdBySpace==='object'){
    const slim={};
    Object.keys(o.epdBySpace).forEach(sid=>{
      const v=o.epdBySpace[sid];
      if(v&&typeof v==='object') slim[sid]={status:v.status,boxId:v.boxId};
    });
    o.epdBySpace=slim;
  }
  const openId=openShiftIdForLocalCompact();
  const sessId=armadaDriverSessionId();
  const shifts=(o.shifts||[]).filter(s=>{
    if(!s) return false;
    if(!sessId&&!name) return true;
    if(sessId&&s.driverId&&String(s.driverId)===sessId) return true;
    if(companyId&&s.ownCompanyId===companyId&&!s.driverId&&!sessId) return true;
    return false;
  });
  shifts.sort((a,b)=>new Date(b.startedAt||0)-new Date(a.startedAt||0));
  const capped=shifts.slice(0,40);
  const shiftKeep=new Set(capped.map(s=>s&&s.id).filter(Boolean));
  if(openId) shiftKeep.add(openId);
  o.shifts=capped.map(s=>{
    const copy={...s};
    const isOpen=openId&&copy.id===openId;
    if(!isOpen){
      delete copy.messages;
      delete copy.draft;
      delete copy.uiStep;
      delete copy.orderStep;
    }else if(Array.isArray(copy.messages)&&copy.messages.length>80){
      copy.messages=copy.messages.slice(-80);
    }
    if(Array.isArray(copy.orders)){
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
  const orderIds=new Set();
  o.shifts.forEach(s=>{(s.orders||[]).forEach(ord=>{ if(ord&&ord.id) orderIds.add(ord.id); });});
  o.orders=(o.orders||[]).filter(ord=>{
    if(!ord) return false;
    if(orderIds.has(ord.id)) return true;
    if(!sessId) return false;
    const oid=String(ord.driverId||ord.ownFleetDriverId||'').trim();
    return oid&&oid===sessId;
  }).slice(0,48).map(ord=>{
    const c={...ord};
    delete c.messages;
    delete c.chat;
    if(!orderIds.has(ord.id)){
      delete c.loading;
      delete c.unloading;
      delete c.routePoints;
    }
    return c;
  });
  if(companyId&&Array.isArray(o.drivers)){
    o.drivers=o.drivers.filter(d=>d&&d.companyId===companyId);
  }
  if(companyId&&Array.isArray(o.vehicles)){
    o.vehicles=o.vehicles.filter(v=>v&&v.companyId===companyId);
  }
  return compactPayloadForLocalStorage(o,{openShiftId:openId, level:3});
}
function persistSnapshotToLocalStorage(){
  return armadaLocalStorageSetJson(KEY, ()=>snapshotForLocalStorage());
}
