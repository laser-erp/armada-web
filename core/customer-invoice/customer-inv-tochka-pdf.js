/* PDF счёта/акта из Точки: если документ создан в Точке — открываем её файл, локальная форма — запасной вариант. */
function customerInvoiceTochkaPdfUrl(inv, kind){
  const sid=String(inv.spaceId||(typeof currentSpaceId==='function'?currentSpaceId():'')||'').trim();
  return `/finance/tochka/doc-file?spaceId=${encodeURIComponent(sid)}&invoiceId=${encodeURIComponent(inv.id)}&kind=${kind}`;
}
async function customerInvoiceTochkaPdfBlob(inv, kind){
  if(!inv||!inv.id) return null;
  if(kind==='act'?!inv.tochkaActId:!inv.tochkaBillId) return null;
  if(typeof fetchArmadaApi!=='function') return null;
  try{
    const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{};
    const r=await fetchArmadaApi(customerInvoiceTochkaPdfUrl(inv,kind),{headers},60000);
    if(!r.ok) return null;
    const type=String(r.headers&&r.headers.get&&r.headers.get('content-type')||'');
    if(type&&type.indexOf('pdf')<0) return null;
    return await r.blob();
  }catch(_){ return null; }
}
function customerInvoiceShowBlob(blob, win, filename){
  if(!blob) return false;
  const url=URL.createObjectURL(blob);
  if(win){ try{ win.location.href=url; }catch(_){ return false; } }
  else{
    const a=document.createElement('a'); a.href=url; a.download=filename||'document.pdf'; a.rel='noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return true;
}
function openCustomerInvoiceTochkaPdf(inv, kind){
  if(!inv) return;
  const w=window.open('', '_blank');
  customerInvoiceTochkaPdfBlob(inv, kind).then(blob=>{
    if(blob&&customerInvoiceShowBlob(blob, w, `${kind==='act'?'akt':'schet'}-${inv.number||inv.id}.pdf`)) return;
    if(kind==='bill'){ openCustomerInvoiceLocal(inv, (state.orders||[]).find(o=>o.id===inv.orderId)||{}, w); return; }
    try{ if(w) w.close(); }catch(_){}
    alert('PDF акта из Точки не получен');
  });
}
