/* Функции из customer-invoice.js (normalizeCompanyBank, companyBankDetails, companyHasBankForQr, invoiceAmountForOrder …) — перенесено без изменений, фаза 7.4. Грузится ДО customer-invoice.js. */
function normalizeCompanyBank(b){
  const raw=b||{};
  return {
    bankName:String(raw.bankName||'').trim(),
    bankBik:String(raw.bankBik||'').replace(/\D/g,'').trim(),
    bankAccount:String(raw.bankAccount||'').replace(/\D/g,'').trim(),
    bankCorrAccount:String(raw.bankCorrAccount||'').replace(/\D/g,'').trim()
  };
}
function companyBankDetails(co){
  if(!co) return normalizeCompanyBank({});
  if(co.bank) return normalizeCompanyBank(co.bank);
  return normalizeCompanyBank(co);
}
function companyHasBankForQr(bank){
  const b=normalizeCompanyBank(bank);
  return !!(b.bankAccount && b.bankBik);
}
function invoiceAmountForOrder(order){
  const base=+(order&&(order.priceForClient||order.freight||order.rateCash||order.rateWithoutVat||order.rateWithVat)||0);
  if(!(base>0)) return 0;
  const n=(+order.priceForClient>0&&typeof orderClientPayable==='function')?orderClientPayable(order):base;
  return n>0?Math.round(n):0;
}
/** Счёт «готов» для заказчика только при известной сумме (не pricePending). */
function invoiceReadyForCustomer(order, inv){
  if(!inv) return false;
  if(order&&order.pricePending) return false;
  const amt=+(inv.amount>0?inv.amount:(invoiceAmountForOrder(order)||0));
  return amt>0;
}
function buildSbpQrPayload(carrier, order, amountRub, invoice){
  const b=companyBankDetails(carrier);
  if(!b.bankAccount||!b.bankBik) return null;
  const sumKop=Math.max(0, Math.round(+amountRub*100));
  const parts=[
    'ST00012',
    `Name=${carrier.name||'Получатель'}`,
    `PersonalAcc=${b.bankAccount}`,
    b.bankName?`BankName=${b.bankName}`:null,
    `BIC=${b.bankBik}`,
    b.bankCorrAccount?`CorrespAcc=${b.bankCorrAccount}`:null,
    carrier.inn?`PayeeINN=${String(carrier.inn).replace(/\D/g,'')}`:null,
    sumKop>0?`Sum=${sumKop}`:null,
    `Purpose=${encodeSbpField(invoiceSbpPurpose(order, invoice, carrier, amountRub))}`
  ].filter(Boolean);
  return parts.join('|');
}
function encodeSbpField(s){
  return String(s||'').replace(/\|/g,' ');
}
function buildFallbackQrPayload(carrier, order, amountRub, invoice){
  const lines=[
    carrier.name||'Перевозчик',
    carrier.inn?`ИНН ${carrier.inn}`:'',
    amountRub>0?`Сумма: ${fmt(amountRub)} ₽`:'Сумма: уточняется',
    `Назначение: ${invoiceSbpPurpose(order, invoice, carrier, amountRub).toLowerCase()}`,
    typeof routeText==='function'?routeText(order):''
  ].filter(Boolean);
  return lines.join('\n');
}
/** НДС в счёте и назначении платежа (Ф1 28.10: в счёте не было ни «в т.ч. НДС», ни «Без НДС»; 762‑П — НДС выделяется или «не облагается»). */
function invoiceVatText(carrier, amountRub){
  const amt=+amountRub||0;
  if(typeof companyVatPayer==='function'&&companyVatPayer(carrier)==='vat'){
    if(!(amt>0)) return 'в т.ч. НДС 22%';
    const vat=Math.round(amt*22/122*100)/100;
    return `в т.ч. НДС 22% — ${vat.toFixed(2).replace('.', ',')} ₽`;
  }
  return 'НДС не облагается';
}
function invoiceSbpPurpose(order, invoice, carrier, amountRub){
  const seq=order.sequentialNumber||'—';
  const base=invoice&&isSupplementCustomerInvoice(invoice)?`Доплата по перевозке №${seq}`:`Оплата перевозки №${seq}`;
  if(carrier===undefined) return base;
  return `${base}, ${invoiceVatText(carrier, amountRub)}`;
}
function invoiceQrPayload(carrier, order, amountRub, invoice){
  const sbp=buildSbpQrPayload(carrier, order, amountRub, invoice);
  if(sbp) return {text:sbp, kind:'sbp'};
  return {text:buildFallbackQrPayload(carrier, order, amountRub, invoice), kind:'text'};
}
function drawInvoiceQrCanvas(text, size){
  const qr=typeof qrcode==='function'?qrcode(0,'M'):null;
  if(!qr||!text) return null;
  qr.addData(String(text));
  qr.make();
  const n=qr.getModuleCount();
  const cell=Math.max(2, Math.floor((size||180)/n));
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
function ensureInvoicesRoot(){
  if(!Array.isArray(state.invoices)) state.invoices=[];
  return state.invoices;
}
function findInvoiceById(id){
  return ensureInvoicesRoot().find(x=>x&&x.id===id&&!x.deletedAt)||null;
}
function isSupplementCustomerInvoice(inv){
  return !!(inv&&(inv.invoiceKind==='supplement'||inv.kind==='supplement'));
}
function findInvoiceByOrderId(orderId){
  if(!orderId) return null;
  if(typeof deletedOrderIdSet==='function' && deletedOrderIdSet().has(orderId)) return null;
  return ensureInvoicesRoot().find(x=>x&&x.orderId===orderId&&!x.deletedAt&&!isSupplementCustomerInvoice(x))||null;
}
function findSupplementInvoiceByOrderId(orderId){
  if(!orderId) return null;
  if(typeof deletedOrderIdSet==='function' && deletedOrderIdSet().has(orderId)) return null;
  return ensureInvoicesRoot().find(x=>x&&x.orderId===orderId&&!x.deletedAt&&isSupplementCustomerInvoice(x))||null;
}
function invoicesForOrder(orderId){
  if(!orderId) return [];
  if(typeof deletedOrderIdSet==='function' && deletedOrderIdSet().has(orderId)) return [];
  return ensureInvoicesRoot()
    .filter(x=>x&&x.orderId===orderId&&!x.deletedAt)
    .sort((a,b)=>{
      const sa=isSupplementCustomerInvoice(a)?1:0;
      const sb=isSupplementCustomerInvoice(b)?1:0;
      if(sa!==sb) return sa-sb;
      return String(a.createdAt||'').localeCompare(String(b.createdAt||''));
    });
}
/** Фактическая сумма по тарифу (рейс / почасовая / смена) — fleet-rates.calculateOrderPrice. */
function orderActualClientAmountForInvoice(order){
  if(!order||typeof fleetClientTariffForOrder!=='function') return null;
  const fleetBreak=fleetClientTariffForOrder(order);
  if(!fleetBreak||!fleetBreak.fq||!(fleetBreak.fq.total>0)) return null;
  const storage=typeof overnightStorageCash==='function'?overnightStorageCash(order):0;
  return Math.round(fleetBreak.fq.total+(storage>0?storage:0));
}
/** Реквизиты сторон на момент выставления (Евгений 28.10): выставленный счёт не меняется, если потом поменяли карточку. */
function invoicePartiesSnapshot(customerId, customerName, carrierId, carrierName){
  if(typeof resolveParty!=='function') return null;
  const pick=(p)=>p?{ name:p.name||'', inn:p.inn||'', kpp:p.kpp||'', ogrn:p.ogrn||'', address:p.address||'', bank:p.bank?{...p.bank}:null }:null;
  return { supplier:pick(resolveParty(carrierId, carrierName, null)), buyer:pick(resolveParty(customerId, customerName, null)), at:new Date().toISOString() };
}
function createSupplementCustomerInvoice(order, mainInv, amountRub){
  const amount=Math.round(+amountRub||0);
  if(!(amount>0)||!order||!mainInv) return null;
  const inv={
    id:uuid(),
    number:`${mainInv.number||order.sequentialNumber||'—'}-Д`,
    orderId:order.id,
    orderSeq:order.sequentialNumber||mainInv.orderSeq||null,
    customerId:mainInv.customerId||order.customerId||null,
    customerName:mainInv.customerName||order.customer||'',
    spaceId:order.spaceId||mainInv.spaceId||null,
    carrierId:mainInv.carrierId||order.ownCompanyId||null,
    carrierName:mainInv.carrierName||order.ownCompanyName||'',
    amount,
    invoiceKind:'supplement',
    invoiceLabel:'Доплата',
    parentInvoiceId:mainInv.id,
    pricePending:false,
    route:mainInv.route||typeof routeText==='function'?routeText(order):'',
    invoiceDate:orderInvoiceDateIso(order),
    createdAt:new Date().toISOString()
  };
  inv.parties=mainInv.parties||invoicePartiesSnapshot(inv.customerId, inv.customerName, inv.carrierId, inv.carrierName);
  ensureInvoicesRoot().push(inv);
  bumpDataEpoch('customer-invoice-supplement');
  return inv;
}
/** После закрытия рейса: счёт на доплату на разницу (без дубля). */
function reconcileCustomerSupplementInvoice(order){
  if(!order||!order.id) return null;
  if(typeof looksClosedOrder==='function'&&!looksClosedOrder(order)) return null;
  const main=findInvoiceByOrderId(order.id);
  if(!main) return null;
  if(typeof invoiceIsIssued==='function'&&!invoiceIsIssued(main)) return null;
  const existing=findSupplementInvoiceByOrderId(order.id);
  if(existing) return existing;
  const invoiced=Math.round(+(main.amount>0?main.amount:invoiceAmountForOrder(order))||0);
  if(!(invoiced>0)) return null;
  const actual=orderActualClientAmountForInvoice(order);
  if(actual==null) return null;
  const diff=actual-invoiced;
  if(diff<=0) return null;
  return createSupplementCustomerInvoice(order, main, diff);
}
