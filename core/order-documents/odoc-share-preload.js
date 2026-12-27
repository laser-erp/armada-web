/* Предзагрузка PDF для «Поделиться» (27.12.2026): iOS отдаёт системную шторку только в жесте
   пользователя, поэтому готовый PDF держим в памяти (ключ «id|kind») и греем при рендере/касании. */
var orderDocSharePdfCache=new Map();
var orderDocSharePdfLoading=new Map();
function orderDocShareIsAppleMobile(){
  try{
    const nav=(typeof navigator!=='undefined'&&navigator)?navigator:null;
    if(!nav) return false;
    const ua=String(nav.userAgent||'');
    if(/iPhone|iPad|iPod/i.test(ua)) return true;
    return String(nav.platform||'')==='MacIntel'&&Number(nav.maxTouchPoints)>1;
  }catch(_){ return false; }
}
function orderDocShareCacheKey(id, kind){ return `${String(id||'')}|${String(kind||'')}`; }
function orderDocShareCachedPdf(id, kind){
  try{ return orderDocSharePdfCache.get(orderDocShareCacheKey(id,kind))||null; }catch(_){ return null; }
}
function orderDocShareCachePdf(id, kind, blob){
  try{ if(blob) orderDocSharePdfCache.set(orderDocShareCacheKey(id,kind), blob); }catch(_){}
}
function orderDocShareLoadPdf(id, kind, loader){
  const key=orderDocShareCacheKey(id,kind);
  if(orderDocSharePdfCache.has(key)) return Promise.resolve(orderDocSharePdfCache.get(key));
  if(orderDocSharePdfLoading.has(key)) return orderDocSharePdfLoading.get(key);
  let p=null;
  try{ p=Promise.resolve().then(loader).then(blob=>{ if(blob) orderDocShareCachePdf(id,kind,blob); return blob||null; }); }
  catch(_){ return Promise.resolve(null); }
  p=p.catch(()=>null).finally(()=>{ orderDocSharePdfLoading.delete(key); });
  orderDocSharePdfLoading.set(key,p);
  return p;
}
function preloadOrderDocPdf(orderId, kind, audience){
  if(!orderId) return Promise.resolve(null);
  return orderDocShareLoadPdf(orderId, kind, ()=>(typeof fetchOrderDocPdf==='function'?fetchOrderDocPdf(orderId, kind, audience||'customer'):null));
}
function preloadTochkaInvoicePdf(inv, kind){
  if(!inv||!inv.id) return Promise.resolve(null);
  const k=kind==='act'?'act':'bill';
  return orderDocShareLoadPdf(inv.id, k, ()=>(typeof customerInvoiceTochkaPdfBlob==='function'?customerInvoiceTochkaPdfBlob(inv,k):null));
}
function preloadShareButtons(){
  try{
    document.querySelectorAll('[data-doc-share][data-order-id]').forEach(btn=>{
      preloadOrderDocPdf(btn.getAttribute('data-order-id'), btn.getAttribute('data-doc-share')||'application', btn.getAttribute('data-doc-audience')||'customer');
    });
    document.querySelectorAll('.admin-invoice-share[data-invoice-id]').forEach(btn=>{
      if(typeof findInvoiceById==='function'){
        preloadTochkaInvoicePdf(findInvoiceById(btn.getAttribute('data-invoice-id')), btn.getAttribute('data-kind')==='act'?'act':'bill');
      }
    });
  }catch(_){}
}
function preloadShareButtonElement(btn){
  if(!btn) return;
  try{
    if(btn.hasAttribute('data-doc-share')){
      preloadOrderDocPdf(btn.getAttribute('data-order-id'), btn.getAttribute('data-doc-share')||'application', btn.getAttribute('data-doc-audience')||'customer');
      return;
    }
    if(btn.classList&&btn.classList.contains('admin-invoice-share')&&typeof findInvoiceById==='function'){
      preloadTochkaInvoicePdf(findInvoiceById(btn.getAttribute('data-invoice-id')), btn.getAttribute('data-kind')==='act'?'act':'bill');
    }
  }catch(_){}
}
function preloadShareButtonFromEvent(e){
  try{
    const t=e&&e.target;
    if(t&&t.closest) preloadShareButtonElement(t.closest('[data-doc-share][data-order-id],.admin-invoice-share[data-invoice-id]'));
  }catch(_){}
}
try{
  let preloadTimer=null;
  const schedulePreload=()=>{
    if(preloadTimer) return;
    preloadTimer=setTimeout(()=>{ preloadTimer=null; preloadShareButtons(); }, 150);
  };
  const startPreload=()=>{
    preloadShareButtons();
    if(typeof MutationObserver==='function'){
      try{
        new MutationObserver(schedulePreload).observe(document.body||document.documentElement,{childList:true,subtree:true});
      }catch(_){}
    }
  };
  document.addEventListener('pointerdown', preloadShareButtonFromEvent, {passive:true});
  document.addEventListener('touchstart', preloadShareButtonFromEvent, {passive:true});
  if(document.body) startPreload();
  else document.addEventListener('DOMContentLoaded', startPreload, {once:true});
}catch(_){}
