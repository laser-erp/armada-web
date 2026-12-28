/* АРМАДА customer-portal — список счетов, документы по заказам, дата подачи, данные грузоотправителя. Фаза 7.4: деление customer-portal-part12.js, перенос без изменений. */
function renderCustomerInvoicesList(){
  const list=$('cust-invoices-list');
  if(!list||!currentCustomer) return;
  const invoices=typeof customerInvoicesForPortal==='function'?customerInvoicesForPortal(currentCustomer.companyId):[];
  const orders=customerOrders();
  list.innerHTML=invoices.length?invoices.slice(0,15).map(inv=>{
    const order=(state.orders||[]).find(o=>o.id===inv.orderId)||null;
    const ready=order&&typeof invoiceReadyForCustomer==='function'&&invoiceReadyForCustomer(order, inv);
    const amt=inv.amount>0?`${fmt(inv.amount)} ₽`:(inv.pricePending?'уточняется':'—');
    const sup=inv.invoiceKind==='supplement'||inv.kind==='supplement';
    const apiInv=typeof findCustomerApiInvoice==='function'?findCustomerApiInvoice(inv):null;
    const payMeta=typeof customerInvoicePaymentMetaHtml==='function'?customerInvoicePaymentMetaHtml(apiInv):'';
    return `<div class="cust-doc-order cust-invoice-row">
      <div class="cust-doc-order-head"><span class="cust-doc-order-title">${sup?'Доплата · ':''}Счёт № ${esc(inv.number)}</span><span class="cust-chip grey">заявка № ${esc(inv.orderSeq||'—')}</span><span class="cust-doc-order-amt">${esc(amt)}</span></div>
      ${inv.route?`<div class="cust-doc-order-route">${esc(inv.route)}</div>`:''}
      ${payMeta}
      ${ready
        ?`<div class="cust-doc-order-actions"><button type="button" class="cust-btn cust-btn-outline cust-btn-sm cust-invoice-link" data-invoice-id="${esc(inv.id)}" data-order-id="${esc(inv.orderId||'')}">Открыть счёт с QR</button></div>`
        :'<p class="hint">QR для оплаты появится после согласования цены.</p>'}
    </div>`;
  }).join(''):(orders.length
    ?'<div class="cust-empty-line">Счёт формируется — нажмите «Обновить» в шапке или откройте счёт в блоке заявки ниже.</div>'
    :'<div class="cust-empty-line">Счета появятся после отправки заявки</div>');
  customerWireInvoiceLinks(list);
}

function renderCustomerDocsByOrder(){
  const list=$('cust-docs-by-order');
  if(!list||!currentCustomer) return;
  const orders=customerOrders().slice(0,20);
  list.innerHTML=orders.length?orders.map(o=>{
    let invList=typeof invoicesForOrder==='function'?invoicesForOrder(o.id):(typeof findInvoiceByOrderId==='function'&&findInvoiceByOrderId(o.id)?[findInvoiceByOrderId(o.id)]:[]);
    if(typeof invoiceIsIssuedForCustomer==='function') invList=invList.filter(inv=>invoiceIsIssuedForCustomer(inv));
    const invLine=invList.map(inv=>{
      const invReady=typeof invoiceReadyForCustomer==='function'&&invoiceReadyForCustomer(o, inv);
      if(!invReady) return '';
      const sup=inv.invoiceKind==='supplement'||inv.kind==='supplement';
      const label=sup?`Доплата · счёт № ${inv.number}`:`Счёт № ${inv.number}`;
      return `<div class="cust-doc-order-actions"><button type="button" class="cust-btn cust-btn-outline cust-btn-sm cust-invoice-link" data-invoice-id="${esc(inv.id)}" data-order-id="${esc(o.id)}">${esc(label)} · открыть</button></div>`;
    }).join('');
    const stLabel=customerOrderStatusLabel(o);
    const stCls=o.cancelledAt?'red':(typeof looksClosedOrder==='function'&&looksClosedOrder(o)?'green':'blue');
    return `<div class="cust-doc-order">
      <div class="cust-doc-order-head"><span class="cust-doc-order-title">Заявка № ${esc(o.sequentialNumber||'—')}</span><span class="cust-chip ${stCls}">${esc(stLabel)}</span></div>
      <div class="cust-doc-order-route">${esc(routeText(o))}</div>
      ${invLine}
      ${typeof customerEtrnT1SignHtml==='function'?customerEtrnT1SignHtml(o):''}
      ${typeof customerOrderDocumentsHtml==='function'?customerOrderDocumentsHtml(o):''}
    </div>`;
  }).join(''):'<div class="cust-empty-line">Документы появятся после первой заявки</div>';
  customerWireInvoiceLinks(list);
  if(typeof wireCustomerEtrnT1==='function') wireCustomerEtrnT1(list);
  if(typeof wireCustomerOrderDocuments==='function') wireCustomerOrderDocuments(list);
}

function readCustomerVehicleAt(){
  if(typeof readVehicleAtFromDom==='function') return readVehicleAtFromDom('cust');
  const d=(($('cust-vehicle-date')||{}).value||'').trim();
  const t=(($('cust-vehicle-time')||{}).value||'').trim();
  if(!d) return null;
  if(typeof fromRuDateTimeParts==='function') return fromRuDateTimeParts(d, t||'08:00');
  const iso=`${d}T${t||'08:00'}:00`;
  const dt=new Date(iso);
  return Number.isNaN(dt.getTime())?null:dt.toISOString();
}

function readCustomerShipperFields(){
  const same=!($('cust-shipper-same')&&!$('cust-shipper-same').checked);
  const dig=(v,m)=>String(v==null?'':v).replace(/\D/g,'').slice(0,m);
  const pm=(typeof custPartyMeta!=='undefined'&&custPartyMeta&&custPartyMeta.shipper)||{};
  if(same) return {shipperSameAsCustomer:true, shipperName:'', shipperInn:'', shipperPhone:'',
    shipperKpp:'', shipperOgrn:'', shipperAddress:'', shipperVerifiedAt:'', shipperVerifyStatus:'',
    shipperVerifySource:'', shipperCompanyId:'', shipperDirector:''};
  return {
    shipperSameAsCustomer:false,
    shipperName:(($('cust-shipper-name')||{}).value||'').trim(),
    shipperInn:dig(($('cust-shipper-inn')||{}).value,12),
    shipperPhone:formatPhone((($('cust-shipper-phone')||{}).value||'').trim()),
    // 16.12: реквизиты ГО для ЭЗЗ/ЭТрН + отметка сверки с ФНС (в форме/черновике/заказе)
    shipperKpp:dig(($('cust-shipper-kpp')||{}).value,9),
    shipperOgrn:dig(($('cust-shipper-ogrn')||{}).value,15),
    shipperAddress:(($('cust-shipper-address')||{}).value||'').trim(),
    shipperVerifiedAt:pm.verifiedAt||'',
    shipperVerifyStatus:pm.verifyStatus||'',
    shipperVerifySource:pm.verifySource||'',
    shipperCompanyId:pm.companyId||'',
    shipperDirector:pm.director||''
  };
}
function syncCustomerShipperFields(){
  const sameEl=$('cust-shipper-same');
  const box=$('cust-shipper-fields');
  if(!sameEl||!box) return;
  const show=!sameEl.checked;
  box.hidden=!show;
  if(show){
    const loadName=(($('cust-loading-contact-name')||{}).value||'').trim();
    const loadPhone=formatPhone((($('cust-loading-contact-phone')||{}).value||'').trim());
    const nameEl=$('cust-shipper-name');
    const phoneEl=$('cust-shipper-phone');
    if(nameEl&&!nameEl.value&&loadName) nameEl.value=loadName;
    if(phoneEl&&!phoneEl.value&&loadPhone) phoneEl.value=loadPhone;
  }
}
const CUSTOMER_PORTAL_CARRIER_UNAVAILABLE_MSG='Перевозчик временно не принимает заявки';
/** Сообщение заказчику при отказе billing guard перевозчика (без текстов SaaS-подписки). */
