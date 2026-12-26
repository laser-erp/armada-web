/* Функции из etrn.js (orderEtrnSectionHtml, etrnFleetContext, applyEtrnToOrder, refreshEtrnAfterDriverReassign …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
function orderEtrnSectionHtml(o){
  if(!orderEtrnVisible(o)) return '';
  const multi=typeof orderEtrnLegsSectionHtml==='function'?orderEtrnLegsSectionHtml(o):''; if(multi) return multi;
  const et=o.etrn;
  const mineKey=orderEtrnCarrierPendingTitul(o);
  // №129: перевозчик подписывает T2 (погрузка) и T4 (выгрузка)
  const banner=mineKey
    ? `<div class="etrn-sign-banner" role="status"><strong>Нужна ваша подпись перевозчика (${esc(mineKey.toUpperCase())})</strong><span class="hint">${mineKey==='t4'?'Подпишите после «Груз сдал» водителя — затем подпись грузополучателя (T3).':'Подпишите на погрузке — иначе ЭТрН не закроется.'}</span></div>`
    : '';
  const tituls=et&&et.tituls?Object.entries(et.tituls).map(([k,v])=>{
    const isMine=(k==='t2'||k==='t4')&&orderEtrnWeAreCarrier(o);
    const rowCls=isMine&&v==='pending'?' etrn-titul-row--mine':'';
    const canSign=et.sandbox&&v!=='signed'&&(isMine||typeof isSuperAdmin==='function'&&isSuperAdmin());
    const btn=canSign?`<button type="button" class="primary etrn-titul-sign" data-order-id="${esc(o.id)}" data-titul="${esc(k)}">Подписать</button>`:'';
    const stLbl=etrnTitulStatusLabel(v);
    const stSpan=`<span class="etrn-titul-st ${v==='signed'?'ok':(isMine&&v==='pending'?'warn':'')}">${esc(stLbl)}</span>`;
    return `<div class="calc-row etrn-titul-row${rowCls}"><span>${esc(etrnTitulLabel(k))}<br><span class="hint">${esc(etrnTitulWhenHint(k))}</span></span><span class="etrn-titul-actions">${stSpan}${btn}</span></div>`;
  }).join(''):'';
  const epd=state.settings&&state.settings.epdOperator?String(state.settings.epdOperator):'';
  const head=et
    ? `<p class="hint">Оператор: <strong>${esc(et.operatorId||epd||'—')}</strong> · ID: ${esc(et.externalId||'—')}${et.sandbox?' · sandbox':''} · ${esc(et.status||'draft')}</p>
       ${et.createdAt?`<p class="hint">Создан: ${esc(dateTime(et.createdAt))}</p>`:''}
       ${tituls?`<div class="calc etrn-tituls-panel">${tituls}</div>`:''}
       ${et.lastError?`<p class="error">${esc(et.lastError)}</p>`:''}`
    : `<p class="hint">ЭТрН создаётся при назначении водителя и ТС. T1 грузоотправитель — до выезда с грузом (не со стоянки). T2 перевозчик на погрузке, T3 грузополучатель, T4 перевозчик на выгрузке. QR — после T1.${epd?` Оператор: ${esc(epd)}.`:''}</p>`;
  const printBtn=et?`<button type="button" class="secondary" id="etrn-print" data-order-id="${esc(o.id)}">Печать / PDF</button>`:'';
  return `
    <section class="form-section etrn-admin-section" id="etrn-section">
      <h2 class="form-section-title">ЭТрН</h2>
      <div class="etrn-section-body">
        ${etrnT1KepHintHtml(true)}
        ${banner}
        ${head}
        <div class="row etrn-section-actions">
          <button type="button" class="secondary" id="etrn-create" ${et?'disabled':''}>${et?'ЭТрН создан':'Создать ЭТрН'}</button>
          ${printBtn}
          <span class="hint" id="etrn-status"></span>
        </div>
      </div>
    </section>`;
}
function etrnFleetContext(){
  const ownCo=findCompanyById((state.orders||[]).find(o=>o.id===state.detailId)?.ownCompanyId);
  const carrierCo=findCompanyById((state.orders||[]).find(o=>o.id===state.detailId)?.carrierCompanyId);
  return {
    fleetVehicles:(state.vehicles||[]).map(v=>({ plate:v.plate, makeModel:v.makeModel, payloadTons:v.payloadTons })),
    ownInn:ownCo&&ownCo.inn||'',
    carrierInn:carrierCo&&carrierCo.inn||''
  };
}
function applyEtrnToOrder(order, etrn){
  if(!order||!etrn) return;
  if(Array.isArray(etrn.etrns)&&typeof etrnApplyList==='function'){ etrnApplyList(order, etrn.etrns); return; }
  order.etrn={
    operatorId:etrn.operatorId||'stub',
    externalId:etrn.externalId||'',
    createdAt:etrn.createdAt||new Date().toISOString(),
    status:etrn.status||'draft',
    tituls:etrn.tituls||{ t1:'pending', t2:'pending', t3:'pending', t4:'pending' },
    lastError:etrn.lastError||null,
    sandbox:!!etrn.sandbox,
    signUrl:etrn.signUrl||etrn.driverSignUrl||null,
    shipperSignToken:etrn.shipperSignToken||null
  };
}
/** После замены водителя/ТС — новый цикл ЭТрН (T1 снова pending под нового водителя). */
function refreshEtrnAfterDriverReassign(order){
  if(!order||!orderEtrnEligible(order)) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(order)) return false;
  if(typeof refreshEtrnLegsAfterDriverReassign==='function'&&refreshEtrnLegsAfterDriverReassign(order)) return true;
  if(!order.etrn){
    if(typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(order, {silent:true});
    return !!order.etrn;
  }
  const et=order.etrn;
  if(!et.tituls||typeof et.tituls!=='object') et.tituls={};
  et.tituls.t1='pending';
  et.tituls.t2='pending';
  et.tituls.t3='pending';
  et.tituls.t4='pending';
  et.status='draft';
  et.reassignedAt=new Date().toISOString();
  et.driverAtReassign=String(order.driverName||'').trim();
  et.vehicleAtReassign=String(order.vehiclePlate||'').trim();
  if(typeof refreshEtrnOrderStatus==='function') refreshEtrnOrderStatus(order);
  if(typeof logOpsEvent==='function'){
    logOpsEvent('etrn','Сброс титулов после смены экипажа №'+order.sequentialNumber,{
      orderId:order.id,
      driver:et.driverAtReassign,
      plate:et.vehicleAtReassign,
    });
  }
  return true;
}
function ensureEtrnForOrder(order, opts){
  if(!order||!orderEtrnEligible(order)) return null;
  if(typeof orderEtrnLegsAllCreated==='function'?orderEtrnLegsAllCreated(order):!!order.etrn) return order.etrn;
  const silent=opts&&opts.silent;
  const etrn=sandboxCreateEtrnLocal(order);
  if(typeof logOpsEvent==='function') logOpsEvent('etrn','Авто ЭТрН заказ '+order.sequentialNumber,{ orderId:order.id, externalId:etrn.externalId });
  upsertOrder(order);
  etrnPersistOrder(order);
  if(API_BASE&&typeof requestCreateEtrn==='function'){
    requestCreateEtrn(order).then(apiEtrn=>{
      if(!apiEtrn||!order.etrn) return;
      applyEtrnToOrder(order, apiEtrn);
      upsertOrder(order);
      etrnPersistOrder(order);
    }).catch(()=>{});
  }
  if(!silent && typeof bumpDataEpoch==='function') bumpDataEpoch('etrn-auto');
  return etrn;
}
function etrnQrPayload(order){
  const et=order&&order.etrn;
  if(!et) return '';
  const base=(typeof location!=='undefined'&&location.origin)?location.origin:'https://app.armada.sx';
  return JSON.stringify({
    type:'armada-etrn',
    orderId:order.id,
    orderNo:order.sequentialNumber,
    externalId:et.externalId||'',
    operatorId:et.operatorId||'stub',
    route:typeof routeText==='function'?routeText(order):'',
    vehicle:order.vehiclePlate||'',
    driver:order.driverName||'',
    verify:`${base}/?etrn=${encodeURIComponent(order.id)}`
  });
}
function drawEtrnQrCanvas(text, size){
  const qr=typeof qrcode==='function'?qrcode(0,'M'):null;
  if(!qr||!text) return null;
  qr.addData(String(text));
  qr.make();
  const n=qr.getModuleCount();
  const cell=Math.max(2, Math.floor((size||160)/n));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n*cell;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#000';
  for(let r=0;r<n;r++) for(let c=0;c<n;c++){
    if(qr.isDark(r,c)) ctx.fillRect(c*cell,r*cell,cell,cell);
  }
  return canvas;
}
function ensureDriverEtrnQrOverlay(){
  let el=$('driver-etrn-qr-overlay');
  if(el) return el;
  el=document.createElement('div');
  el.id='driver-etrn-qr-overlay';
  el.className='driver-etrn-qr-overlay';
  el.hidden=true;
  el.innerHTML=`<div class="driver-etrn-qr-panel" role="dialog" aria-modal="true" aria-labelledby="driver-etrn-qr-title">
    <header class="form-topbar"><button type="button" class="form-back" id="driver-etrn-qr-close">← Назад</button><h1 id="driver-etrn-qr-title">ЭТрН</h1></header>
    <div class="panel-body" id="driver-etrn-qr-body"></div>
  </div>`;
  document.body.appendChild(el);
  const close=()=>{ el.hidden=true; const b=$('driver-etrn-qr-body'); if(b) b.innerHTML=''; };
  $('driver-etrn-qr-close').onclick=close;
  el.addEventListener('click',e=>{ if(e.target===el) close(); });
  return el;
}
function driverEtrnShowQr(orderId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  if(!o.etrn && typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
  if(typeof orderEtrnQrAllowed==='function'&&!orderEtrnQrAllowed(o)){
    alert('QR появится после подписи T2 перевозчиком на погрузке.');
    return;
  }
  const canvas=drawEtrnQrCanvas(etrnQrPayload(o), 200);
  if(!canvas){ alert('QR недоступен — обновите приложение'); return; }
  const overlay=ensureDriverEtrnQrOverlay();
  const body=$('driver-etrn-qr-body');
  const title=$('driver-etrn-qr-title');
  if(title) title.textContent=`ЭТрН · №${o.sequentialNumber||'—'}`;
  if(body){
    body.innerHTML=`<p class="hint" style="text-align:center;margin:0 0 10px">${esc(routeText(o)||'—')}<br>${esc(o.vehiclePlate||'')} · ${esc(o.driverName||'')}</p>
      <p style="text-align:center;font-weight:700;margin:0 0 12px">Покажите инспектору</p>
      <div class="driver-etrn-qr-canvas-wrap"></div>`;
    const wrap=body.querySelector('.driver-etrn-qr-canvas-wrap');
    if(wrap) wrap.appendChild(canvas);
  }
  overlay.hidden=false;
}
function wireDriverEtrnBannerButtons(root){
  (root||document).querySelectorAll('.banner-etrn-sign').forEach(b=>{
    if(b.dataset.etrnBtnWired) return;
    b.dataset.etrnBtnWired='1';
    b.onclick=()=>{ if(typeof openDriverEtrnSign==='function') openDriverEtrnSign(b.dataset.etrnSign); };
  });
  (root||document).querySelectorAll('.banner-etrn-qr').forEach(b=>{
    if(b.dataset.etrnBtnWired) return;
    b.dataset.etrnBtnWired='1';
    b.onclick=()=>{ if(typeof driverEtrnShowQr==='function') driverEtrnShowQr(b.dataset.etrnQr); };
  });
}
