/* Функции из order-documents.js (adminOrdersForDocs, buildAdminOrderDocBundleBody, downloadAllAdminOrderDocs, openAdminOrderDocument …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */

function adminOrdersForDocs(opts){
  opts=opts||{};
  const sid=opts.spaceId||null;
  const superAll=!!opts.superAll;
  const roleFilter=opts.roleFilter||'all';
  const firmFilter=opts.firmFilter||'all';
  const search=String(opts.search||'').trim().toLowerCase();
  const roleSpace=superAll&&(firmFilter&&firmFilter!=='all')?firmFilter:sid;
  return (state.orders||[]).filter(o=>{
    if(!adminOrderVisibleForDocs(o, {superAll, firmFilter})) return false;
    const role=orderDocRoleForSpace(o, roleSpace||(o.partnerSpaceId||o.spaceId));
    if(roleFilter==='carrier' && role!=='carrier') return false;
    if(roleFilter==='customer' && role!=='customer') return false;
    if(search){
      const hay=[o.customer,o.ownCompanyName,o.carrierCompanyName,String(o.sequentialNumber),(o.ezz&&o.ezz.number)?String(o.ezz.number):'',routeText(o)].join(' ').toLowerCase();
      if(!hay.includes(search)) return false;
    }
    return true;
  }).sort((a,b)=>{
    const ta=new Date(b.createdAt||0).getTime();
    const tb=new Date(a.createdAt||0).getTime();
    return ta-tb;
  });
}
function buildAdminOrderDocBundleBody(o){
  if(!o) return '';
  const parts=[];
  adminOrderDocItems().forEach(kind=>{
    const st=customerOrderDocStatus(kind.id, o);
    if(!st.available) return;
    let body='';
    if(kind.id==='invoice'){
      let inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(o.id):null;
      if(!inv && typeof createCustomerInvoiceForOrder==='function'
        && typeof orderReadyForCustomerInvoice==='function'&&orderReadyForCustomerInvoice(o)){
        const co=findCompanyById(o.customerId);
        inv=createCustomerInvoiceForOrder(o, co, typeof invoiceCarrierCompanyForOrder==='function'?invoiceCarrierCompanyForOrder(o):findCompanyById(o.ownCompanyId));
      }
      if(inv && typeof customerInvoiceDocBody==='function') body=customerInvoiceDocBody(inv);
    } else if(kind.id==='framework'){
      const co=findCompanyById(o.customerId);
      const carrier=findCompanyById(o.ownCompanyId)||(typeof carrierOwnCompanyForSpace==='function'?carrierOwnCompanyForSpace(o.spaceId):null);
      if(co) body=buildFrameworkContractBody(co, carrier);
    } else if(kind.id==='etrn'){
      if(typeof buildEtrnPrintBody==='function') body=buildEtrnPrintBody(o);
    } else {
      body=buildOrderDocBody(kind.id, o);
    }
    if(body){
      parts.push(`<section class="bundle-section"><h2 style="page-break-before:${parts.length?'always':'auto'};margin:0 0 12px;font-size:16px">${esc(kind.title)}</h2>${body}</section>`);
    }
  });
  return parts.join('\n');
}
function downloadAllAdminOrderDocs(orderId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  const body=buildAdminOrderDocBundleBody(o);
  if(!body){ alert('Пока нет готовых документов по этой заявке'); return; }
  if(typeof openPrintHtml==='function'){
    openPrintHtml(`Пакет документов · заявка №${o.sequentialNumber||'—'}`, body);
  }
}
function openAdminOrderDocument(orderId, kind){
  if(typeof openCustomerOrderDocument==='function') openCustomerOrderDocument(orderId, kind);
}
function wireCustomerFrameworkContractBanner(customerCo, carrierCo){
  const preview=$('cust-contract-preview');
  const agree=$('cust-contract-agree');
  const signBtn=$('cust-contract-sign');
  if(preview) preview.onclick=()=>openFrameworkContractPrint(customerCo, carrierCo);
  if(agree&&signBtn){
    agree.onchange=()=>{ signBtn.disabled=!agree.checked; };
    signBtn.onclick=()=>{
      if(!agree.checked) return;
      const name=(currentCustomer&&currentCustomer.name)||customerCo.name||'';
      if(signCustomerFrameworkContract(customerCo.id, name)){
        const banner=$('cust-contract-banner');
        if(banner) banner.remove();
        renderCustomerPortal();
      }
    };
  }
}
