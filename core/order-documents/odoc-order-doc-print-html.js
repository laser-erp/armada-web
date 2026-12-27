/* Функции из order-documents.js (orderDocPrintHtml, openPrintHtml, refreshOrderDocRow, printOrderDoc …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function orderDocPrintHtml(title, bodyHtml){
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8" />
<title>${esc(title)}</title>
<style>
  @page{size:A4;margin:16mm}
  body{font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111;font-size:12.5px;line-height:1.45;margin:0;padding:0}
  .sheet{max-width:180mm;margin:0 auto;padding:8mm 4mm}
  .doc-head{margin-bottom:14px;padding-bottom:10px;border-bottom:2px solid #EF4444}
  .brand{font-weight:700;letter-spacing:.14em;font-size:13px;color:#EF4444;margin-bottom:4px}
  h1{margin:0 0 4px;font-size:18px;line-height:1.2}
  h2{margin:16px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#444}
  p{margin:0 0 8px}
  .muted{color:#666;font-size:11.5px}
  .party{margin:0 0 8px;padding:8px 10px;border:1px solid #e5e7eb;border-radius:6px}
  table{width:100%;border-collapse:collapse;margin:6px 0 10px}
  th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:left;vertical-align:top}
  th{background:#f3f4f6;font-size:11px}
  .sign{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:28px}
  .sign div{padding-top:18px;border-top:1px solid #111}
  .toolbar{display:flex;gap:8px;margin:0 0 12px;position:sticky;top:0;background:#fff;padding:8px 0}
  .toolbar button,.print-toolbar button{border:0;border-radius:8px;padding:10px 14px;font-weight:700;cursor:pointer;background:#EF4444;color:#fff}
  .toolbar button.secondary,.print-toolbar button.secondary{background:#f3f4f6;color:#111}
  .print-toolbar{display:flex;gap:8px;margin:0 0 12px;position:sticky;top:0;background:#fff;padding:8px 0;z-index:2}
  @media print{.toolbar,.print-toolbar{display:none!important}.sheet{padding:0}}
</style></head><body>
<div class="sheet">
  ${typeof printWindowToolbarHtml==='function'?printWindowToolbarHtml('Печать'):''}
  ${bodyHtml}
</div>
</body></html>`;
}
function openPrintHtml(title, bodyHtml){
  if(typeof openPrintDocumentHtml==='function'){
    openPrintDocumentHtml(orderDocPrintHtml(title, bodyHtml));
    return;
  }
  const w=window.open('', '_blank');
  if(!w){ alert('Разрешите всплывающие окна, чтобы печатать документ'); return; }
  w.document.open();
  w.document.write(orderDocPrintHtml(title, bodyHtml));
  w.document.close();
  if(typeof wirePrintWindowControls==='function') wirePrintWindowControls(w);
}
function refreshOrderDocRow(orderId, kind){
  const o=state.orders.find(x=>x.id===orderId); if(!o) return;
  ensureOrderDocs(o);
  if(typeof refreshOrderDocsTile==='function') refreshOrderDocsTile(orderId);
  const st=o.docs[kind].status||'draft';
  const row=document.querySelector(`#detail-form .doc-row[data-doc-kind="${kind}"]`);
  if(!row) return;
  const sel=row.querySelector('[data-doc-status]');
  if(sel && sel.value!==st) sel.value=st;
  const kindMeta=DOC_KINDS.find(k=>k.id===kind);
  const meta=row.querySelector('.doc-meta');
  if(meta && kindMeta){
    const updated=o.docs[kind].updatedAt?` · ${dateTime(o.docs[kind].updatedAt)}`:'';
    meta.textContent=`${kindMeta.hint}${updated}`;
  }
}
function printOrderDoc(orderId, kind, audience){
  const o=state.orders.find(x=>x.id===orderId); if(!o) return;
  if(kind==='paperTn'&&typeof billingCanUseTnPrint==='function'){
    const sid=(typeof orderSpaceId==='function'?orderSpaceId(o):null)||o.spaceId||null;
    const g=billingCanUseTnPrint(sid);
    if(!g.ok){ alert(g.message); return; }
  }
  ensureOrderDocs(o);
  if(!o.docs[kind]) return;
  if(o.docs[kind].status==='draft'){
    o.docs[kind].status='ready';
    o.docs[kind].updatedAt=new Date().toISOString();
    bumpDataEpoch('doc-ready');
    upsertOrder(o);
    refreshOrderDocRow(orderId, kind);
  }
  // Акт: реквизиты сторон фиксирует сервер при закрытии заявки (Евгений 28.10 «в момент формирования»); здесь — только для заявок, закрытых до этого
  if(kind==='act'&&typeof looksClosedOrder==='function'&&looksClosedOrder(o)&&!o.docs.act.parties){
    const execId=o.executorType==='partner'?o.carrierCompanyId:o.ownCompanyId;
    const pick=(p)=>p?{ name:p.name||'', inn:p.inn||'', kpp:p.kpp||'', ogrn:p.ogrn||'', address:p.address||'', bank:p.bank?{...p.bank}:null }:null;
    o.docs.act.parties={ executor:pick(resolveParty(execId, o.executorType==='partner'?o.carrierName:o.ownCompanyName, o.spaceId)),
      customer:pick(resolveParty(o.customerId, o.customer, o.spaceId)), at:new Date().toISOString() };
    upsertOrder(o);
    if(typeof persistAdminOrderImmediate==='function'&&typeof currentAdmin!=='undefined'&&currentAdmin) persistAdminOrderImmediate(o.id, { isNew:false }).catch(()=>{});
  }
  const aud=audience==='carrier'?'carrier':'customer';
  const baseTitle=(DOC_KINDS.find(k=>k.id===kind)||{}).title||'Документ';
  const title=`${baseTitle}${kind==='transportApp'&&aud==='carrier'?' (перевозчик)':''} · заявка №${o.sequentialNumber}`;
  openPrintHtml(title, buildOrderDocBody(kind, o, {audience:aud}));
}
function setOrderDocStatus(orderId, kind, status){
  const o=state.orders.find(x=>x.id===orderId); if(!o) return;
  ensureOrderDocs(o);
  if(!DOC_STATUSES.some(s=>s.id===status)) return;
  o.docs[kind].status=status;
  o.docs[kind].updatedAt=new Date().toISOString();
  bumpDataEpoch('doc-status');
  upsertOrder(o);
  refreshOrderDocRow(orderId, kind);
}
function orderDocsSectionHtml(o){
  ensureOrderDocs(o);
  const sid=(typeof orderSpaceId==='function'?orderSpaceId(o):null)||o.spaceId||null;
  const tnPrintOk=typeof billingCanUseTnPrint!=='function'||billingCanUseTnPrint(sid).ok;
  const rows=DOC_KINDS.map(k=>{
    const st=o.docs[k.id].status||'draft';
    const updated=o.docs[k.id].updatedAt?` · ${dateTime(o.docs[k.id].updatedAt)}`:'';
    const opts=DOC_STATUSES.map(s=>`<option value="${s.id}" ${s.id===st?'selected':''}>${esc(s.label)}</option>`).join('');
    const tnOk=k.id!=='paperTn'||tnPrintOk;
    const printBtns=!tnOk?'':(k.id==='transportApp'
      ?`<button type="button" class="secondary doc-print-btn" data-doc-print="transportApp" data-doc-audience="customer">Заказчик</button>
            <button type="button" class="secondary doc-print-btn" data-doc-print="transportApp" data-doc-audience="carrier">Перевозчик</button>${typeof orderDocShareBtnHtml==='function'?orderDocShareBtnHtml('transportApp', o.id):''}`
      :`<button type="button" class="secondary doc-print-btn" data-doc-print="${esc(k.id)}">Печать</button>${typeof orderDocShareBtnHtml==='function'?orderDocShareBtnHtml(k.id, o.id):''}`);
    return `<div class="doc-row doc-row--compact" data-doc-kind="${esc(k.id)}">
      <div class="doc-row-line">
        <span class="doc-name">${esc(k.title)}</span>
        <select class="doc-status-select doc-status ${esc(st)}" data-doc-status="${esc(k.id)}" aria-label="Статус: ${esc(k.title)}">${opts}</select>
        <span class="doc-row-print">${printBtns}</span>
      </div>
      <div class="doc-meta">${esc(k.hint)}${esc(updated)}</div>
    </div>`;
  }).join('');
  const modeHint=(typeof orderTransportDocMode==='function'&&orderTransportDocMode(o)==='paper_tn')
    ?'<p class="form-section-hint">Водитель выбрал <strong>бумажную ТН</strong> — печать бланка ниже (логист дополняет грузоотправителя и груз в карточке).</p>'
    :'';
  return `<section class="form-section" id="order-docs-section">
    <h2 class="form-section-title">Документы</h2>
    <p class="form-section-hint">Печать или PDF через диалог браузера. Статус сохраняется в заявке.</p>
    ${modeHint}
    <div class="docs-list">${rows}</div>
  </section>`;
}
function wireOrderDocs(orderId){
  document.querySelectorAll('#detail-form [data-doc-print]').forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      printOrderDoc(orderId, btn.getAttribute('data-doc-print'), btn.getAttribute('data-doc-audience')||'customer');
    };
  });
  document.querySelectorAll('#detail-form [data-doc-status]').forEach(sel=>{
    sel.onchange=()=>{
      setOrderDocStatus(orderId, sel.getAttribute('data-doc-status'), sel.value);
    };
  });
}

/** Рамочный договор на перевозку с заказчиком */
function normalizeFrameworkContract(raw){
  const fc=raw&&typeof raw==='object'?raw:{};
  let status=fc.status||'none';
  if(raw===true || fc.signed===true) status='signed';
  if(status!=='none'&&status!=='pending'&&status!=='pending_sign'&&status!=='signed') status='none';
  const signMethod=fc.signMethod==='paper'||fc.signMethod==='edo'?fc.signMethod:null;
  return {
    status,
    carrierId:fc.carrierId||null,
    carrierName:String(fc.carrierName||'').trim(),
    sentAt:fc.sentAt||null,
    signedAt:fc.signedAt||null,
    signedBy:String(fc.signedBy||'').trim(),
    signMethod,
    documentGeneratedAt:fc.documentGeneratedAt||null,
    ourSignedAt:fc.ourSignedAt||null,
    ourSignedBy:String(fc.ourSignedBy||'').trim(),
    partnerSignedAt:fc.partnerSignedAt||null,
    partnerSignedBy:String(fc.partnerSignedBy||'').trim(),
    edoOperator:fc.edoOperator||null
  };
}
function syncFrameworkContractSignedState(fc){
  const n=normalizeFrameworkContract(fc);
  if(n.ourSignedAt&&n.partnerSignedAt){
    n.status='signed';
    n.signMethod=n.signMethod||'paper';
    n.signedAt=n.signedAt||n.partnerSignedAt||n.ourSignedAt;
    n.signedBy=[n.ourSignedBy,n.partnerSignedBy].filter(Boolean).join(' / ');
  } else if(n.ourSignedAt||n.partnerSignedAt){
    n.status='pending_sign';
  }
  return n;
}
function frameworkContractStatusLabel(co){
  const st=typeof customerFrameworkContractStatus==='function'?customerFrameworkContractStatus(co):'none';
  const fc=normalizeFrameworkContract(co&&co.frameworkContract);
  if(st==='signed'){
    return fc.signMethod==='edo'?'Подписан (ЭДО)':fc.signMethod==='paper'?'Подписан (бумага)':'Подписан';
  }
  if(fc.ourSignedAt&&!fc.partnerSignedAt) return 'Ожидает подписи заказчика';
  if(!fc.ourSignedAt&&fc.partnerSignedAt) return 'Ожидает нашей подписи';
  if(fc.status==='pending'||fc.status==='pending_sign') return 'PDF готов · ожидает подписи';
  if(fc.documentGeneratedAt) return 'PDF сформирован';
  return 'Не оформлен';
}
