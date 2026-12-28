/* Функции из customer-invoice.js (customerInvoicesForPortal, pruneInvoicesForDeletedOrders, orderDriverNotDepartedForInvoice, orderCarrierAssignedForInvoice …) — перенесено без изменений, фаза 7.4. Грузится ДО customer-invoice.js. */
function customerInvoicesForPortal(customerId){
  if(!customerId) return [];
  const dead=typeof deletedOrderIdSet==='function'?deletedOrderIdSet():new Set();
  const liveOrderIds=new Set((state.orders||[]).filter(o=>o&&o.customerId===customerId).map(o=>o.id));
  return ensureInvoicesRoot()
    .filter(x=>{
      if(x.deletedAt) return false;
      if(x.orderId&&dead.has(x.orderId)) return false;
      if(x.orderId&&!liveOrderIds.has(x.orderId)) return false;
      if(typeof invoiceIsIssuedForCustomer==='function'&&!invoiceIsIssuedForCustomer(x)) return false;
      if(x.customerId===customerId) return true;
      if(x.orderId){
        const o=(state.orders||[]).find(or=>or&&or.id===x.orderId);
        if(o&&o.customerId===customerId) return true;
      }
      return false;
    })
    .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
}
function pruneInvoicesForDeletedOrders(){
  const dead=typeof deletedOrderIdSet==='function'?deletedOrderIdSet():new Set();
  if(!Array.isArray(state.invoices)||!state.invoices.length) return false;
  const before=state.invoices.length;
  state.invoices=state.invoices.filter(inv=>inv && inv.orderId && !inv.deletedAt && !dead.has(inv.orderId));
  return state.invoices.length!==before;
}
/** Водитель ещё не выехал (до пути на погрузку / погрузки). */
function orderDriverNotDepartedForInvoice(o){
  if(!o) return false;
  if(o.departOdometer!=null||o.startOdometer!=null) return false;
  if(o.departAt) return false;
  return true;
}
function orderCarrierAssignedForInvoice(o){
  if(!o) return false;
  return !!(String(o.ownCompanyId||o.carrierCompanyId||'').trim());
}
function orderTransportAppReadyForInvoice(o){
  if(!o) return false;
  if(typeof orderTransportAppSignedForEtrn==='function') return orderTransportAppSignedForEtrn(o);
  if(o.transportApp&&o.transportApp.signedAt) return true;
  const st=o.docs&&o.docs.transportApp&&o.docs.transportApp.status;
  return st==='signed'||st==='ready';
}
/** Условия автоматического / ручного счёта заказчику (пакет 11). */
function orderReadyForCustomerInvoice(o){
  if(!o||o.cancelledAt||(typeof looksClosedOrder==='function'&&looksClosedOrder(o))) return false;
  if(!orderCarrierAssignedForInvoice(o)) return false;
  if(typeof orderHasDriverVehicleAssigned==='function'&&!orderHasDriverVehicleAssigned(o)) return false;
  if(!orderTransportAppReadyForInvoice(o)) return false;
  if(!orderDriverNotDepartedForInvoice(o)) return false;
  return true;
}
function invoiceCarrierCompanyForOrder(o){
  if(!o) return null;
  return (typeof findCompanyById==='function'?findCompanyById(o.ownCompanyId):null)
    ||(typeof findCompanyById==='function'?findCompanyById(o.carrierCompanyId):null)
    ||(typeof carrierOwnCompanyForSpace==='function'?carrierOwnCompanyForSpace(o.spaceId):null);
}
function tryAutoCreateCustomerInvoiceForOrder(o){
  if(!o||!o.id||!orderReadyForCustomerInvoice(o)) return null;
  const existing=findInvoiceByOrderId(o.id);
  if(existing) return existing;
  const co=typeof findCompanyById==='function'?findCompanyById(o.customerId):null;
  const inv=createCustomerInvoiceForOrder(o, co, invoiceCarrierCompanyForOrder(o));
  if(inv&&typeof persist==='function') persist();
  return inv;
}
function createCustomerInvoiceForOrder(order, customerCo, carrierCo){
  if(!order||!order.id) return null;
  const existing=findInvoiceByOrderId(order.id);
  if(existing) return existing;
  const amount=invoiceAmountForOrder(order);
  const inv={
    id:uuid(),
    number:`${order.sequentialNumber||'—'}`,
    orderId:order.id,
    orderSeq:order.sequentialNumber||null,
    customerId:order.customerId||customerCo&&customerCo.id||null,
    customerName:order.customer||customerCo&&customerCo.name||'',
    spaceId:order.spaceId||null,
    carrierId:order.ownCompanyId||carrierCo&&carrierCo.id||null,
    carrierName:order.ownCompanyName||carrierCo&&carrierCo.name||'',
    amount,
    pricePending:!!order.pricePending,
    route:typeof routeText==='function'?routeText(order):'',
    invoiceDate:orderInvoiceDateIso(order),
    createdAt:new Date().toISOString()
  };
  inv.parties=invoicePartiesSnapshot(inv.customerId, inv.customerName, inv.carrierId, inv.carrierName);
  ensureInvoicesRoot().push(inv);
  bumpDataEpoch('customer-invoice');
  return inv;
}
/** Счёт по форме 1С (Евгений 28.10): реквизиты, таблица услуг, НДС, сумма прописью. Без doc-forms-1c.js — прежний вид. */
function invoiceForm1cHtml(invoice, order, carrier, customer, amount, sup){
  const party=(co, fallbackName)=>{
    if(typeof resolveParty==='function') return resolveParty(co&&co.id, co&&co.name||fallbackName, null);
    return { name:(co&&co.name)||fallbackName||'—', inn:co&&co.inn||'', kpp:co&&co.kpp||'', address:co&&co.address||'', bank:companyBankDetails(co) };
  };
  // выставленный счёт — с реквизитами на момент выставления (если сохранены)
  const snap=invoice.parties||null;
  const supplier=snap&&snap.supplier?snap.supplier:party(carrier, invoice.carrierName);
  if(!supplier.bank) supplier.bank=companyBankDetails(carrier);
  const buyer=snap&&snap.buyer?snap.buyer:party(customer, invoice.customerName);
  const seq=invoice.orderSeq||order.sequentialNumber||invoice.number;
  const date=invoice.invoiceDate?orderDocDateRu(invoice.invoiceDate):(typeof formatRuDate==='function'?formatRuDate(invoice.createdAt):String(invoice.createdAt||'').slice(0,10).split('-').reverse().join('.'));
  const route=invoice.route||(typeof routeText==='function'?routeText(order):'');
  const name=sup?`Доплата за транспортные услуги по факту рейса, заявка № ${seq}`:`Транспортные услуги по заявке № ${seq}${route?`: ${route}`:''}`;
  if(typeof form1cInvoiceBody!=='function'){
    return `<h1>${sup?'Счёт на доплату':'Счёт на оплату'} №${esc(invoice.number)}</h1><p class="sum">К оплате: ${esc(fmt(amount))} ₽</p>`;
  }
  return form1cInvoiceBody({
    title:sup?'Счёт на доплату':'Счёт на оплату', number:invoice.number, date,
    supplier, buyer, basis:`Договор‑заявка на перевозку № ${seq}`,
    rows:[{ name, qty:1, unit:'усл.', price:amount }],
    vatPayer:typeof orderVatPayerForDocs==='function'?orderVatPayerForDocs(order, carrier):(typeof companyVatPayer==='function'?companyVatPayer(carrier):'none'),
  });
}
function customerInvoiceHtml(invoice){
  const order=(state.orders||[]).find(o=>o.id===invoice.orderId)||{};
  const carrier=findCompanyById(invoice.carrierId||order.ownCompanyId)||null;
  const customer=findCompanyById(invoice.customerId||order.customerId)||null;
  const amount=invoice.amount||invoiceAmountForOrder(order);
  const ready=typeof invoiceReadyForCustomer==='function'?invoiceReadyForCustomer(order, invoice):amount>0;
  const bank=companyBankDetails(carrier);
  const qr=ready?invoiceQrPayload(carrier||{}, order, amount, invoice):{text:'', kind:''};
  const qrCanvas=ready&&qr.text?drawInvoiceQrCanvas(qr.text, 200):null;
  const qrDataUrl=qrCanvas?qrCanvas.toDataURL('image/png'):'';
  const amtLine=amount>0?`${fmt(amount)} ₽`:(invoice.pricePending||order.pricePending?'уточняется перевозчиком':'—');
  const bankLines=[
    bank.bankName?`Банк: ${esc(bank.bankName)}`:null,
    bank.bankBik?`БИК: ${esc(bank.bankBik)}`:null,
    bank.bankAccount?`Р/с: ${esc(bank.bankAccount)}`:null,
    bank.bankCorrAccount?`К/с: ${esc(bank.bankCorrAccount)}`:null
  ].filter(Boolean).join('<br>');
  const qrBlock=ready
    ?`<div class="qr-wrap">
    ${qrDataUrl?`<img src="${qrDataUrl}" alt="QR для оплаты"/>`:'<p>QR недоступен</p>'}
    <p class="hint">${qr.kind==='sbp'?'QR по стандарту СБП (ST00012) — отсканируйте в приложении банка.':'QR с реквизитами платежа.'}</p>
  </div>`
    :'<p class="hint">QR для оплаты появится после согласования цены.</p>';
  const sup=isSupplementCustomerInvoice(invoice);
  const docTitle=sup?`Счёт на доплату №${esc(invoice.number)}`:`Счёт на оплату №${esc(invoice.number)}`;
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"/>
<title>${docTitle}</title>
<style>
  body{font:14px/1.45 system-ui,sans-serif;color:#111;max-width:720px;margin:24px auto;padding:0 16px}
  h1{font-size:1.25rem;margin:0 0 4px}
  .meta{color:#64748b;font-size:.85rem;margin-bottom:16px}
  table{width:100%;border-collapse:collapse;margin:12px 0}
  th,td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left;vertical-align:top}
  th{background:#f8fafc;width:38%}
  .sum{font-size:1.15rem;font-weight:800;margin:12px 0}
  .qr-wrap{text-align:center;margin:20px 0;padding:16px;border:1px solid #e2e8f0;border-radius:12px}
  .qr-wrap img{width:200px;height:200px}
  .hint{font-size:.78rem;color:#64748b;margin-top:8px}
  @media print{body{margin:0} .noprint{display:none}}
</style></head><body>
  ${invoiceForm1cHtml(invoice, order, carrier, customer, amount, sup)}
  ${qrBlock}
  <p class="noprint hint"><button onclick="window.print()">Печать / PDF</button></p>
  </body></html>`;
}
function customerInvoiceBlobUrl(invoiceId){
  const inv=findInvoiceById(invoiceId);
  if(!inv) return null;
  const html=customerInvoiceHtml(inv);
  const blob=new Blob([html], {type:'text/html;charset=utf-8'});
  return {url:URL.createObjectURL(blob), inv};
}
function downloadCustomerInvoice(invoiceId){
  const pack=customerInvoiceBlobUrl(invoiceId);
  if(!pack){ alert('Счёт не найден'); return; }
  const a=document.createElement('a');
  a.href=pack.url;
  a.download=`schet-${pack.inv.number||pack.inv.id}.html`;
  a.rel='noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(pack.url), 5000);
}
function ensureCustomerInvoiceForOrder(orderId){
  if(!orderId) return null;
  const existing=findInvoiceByOrderId(orderId);
  if(existing) return existing;
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o||!orderReadyForCustomerInvoice(o)) return null;
  const co=typeof findCompanyById==='function'?findCompanyById(o.customerId):null;
  const inv=createCustomerInvoiceForOrder(o, co, invoiceCarrierCompanyForOrder(o));
  if(inv&&typeof persist==='function') persist();
  return inv;
}
