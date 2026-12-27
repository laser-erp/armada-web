/* «Поделиться» PDF документа заявки: Web Share API с файлом, иначе скачивание. Счета/акты Точки — готовый PDF.
   27.12.2026: готовый PDF берём из предзагрузки (odoc-share-preload.js), чтобы на iOS вызвать navigator.share в жесте. */
function orderDocShareTitle(kind, order){
  const base={application:'Заявка на перевозку',paperTn:'Транспортная накладная',transportApp:'Договор-заявка',act:'Акт выполненных работ'}[kind]||'Документ';
  return `${base}${order&&order.sequentialNumber!=null?` №${order.sequentialNumber}`:''}`;
}
function orderDocShareName(kind, order){ return `${orderDocShareTitle(kind,order)}.pdf`; }
function orderDocShareBtnHtml(kind, orderId){
  const k=String(kind||'application');
  const idAttr=orderId?` data-order-id="${esc(orderId)}"`:'';
  return `<button type="button" class="secondary doc-print-btn doc-share-btn" data-doc-share="${esc(k)}"${idAttr} data-doc-audience="customer">Поделиться</button>`;
}
function invoiceTochkaShareBtnHtml(inv, kind){
  if(!inv||!inv.id) return '';
  const k=kind==='act'?'act':'bill';
  return ` <button type="button" class="secondary admin-invoice-share" data-invoice-id="${esc(inv.id)}" data-kind="${k}">Поделиться</button>`;
}
function orderDocShareHint(text){
  try{
    let el=document.getElementById('order-doc-share-hint');
    if(!el){
      el=document.createElement('div');
      el.id='order-doc-share-hint';
      el.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:#111;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;line-height:1.35;max-width:calc(100vw - 32px);text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.25)';
      document.body.appendChild(el);
    }
    el.textContent=text;
    el.style.display='block';
    clearTimeout(el._hideTimer);
    el._hideTimer=setTimeout(()=>{ el.style.display='none'; }, 4200);
  }catch(_){}
}
function orderDocDownload(blob, filename){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url; a.download=filename; a.rel='noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 60000);
  orderDocShareHint(`Файл «${filename}» скачан — прикрепите его в мессенджере`);
}
/** iPhone/iPad: показать PDF в просмотрщике (окно из жеста, новая вкладка или переход) — оттуда работает «Поделиться». */
function orderDocShareOpenPdf(blob, win){
  const url=URL.createObjectURL(blob);
  let opened=null;
  if(win){ try{ win.location.href=url; opened=win; }catch(_){ opened=null; } }
  if(!opened){ try{ opened=window.open(url, '_blank'); }catch(_){ opened=null; } }
  if(!opened){ try{ window.location.href=url; }catch(_){} }
  orderDocShareHint('Открыт PDF — нажмите «Поделиться»');
  setTimeout(()=>URL.revokeObjectURL(url), 300000);
  return opened?'opened':'navigated';
}
function orderDocShareCloseWin(win){ try{ if(win) win.close(); }catch(_){} }
/** Отказ Web Share/активации: на iPhone открываем PDF, на десктопе скачиваем как раньше. */
function orderDocShareFallback(blob, filename, win){
  if(typeof orderDocShareIsAppleMobile==='function'&&orderDocShareIsAppleMobile()) return orderDocShareOpenPdf(blob, win);
  orderDocShareCloseWin(win);
  orderDocDownload(blob, filename);
  return 'downloaded';
}
/** Отдать PDF в системную шторку «Поделиться»; AbortError — тихо, NotAllowedError/отказ canShare — fallback без alert. */
async function sharePdfBlobAsFile(blob, filename, title, text, viewerWin){
  if(!blob) return null;
  let file=null;
  try{ file=new File([blob], filename, {type:'application/pdf'}); }catch(_){ file=null; }
  if(file&&typeof navigator!=='undefined'&&navigator&&typeof navigator.share==='function'){
    let can=false;
    try{ can=typeof navigator.canShare==='function'&&navigator.canShare({files:[file]}); }catch(_){ can=false; }
    if(can){
      try{
        await navigator.share({files:[file], title:title||filename, text:text||''});
        orderDocShareCloseWin(viewerWin);
        return 'shared';
      }catch(err){
        if(err&&String(err.name||'')==='AbortError'){ orderDocShareCloseWin(viewerWin); return 'aborted'; }
      }
    }
  }
  return orderDocShareFallback(blob, filename, viewerWin);
}
async function fetchOrderDocPdf(orderId, kind, audience){
  if(typeof fetchArmadaApi!=='function') return null;
  const headers=typeof armadaApiJsonHeaders==='function'?Object.assign({}, armadaApiJsonHeaders()):{};
  headers.Accept='application/pdf';
  delete headers['Content-Type'];
  delete headers['content-type'];
  const qs=`kind=${encodeURIComponent(kind)}&audience=${encodeURIComponent(audience||'customer')}`;
  const r=await fetchArmadaApi(`/orders/${encodeURIComponent(orderId)}/doc-file?${qs}`, {headers}, 60000);
  if(!r||!r.ok) return null;
  const type=String(r.headers&&r.headers.get&&r.headers.get('content-type')||'');
  if(type&&type.indexOf('pdf')<0) return null;
  return await r.blob();
}
/** На iOS заранее открыть пустую вкладку (в жесте), чтобы потом показать в ней PDF; на десктопе — не нужно. */
function orderDocSharePreopenWin(){
  if(typeof orderDocShareIsAppleMobile!=='function'||!orderDocShareIsAppleMobile()) return null;
  try{ return window.open('', '_blank'); }catch(_){ return null; }
}
async function shareOrderDocPdf(orderId, kind, audience){
  const order=(typeof state!=='undefined'&&state.orders||[]).find(o=>o&&o.id===orderId)||null;
  const filename=orderDocShareName(kind, order);
  const title=orderDocShareTitle(kind, order);
  const cached=typeof orderDocShareCachedPdf==='function'?orderDocShareCachedPdf(orderId, kind):null;
  if(cached) return sharePdfBlobAsFile(cached, filename, title, 'Документ из Армады');
  const win=orderDocSharePreopenWin();
  try{
    const blob=await fetchOrderDocPdf(orderId, kind, audience||'customer');
    if(!blob){ orderDocShareCloseWin(win); orderDocShareHint('PDF не получен — проверьте подключение'); return null; }
    if(typeof orderDocShareCachePdf==='function') orderDocShareCachePdf(orderId, kind, blob);
    return await sharePdfBlobAsFile(blob, filename, title, 'Документ из Армады', win);
  }catch(_){ orderDocShareCloseWin(win); orderDocShareHint('Не удалось поделиться документом'); return null; }
}
async function shareTochkaInvoicePdf(inv, kind){
  if(!inv) return null;
  const k=kind==='act'?'act':'bill';
  const filename=`${k==='act'?'Акт':'Счёт'}${inv.number?` №${inv.number}`:''}.pdf`;
  const title=k==='act'?'Акт выполненных работ':'Счёт на оплату';
  const cached=typeof orderDocShareCachedPdf==='function'?orderDocShareCachedPdf(inv.id, k):null;
  if(cached) return sharePdfBlobAsFile(cached, filename, title, 'Документ из Армады');
  const win=orderDocSharePreopenWin();
  try{
    const blob=typeof customerInvoiceTochkaPdfBlob==='function'?await customerInvoiceTochkaPdfBlob(inv, k):null;
    if(!blob){ orderDocShareCloseWin(win); orderDocShareHint('PDF из Точки не получен'); return null; }
    if(typeof orderDocShareCachePdf==='function') orderDocShareCachePdf(inv.id, k, blob);
    return await sharePdfBlobAsFile(blob, filename, title, 'Документ из Армады', win);
  }catch(_){ orderDocShareCloseWin(win); orderDocShareHint('Не удалось поделиться документом'); return null; }
}
try{
  document.addEventListener('click', e=>{
    const btn=e.target&&e.target.closest?e.target.closest('[data-doc-share]'):null;
    if(!btn) return;
    const orderId=btn.getAttribute('data-order-id');
    if(!orderId) return;
    e.preventDefault();
    if(typeof shareOrderDocPdf==='function') shareOrderDocPdf(orderId, btn.getAttribute('data-doc-share'), btn.getAttribute('data-doc-audience')||'customer');
  });
}catch(_){}
