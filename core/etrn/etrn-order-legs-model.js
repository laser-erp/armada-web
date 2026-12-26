/* Модель ЭТрН по плечам маршрута (кругорейс, 26.12.2026): список etrns + старый etrn. */
function etrnTrim(v){ return String(v==null?'':v).trim(); }
function etrnLegPointKind(p){ return p&&p.kind==='unloading'?'unloading':'loading'; }
function etrnLegPointActive(p){ return !!p&&!p.cancelledAt&&p.status!=='cancelled'; }
/** Плечи: загрузка(и) → выгрузка(и) до следующей загрузки. */
function etrnLegsFromOrder(o){
  const pts=(o&&Array.isArray(o.routePoints)?o.routePoints:[]).filter(etrnLegPointActive);
  const legs=[]; let cur=null; let unloading=false;
  for(const p of pts){
    if(etrnLegPointKind(p)==='loading'){
      if(cur&&unloading){ legs.push(cur); cur=null; unloading=false; }
      if(!cur) cur={from:etrnTrim(p.address),to:'',loadingPointId:p.id||null};
    }else{
      if(!cur) cur={from:'',to:'',loadingPointId:null};
      cur.to=etrnTrim(p.address); cur.unloadingPointId=p.id||null; unloading=true;
    }
  }
  if(cur) legs.push(cur);
  if(!legs.length) legs.push({from:etrnTrim(o&&o.loadingAddress),to:etrnTrim(o&&o.unloadingAddress)});
  return legs.map((l,i)=>({leg:i+1,from:l.from||'',to:l.to||'',loadingPointId:l.loadingPointId||null,unloadingPointId:l.unloadingPointId||null}));
}
function etrnMergeTitulsLocal(a,b){
  const out={t1:'pending',t2:'pending',t3:'pending',t4:'pending',...(a||{})};
  for(const [k,v] of Object.entries(b||{})){ if(out[k]==='signed') continue; out[k]=v; }
  return out;
}
function etrnMergeEntryLocal(base,patch){
  const out={...(base&&typeof base==='object'?base:{})};
  for(const [k,v] of Object.entries(patch&&typeof patch==='object'?patch:{})){
    if(v===undefined) continue;
    if(k==='tituls'){ out.tituls=etrnMergeTitulsLocal(out.tituls,v); continue; }
    if((k==='leg'||k==='from'||k==='to')&&etrnTrim(out[k])!=='') continue;
    if(k==='titulsSignedAt'||k==='titulsSignedBy'){ out[k]={...(out[k]||{}),...(v||{})}; continue; }
    out[k]=v;
  }
  return out;
}
function etrnSameLocal(a,b){
  if(!a||!b) return false;
  const ae=etrnTrim(a.externalId), be=etrnTrim(b.externalId);
  return !!(ae&&be&&ae===be);
}
/** Список ЭТрН заказа: старый etrn → etrns[0], обновления etrn не теряются. */
function etrnListOf(o){
  const raw=(o&&Array.isArray(o.etrns)?o.etrns:[]).filter(x=>x&&typeof x==='object').map(x=>({...x}));
  const legacy=o&&o.etrn&&typeof o.etrn==='object'?o.etrn:null;
  if(!raw.length) return legacy?[{...legacy}]:[];
  if(!legacy) return raw;
  const i=raw.findIndex(e=>etrnSameLocal(e,legacy));
  if(i<0) return [{...legacy},...raw];
  raw[i]=etrnMergeEntryLocal(raw[i],legacy);
  return raw;
}
/** Записать список в заказ: etrns + зеркало etrn = первый. */
function etrnApplyList(order,list){
  if(!order) return order;
  const arr=(list||[]).filter(e=>e&&typeof e==='object').map(e=>({...e}));
  order.etrns=arr;
  if(arr.length) order.etrn=arr[0]; else delete order.etrn;
  return order;
}
function etrnIsMulti(o){
  const list=etrnListOf(o);
  const legs=etrnLegsFromOrder(o);
  return list.length>1||legs.length>1;
}
function etrnLegTitle(et,leg,i){
  const from=etrnTrim(leg&&leg.from), to=etrnTrim(leg&&leg.to);
  if(from||to) return `Плечо ${(leg&&leg.leg)||i+1}: ${from||'—'} → ${to||'—'}`;
  return `Плечо ${(leg&&leg.leg)||i+1}${et&&et.from||et&&et.to?`: ${etrnTrim(et.from)||'—'} → ${etrnTrim(et.to)||'—'}`:''}`;
}
function etrnTitulsAllSignedLocal(et){
  const t=et&&et.tituls||{};
  return ['t1','t2','t3','t4'].every(k=>t[k]==='signed');
}
function orderEtrnLegsLifecycleIssues(o){
  const issues=[];
  const list=etrnListOf(o), legs=etrnLegsFromOrder(o);
  const step=typeof orderLifecycleStepKey==='function'?orderLifecycleStepKey(o):'';
  const assigned=step!=='inbox'&&step!=='cancelled';
  if(assigned&&list.length<legs.length) issues.push(`Плеч ${legs.length}, а ЭТрН создано ${list.length}`);
  list.forEach((et,i)=>{
    const t=et&&et.tituls||{};
    const p=`${etrnLegTitle(et,legs[i],i)}: `;
    if(t.t3==='signed'&&t.t4!=='signed') issues.push(p+'T3 есть, а T4 нет');
    if(t.t4==='signed'&&t.t2!=='signed') issues.push(p+'T4 есть, а T2 нет');
    if(t.t2==='signed'&&t.t1!=='signed') issues.push(p+'T2 есть, а T1 нет');
  });
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)&&list.some(et=>!etrnTitulsAllSignedLocal(et))){
    issues.push('Заказ закрыт, но не все ЭТрН завершены');
  }
  return issues;
}
/** Какая подпись перевозчика ждёт на любом плече (для бейджа/кнопки). */
function orderEtrnLegsPending(o){
  if(!etrnIsMulti(o)||typeof orderEtrnVisible==='function'&&!orderEtrnVisible(o)) return null;
  if(typeof orderEtrnWeAreCarrier==='function'&&!orderEtrnWeAreCarrier(o)) return null;
  const list=etrnListOf(o);
  for(const et of list){
    if(!et||!et.tituls) continue;
    const view={...o,etrn:et};
    if(et.tituls.t2==='pending'&&typeof etrnTitulSignAllowed==='function'&&etrnTitulSignAllowed(view,'t2').ok) return {etrn:et,titul:'t2'};
    if(et.tituls.t4==='pending'&&typeof etrnTitulSignAllowed==='function'&&etrnTitulSignAllowed(view,'t4').ok) return {etrn:et,titul:'t4'};
  }
  return null;
}
function orderEtrnLegsPendingTitul(o){
  const hit=orderEtrnLegsPending(o);
  return hit?hit.titul:null;
}
function orderEtrnLegsSummary(o){
  if(!o||!etrnIsMulti(o)) return null;
  if(typeof orderEtrnVisible==='function'&&!orderEtrnVisible(o)) return null;
  const list=etrnListOf(o), legs=etrnLegsFromOrder(o);
  if(!list.length) return {label:'ЭТрН: не создан',cls:'muted',urgent:false};
  const issues=orderEtrnLegsLifecycleIssues(o);
  if(issues.length) return {label:'ЭТрН: статусы не сходятся',cls:'warn urgent',urgent:true};
  const allSigned=list.length>=legs.length&&list.every(etrnTitulsAllSignedLocal);
  const tripClosed=typeof looksClosedOrder==='function'&&looksClosedOrder(o);
  if(allSigned&&tripClosed) return {label:'ЭТрН: закрыт ✓',cls:'ok',urgent:false};
  const mine=orderEtrnLegsPendingTitul(o);
  if(mine==='t2') return {label:'T2 — ваша подпись (приём)',cls:'warn urgent',urgent:true};
  if(mine==='t4') return {label:'T4 — ваша подпись (подтверждение доставки)',cls:'warn urgent',urgent:true};
  const signed=list.reduce((n,et)=>n+['t1','t2','t3','t4'].filter(k=>et&&et.tituls&&et.tituls[k]==='signed').length,0);
  return {label:`ЭТрН: плеч ${list.length}/${legs.length} · подписей ${signed}/${legs.length*4}`,cls:'pending',urgent:false};
}

/** Все плечи имеют созданную ЭТрН (для простого заказа — как раньше, одна). */
function orderEtrnLegsAllCreated(o){
  const list=etrnListOf(o), legs=etrnLegsFromOrder(o);
  return list.length>=legs.length&&legs.every((_,i)=>list[i]&&etrnTrim(list[i].externalId));
}
/** Смена экипажа: сбросить титулы всех ЭТрН кругорейса (по плечам). */
function refreshEtrnLegsAfterDriverReassign(order){
  if(!order||typeof etrnIsMulti!=='function'||!etrnIsMulti(order)) return false;
  const list=etrnListOf(order);
  if(!list.length) return false;
  const now=new Date().toISOString();
  for(const et of list){
    if(!et.tituls||typeof et.tituls!=='object') et.tituls={};
    et.tituls.t1='pending'; et.tituls.t2='pending'; et.tituls.t3='pending'; et.tituls.t4='pending';
    et.status='draft';
    et.reassignedAt=now;
    et.driverAtReassign=String(order.driverName||'').trim();
    et.vehicleAtReassign=String(order.vehiclePlate||'').trim();
  }
  etrnApplyList(order,list);
  if(typeof logOpsEvent==='function') logOpsEvent('etrn','Сброс титулов после смены экипажа №'+order.sequentialNumber,{orderId:order.id,driver:order.driverName||'',plate:order.vehiclePlate||''});
  return true;
}
