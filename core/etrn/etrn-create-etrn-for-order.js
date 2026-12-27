/* Функции из etrn.js (createEtrnForOrder, wireOrderEtrn, driverEtrnPendingOrders, driverEtrnTitulsPending …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
async function createEtrnForOrder(orderId){
  const statusEl=$('etrn-status');
  const btn=$('etrn-create');
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o){ if(statusEl) statusEl.textContent='Заказ не найден'; return; }
  if(!orderEtrnEligible(o)){ if(statusEl) statusEl.textContent='Нужны водитель и ТС'; return; }
  if(typeof orderEtrnLegsAllCreated==='function'?orderEtrnLegsAllCreated(o):!!o.etrn){ if(statusEl) statusEl.textContent='Уже создан'; return; }
  const sid=o.spaceId||currentSpaceId();
  if(typeof billingGuardWithServer==='function'){
    const g=await billingGuardWithServer(sid,'create_etrn');
    if(!g.ok){ if(statusEl) statusEl.textContent=g.message; else alert(g.message); return; }
  }
  if(btn) btn.disabled=true;
  if(statusEl) statusEl.textContent='Создание…';
  try{
    const etrn=await requestCreateEtrn(o);
    applyEtrnToOrder(o, etrn);
    if(typeof logOpsEvent==='function') logOpsEvent('etrn','Создан ЭТрН заказ '+o.sequentialNumber,{ orderId:o.id, operatorId:etrn.operatorId, externalId:etrn.externalId });
    bumpDataEpoch('etrn-create');
    upsertOrder(o);
    etrnPersistOrder(o);
    if(statusEl){
      statusEl.textContent=etrn.sandbox&&!looksClosedOrder(o)
        ? 'Черновик (sandbox) — QR и подписи работают'
        : 'Создан';
    }
    if(typeof openDetail==='function') openDetail(orderId);
  }catch(err){
    if(typeof logOpsEvent==='function') logOpsEvent('etrn-error',String(err.message||err),{ orderId });
    if(statusEl) statusEl.textContent=String(err.message||err);
    if(btn) btn.disabled=false;
  }
}
function wireOrderEtrn(orderId){
  const btn=$('etrn-create');
  if(btn && !btn.disabled) btn.onclick=()=>createEtrnForOrder(orderId);
  const print=$('etrn-print');
  if(print) print.onclick=()=>openEtrnPrint(orderId); if(typeof wireOrderEtrnLegAssign==='function') wireOrderEtrnLegAssign(document);
  document.querySelectorAll('.etrn-titul-sign').forEach(b=>{
    b.onclick=()=>{
      const titul=b.dataset.titul;
      const oid=b.dataset.orderId;
      const ext=b.dataset.etrnExt||'';
      if(typeof openEpdTitulSign==='function'){
        openEpdTitulSign(oid, titul, typeof epdRoleForTitul==='function'?epdRoleForTitul(titul):'carrier', {etrnExternalId:ext});
        return;
      }
      if(signEtrnTitul(oid, titul, 'admin', ext)){
        if(typeof openDetail==='function') openDetail(orderId);
      }
    };
  });
}
function driverEtrnPendingOrders(){
  if(typeof DRIVER==='undefined' || !DRIVER) return [];
  return (state.orders||[]).filter(o=>{
    if(!o || !o.etrn) return false;
    // 27.10 23:30: в баннере «подпишите» висели отменённые и закрытые заявки прошлых рейсов — экран водителя тяжелел
    if(o.cancelledAt || (typeof looksClosedOrder==='function' && looksClosedOrder(o))) return false;
    if(typeof orderBelongsToDriver==='function' && !orderBelongsToDriver(o)) return false;
    const list=typeof etrnListOf==='function'?etrnListOf(o):[o.etrn];
    for(const et of list){
      if(!et||!et.tituls) continue;
      const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
      const t=et.tituls;
      if(t.t1==='signed'&&!orderEtrnDriverNepAt(view,'load')&&orderEtrnLoadingPhase(o)) return true;
      if(orderEtrnDriverNepAt(view,'load')&&!orderEtrnDriverNepAt(view,'unload')&&o.endOdometer!=null) return true;
    }
    return false;
  });
}
function driverEtrnTitulsPending(o){
  const t=o&&o.etrn&&o.etrn.tituls||{};
  const labels=[];
  if(t.t1==='pending'&&orderEtrnLoadingPhase(o)) labels.push('T1 грузоотправитель');
  if(t.t2==='pending') labels.push('T2 приём (перевозчик)');
  if(t.t3==='pending') labels.push('T3 грузополучатель');
  if(t.t4==='pending') labels.push('T4 подтверждение доставки (перевозчик)');
  return labels.join(', ');
}
function driverEtrnSignUrl(order){
  const et=order&&order.etrn;
  if(!et) return null;
  if(et.signUrl && !String(et.signUrl).startsWith('sandbox://')) return et.signUrl;
  if(et.driverSignUrl && !String(et.driverSignUrl).startsWith('sandbox://')) return et.driverSignUrl;
  return null;
}
function driverEtrnOrderCardHtml(o){
  if(typeof etrnIsMulti==='function'&&etrnIsMulti(o)&&typeof driverEtrnLegsCardHtml==='function') return driverEtrnLegsCardHtml(o);
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return '';
  if(!o||!o.etrn||!o.etrn.tituls||typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(o)) return '';
  const t=o.etrn.tituls;
  const lbl=(k,v)=>{
    if(v==='signed') return `${k} ✓`;
    if(k==='T1'&&v==='pending') return 'T1 — ждёт ГО';
    if(k==='T2'&&v==='pending') return 'T2 — перевозчик';
    if(k==='T3'&&v==='pending') return 'T3 — грузополучатель';
    if(k==='T4'&&v==='pending') return 'T4 — перевозчик';
    return '';
  };
  const line=['T1','T2','T3','T4'].map((k,i)=>lbl(k,t['t'+(i+1)])).filter(Boolean).join(' · ');
  let btn='';
  if(t.t1==='signed'&&!orderEtrnDriverNepAt(o,'load')&&orderEtrnLoadingPhase(o)){
    btn=`<button type="button" class="secondary drv-etrn-nep" data-id="${esc(o.id)}" data-nep="load">Груз принял (подпись водителя)</button>`;
  }else if(orderEtrnDriverNepAt(o,'load')&&!orderEtrnDriverNepAt(o,'unload')&&o.endOdometer!=null){
    btn=`<button type="button" class="secondary drv-etrn-nep" data-id="${esc(o.id)}" data-nep="unload">Груз сдал (подпись водителя)</button>`;
  }else if(t.t1==='pending'&&typeof orderEtrnLoadingPhase==='function'&&orderEtrnLoadingPhase(o)){
    btn=`<span class="hint">Сначала T1 у грузоотправителя</span>`;
  }
  return `<div class="drv-etrn-row" style="margin-top:6px;font-size:.82rem"><strong>ЭТрН:</strong> ${esc(line)} ${btn}</div>`;
}
async function refreshDriverEtrnFromApi(){
  if(!API_BASE || typeof DRIVER==='undefined' || !DRIVER) return false;
  const pending=driverEtrnPendingOrders();
  if(!pending.length) return false;
  let changed=false;
  for(const o of pending){
    const remote=await fetchEtrnFromApi(o.id);
    if(!remote) continue;
    const prev=JSON.stringify(o.etrn||{});
    applyEtrnToOrder(o, remote);
    if(JSON.stringify(o.etrn||{})!==prev) changed=true;
  }
  if(changed){
    pending.forEach(o=>{
      upsertOrder(o);
      etrnPersistOrder(o);
    });
  }
  return changed;
}
