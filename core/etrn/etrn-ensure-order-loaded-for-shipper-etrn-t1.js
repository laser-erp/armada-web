/* Функции из etrn.js (ensureOrderLoadedForShipperEtrnT1, renderShipperEtrnT1Overlay, tryInitShipperEtrnT1FromUrl, signEtrnTitulsAtLoading …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
async function ensureOrderLoadedForShipperEtrnT1(orderId){
  if(!orderId) return false;
  if((state.orders||[]).some(x=>x&&x.id===orderId)) return true;
  if(typeof fetchServerStateFromPb!=='function') return false;
  try{
    const rec=await fetchServerStateFromPb(15000);
    const orders=rec&&rec.payload&&rec.payload.orders;
    if(!Array.isArray(orders)) return false;
    const found=orders.find(x=>x&&x.id===orderId);
    if(!found) return false;
    if(typeof upsertOrder==='function') upsertOrder(found);
    else state.orders=[...(state.orders||[]), found];
    return true;
  }catch(_){ return false; }
}
function renderShipperEtrnT1Overlay(orderId, token){
  const overlay=$('cust-shipper-etrn-overlay');
  const body=$('cust-shipper-etrn-body');
  if(!overlay||!body) return false;
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o||!validateShipperEtrnT1Token(o, token)){
    body.innerHTML='<p class="error">Ссылка недействительна или устарела.</p>';
    overlay.hidden=false;
    return false;
  }
  if(!o.etrn && typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
  const ship=orderShipperInfo(o);
  const t1Signed=o.etrn&&o.etrn.tituls&&o.etrn.tituls.t1==='signed';
  const canSignT1=typeof orderHasDriverVehicleAssigned==='function'?orderHasDriverVehicleAssigned(o):true;
  let inner='';
  if(t1Signed){
    inner=`<p><strong>T1 подписан.</strong> Спасибо, ${esc(ship.name||'грузоотправитель')}.</p>`;
  }else if(typeof orderTransportAppSignedForEtrn==='function'&&!orderTransportAppSignedForEtrn(o)){
    inner=`<p class="hint">Заявка № ${esc(o.sequentialNumber||'—')} · ${esc(routeText(o)||'')}</p>
      <p>Сначала заказчик подписывает договор‑заявку — затем здесь откроется подпись T1.</p>`;
  }else if(!canSignT1){
    inner=`<p class="hint">Заявка № ${esc(o.sequentialNumber||'—')} · ${esc(routeText(o)||'')}</p>
      <p>Подпись T1 откроется после назначения водителя и машины.</p>`;
  }else{
    inner=`<p class="hint">Заявка № ${esc(o.sequentialNumber||'—')} · ${esc(routeText(o)||'')}</p>
      <p><strong>${esc(ship.name||'Грузоотправитель')}</strong>, подпишите T1 до выезда водителя (ЭТрН).</p>
      <button type="button" class="primary" id="cust-shipper-etrn-sign">Подписать T1</button>`;
  }
  body.innerHTML=inner;
  overlay.hidden=false;
  const signBtn=$('cust-shipper-etrn-sign');
  if(signBtn){
    signBtn.onclick=()=>{
      if(customerSignEtrnT1Direct(orderId)){
        renderShipperEtrnT1Overlay(orderId, token);
      }
    };
  }
  return true;
}
async function tryInitShipperEtrnT1FromUrl(){
  try{
    const q=new URLSearchParams(location.search||'');
    const orderId=String(q.get('etrn-t1')||'').trim();
    const token=String(q.get('t')||'').trim();
    if(!orderId||!token) return false;
    await ensureOrderLoadedForShipperEtrnT1(orderId);
    return renderShipperEtrnT1Overlay(orderId, token);
  }catch(_){ return false; }
}
function signEtrnTitulsAtLoading(orderId){
  // Автоподпись отключена: T2 ставит перевозчик/водитель на погрузке вручную.
  return false;
}
function signEtrnTitulSandboxAuto(orderId, titulKey, signedBy){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o||!o.etrn||o.etrn.sandbox===false) return false;
  if(o.etrn.tituls&&o.etrn.tituls[titulKey]==='signed') return true;
  return signEtrnTitul(orderId, titulKey, signedBy);
}
function applyEpdWebhook(payload){
  const p=payload||{};
  const extId=String(p.externalId||p.documentId||'').trim();
  if(!extId) return {ok:false, error:'externalId required'};
  const o=(state.orders||[]).find(x=>x.etrn&&String(x.etrn.externalId)===extId);
  if(!o) return {ok:false, error:'order not found'};
  const et=o.etrn;
  if(p.status) et.status=p.status;
  if(p.tituls&&typeof p.tituls==='object') Object.assign(et.tituls, p.tituls);
  if(p.titul&&['t1','t2','t3','t4'].includes(p.titul)) et.tituls[p.titul]=p.titulStatus||'signed';
  if(p.signUrl) et.signUrl=p.signUrl;
  if(p.driverSignUrl) et.driverSignUrl=p.driverSignUrl;
  et.lastWebhookAt=new Date().toISOString();
  refreshEtrnOrderStatus(o);
  upsertOrder(o);
  etrnPersistOrder(o);
  if(typeof logOpsEvent==='function') logOpsEvent('etrn-webhook',`ЭТрН ${extId}`,{ orderId:o.id, payload:p });
  return {ok:true, orderId:o.id};
}
function buildEtrnPrintBody(o){
  const et=o.etrn||{};
  const titRows=['t1','t2','t3','t4'].map(k=>
    `<tr><td>${esc(etrnTitulLabel(k))}</td><td>${esc(etrnTitulStatusLabel((et.tituls||{})[k]))}</td></tr>`
  ).join('');
  const qrNote=typeof drawEtrnQrCanvas==='function'?'Отсканируйте QR — данные для проверки инспектором.':'';
  return `
    <div class="doc-head">
      <div class="brand">АРМАДА</div>
      <h1>Электронная транспортная накладная (ЭТрН)</h1>
      <div class="muted">заказ № ${esc(o.sequentialNumber||'—')} · ${esc(dayOnly(o.vehicleAt||o.createdAt)||'—')}</div>
    </div>
    <p>Оператор ЭПД: <strong>${esc(et.operatorId||'—')}</strong><br>
    ID документа: <strong>${esc(et.externalId||'—')}</strong><br>
    Статус: <strong>${esc(et.status||'draft')}</strong></p>
    <h2>Маршрут и перевозка</h2>
    <p>Маршрут: <strong>${esc(routeText(o)||'—')}</strong><br>
    ${typeof orderDriverDetailLines==='function'?orderDriverDetailLines(o):''}</p>
    <h2>Титулы (подписи)</h2>
    <table><thead><tr><th>Титул</th><th>Статус</th></tr></thead><tbody>${titRows}</tbody></table>
    <div id="etrn-qr-slot" style="margin:16px 0;text-align:center"></div>
    <p class="muted">${esc(qrNote)}</p>
    <p class="muted">Полная юридическая сила — после подключения оператора ЭПД (СБИС, Контур, Диадок).</p>`;
}
function openEtrnPrint(orderId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  if(!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
  if(!o.etrn){ alert('ЭТрН ещё не создан'); return; }
  const title=`ЭТрН · заявка №${o.sequentialNumber||'—'}`;
  const w=window.open('', '_blank');
  if(!w){ alert('Разрешите всплывающие окна'); return; }
  w.document.open();
  w.document.write(typeof orderDocPrintHtml==='function'?orderDocPrintHtml(title, buildEtrnPrintBody(o)):buildEtrnPrintBody(o));
  w.document.close();
  const canvas=drawEtrnQrCanvas(etrnQrPayload(o), 180);
  if(canvas){
    const slot=w.document.getElementById('etrn-qr-slot');
    if(slot) slot.appendChild(canvas);
  }
}
async function fetchEtrnFromApi(orderId){
  if(!API_BASE) return null;
  const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{ Accept:'application/json' };
  const res=await fetch(`${API_BASE}/orders/${encodeURIComponent(orderId)}/etrn`, { headers });
  if(!res.ok) return null;
  const data=await res.json().catch(()=>({}));
  return data.etrn?(data.etrns?{...data.etrn,etrns:data.etrns}:data.etrn):null;
}
function etrnApiOrderNotClosed(data){
  const code=String(data&&data.error||'').trim();
  const hint=String(data&&data.hint||'').trim().toLowerCase();
  return code==='order_not_closed'||hint.includes('only after order close');
}
function etrnApiErrorHint(data, status){
  const code=String(data&&data.error||'').trim();
  const hint=String(data&&data.hint||'').trim();
  if(etrnApiOrderNotClosed(data)){
    return 'ЭТрН нужен в пути (после выезда), а armada-api пока принимает только закрытые заказы — создаём локальный черновик.';
  }
  return hint||code||`HTTP ${status||'?'}`;
}
async function requestCreateEtrn(order){
  const ctx=etrnFleetContext();
  const spaceId=order.spaceId||currentSpaceId();
  const billingPayload={
    order,
    spaceId,
    ...ctx,
    billingSpace:typeof getBillingForSpace==='function'?getBillingForSpace(spaceId):null,
    usage:typeof billingUsageForSpace==='function'?billingUsageForSpace(spaceId):{}
  };
  if(API_BASE){
    const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{ 'Content-Type':'application/json', Accept:'application/json' };
    const res=await fetch(`${API_BASE}/orders/${encodeURIComponent(order.id)}/etrn`, {
      method:'POST',
      headers,
      body:JSON.stringify({ order, spaceId, ...ctx, billingSpace:billingPayload.billingSpace, usage:billingPayload.usage })
    });
    const data=await res.json().catch(()=>({}));
    if(!res.ok){
      if(etrnApiOrderNotClosed(data)){
        if(typeof logOpsEvent==='function'){
          logOpsEvent('etrn-warn','API order_not_closed → локальный черновик',{ orderId:order.id, hint:data.hint||'' });
        }
        return sandboxCreateEtrnLocal(order);
      }
      throw new Error(etrnApiErrorHint(data, res.status));
    }
    return data.etrn?(data.etrns?{...data.etrn,etrns:data.etrns}:data.etrn):null;
  }
  return sandboxCreateEtrnLocal(order);
}
