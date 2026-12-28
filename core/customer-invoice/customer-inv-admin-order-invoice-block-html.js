/* Функции из customer-invoice.js (adminOrderInvoiceBlockHtml, wireAdminOrderInvoice, mergeLocalInvoices, customerInvoiceDocBody …) — перенесено без изменений, фаза 7.4. Грузится ДО customer-invoice.js. */
function adminOrderInvoiceBlockHtml(o){
  if(!o) return '';
  const inv=findInvoiceByOrderId(o.id);
  const sup=findSupplementInvoiceByOrderId(o.id);
  const closed=typeof customerInvoiceClosedOrder==='function'?customerInvoiceClosedOrder(o):false;
  const canIssue=typeof orderInvoiceIssueAllowed==='function'?orderInvoiceIssueAllowed(o):orderReadyForCustomerInvoice(o);
  if(!inv&&!sup&&!canIssue) return '';
  const ready=inv&&typeof invoiceReadyForCustomer==='function'&&invoiceReadyForCustomer(o, inv);
  const docs=customerInvoiceTochkaDocsState(inv);
  const mainBtn=customerInvoiceTochkaMainButtonHtml(o,inv,canIssue,closed);
  let actions='';
  if(inv&&ready){
    actions=`<button type="button" class="secondary admin-invoice-open" data-order-id="${esc(o.id)}" data-invoice-id="${esc(inv.id)}">Открыть счёт</button>`;
  }else if(inv){
    actions=`<span class="hint">Счёт № ${esc(inv.number)} · QR после согласования цены</span>
      <button type="button" class="secondary admin-invoice-open" data-order-id="${esc(o.id)}" data-invoice-id="${esc(inv.id)}">Просмотр</button>`;
  }else if(canIssue){
    actions=mainBtn||`<button type="button" class="primary admin-invoice-issue" data-order-id="${esc(o.id)}">Выставить счёт</button>`;
  }
  if(sup){
    actions+=` <button type="button" class="secondary admin-invoice-open" data-order-id="${esc(o.id)}" data-invoice-id="${esc(sup.id)}">Доплата · ${esc(fmt(sup.amount))} ₽</button>`;
  }else if(closed&&inv){
    actions+=` <span class="hint">Доплата появится, если факт рейса больше суммы счёта</span>`;
  }
  if(mainBtn&&inv) actions+=` ${mainBtn}`;
  if(docs.both) actions+=` ${customerInvoiceTochkaDocsLabelHtml(inv)}`;
  // Отдельные «Счёт»/«Акт» — маленькими, только пока документов Точки нет.
  if(docs.none&&canIssue&&(inv||closed)){
    actions+=` <button type="button" class="secondary admin-invoice-tochka-bill" data-order-id="${esc(o.id)}" data-tochka-kind="bill">Счёт</button>`;
  }
  if(closed&&inv&&docs.none){
    actions+=` <button type="button" class="secondary admin-invoice-issue-act" data-order-id="${esc(o.id)}" data-tochka-kind="act">Акт</button>`;
  }
  if(inv&&inv.tochkaBillId) actions+=` <button type="button" class="secondary admin-invoice-tochka" data-invoice-id="${esc(inv.id)}" data-kind="bill">Печать счёта (Точка)</button>${typeof invoiceTochkaShareBtnHtml==='function'?invoiceTochkaShareBtnHtml(inv,'bill'):''}`;
  if(inv&&inv.tochkaActId) actions+=` <button type="button" class="secondary admin-invoice-tochka" data-invoice-id="${esc(inv.id)}" data-kind="act">Печать акта (Точка)</button>${typeof invoiceTochkaShareBtnHtml==='function'?invoiceTochkaShareBtnHtml(inv,'act'):''}`;
  const tochka=typeof customerInvoiceTochkaStatusText==='function'?customerInvoiceTochkaStatusText(inv):'';
  return `<section class="form-section admin-order-invoice${closed?' admin-order-invoice--closed':''}">
    <h2 class="form-section-title">Счёт заказчику</h2>
    <p class="form-section-hint">После назначения водителя и договор‑заявки, до выезда.${closed?' Для закрытого заказа — счёт/доплата по факту рейса.':' После закрытия — доплата по факту, если сумма выше.'}</p>
    <div class="doc-actions">${actions}</div>
    ${tochka?`<p class="hint">${esc(tochka)}</p>`:''}
  </section>`;
}
function wireAdminOrderInvoice(orderId){
  const issue=(btn)=>{
    const label=btn?btn.textContent:'';
    if(btn){ btn.disabled=true; btn.textContent='Выставляю…'; }
    const restore=()=>{ if(btn){ btn.disabled=false; btn.textContent=label; } };
    if(typeof customerInvoiceIssueFlow!=='function'){
      const inv=ensureCustomerInvoiceForOrder(orderId);
      if(!inv){ restore(); alert('Нельзя выставить счёт: нужны перевозчик, водитель, ТС, договор‑заявка и рейс ещё не начат.'); return; }
      if(typeof openDetail==='function') openDetail(orderId);
      else if(typeof openCustomerInvoice==='function') openCustomerInvoice(inv.id, orderId);
      return;
    }
    const kind=btn&&btn.getAttribute('data-tochka-kind')||'';
    customerInvoiceIssueFlow(orderId, kind||undefined).then(res=>{
      if(res.error){ restore(); alert('Не удалось выставить счёт: '+res.error); return; }
      if(res.tochkaError) alert('В Армаде сохранено. Точка: '+res.tochkaError);
      if(typeof openDetail==='function') openDetail(orderId);
    }).catch(e=>{ restore(); alert('Не удалось выставить счёт: '+String(e&&e.message||e)); });
  };
  document.querySelectorAll('#detail-form .admin-invoice-issue,#detail-form .admin-invoice-issue-act,#detail-form .admin-invoice-tochka-bill,#detail-form .admin-invoice-tochka-both').forEach(btn=>{
    btn.onclick=()=>issue(btn);
  });
  document.querySelectorAll('#detail-form .admin-invoice-tochka').forEach(btn=>{
    btn.onclick=()=>openCustomerInvoiceTochkaPdf(findInvoiceById(btn.getAttribute('data-invoice-id')), btn.getAttribute('data-kind')==='act'?'act':'bill');
  });
  document.querySelectorAll('#detail-form .admin-invoice-share').forEach(btn=>{
    btn.onclick=()=>{ const kind=btn.getAttribute('data-kind')==='act'?'act':'bill'; if(typeof shareTochkaInvoicePdf==='function') shareTochkaInvoicePdf(findInvoiceById(btn.getAttribute('data-invoice-id')), kind); };
  });
  document.querySelectorAll('#detail-form .admin-invoice-open').forEach(btn=>{
    btn.onclick=()=>{
      const iid=btn.getAttribute('data-invoice-id');
      if(typeof openCustomerInvoice==='function') openCustomerInvoice(iid, orderId);
    };
  });
}
function mergeLocalInvoices(localInvoices){
  if(!Array.isArray(localInvoices)||!localInvoices.length) return false;
  let changed=false;
  const root=ensureInvoicesRoot();
  const byId=new Map(root.map(x=>[x.id,x]));
  const byOrder=new Map();
  root.filter(x=>x&&x.orderId).forEach(x=>{
    if(isSupplementCustomerInvoice(x)) return;
    if(!byOrder.has(x.orderId)) byOrder.set(x.orderId,x);
  });
  localInvoices.forEach(li=>{
    if(!li||!li.id) return;
    const cur=byId.get(li.id)||(li.orderId&&!isSupplementCustomerInvoice(li)?byOrder.get(li.orderId):null);
    if(!cur){
      root.push(li);
      byId.set(li.id, li);
      if(li.orderId&&!isSupplementCustomerInvoice(li)&&!byOrder.has(li.orderId)) byOrder.set(li.orderId, li);
      changed=true;
      return;
    }
    if(!cur.amount&&li.amount){ cur.amount=li.amount; changed=true; }
    if(!cur.route&&li.route){ cur.route=li.route; changed=true; }
  });
  return changed;
}
function customerInvoiceDocBody(invoice){
  const order=(state.orders||[]).find(o=>o.id===invoice.orderId)||{};
  const carrier=findCompanyById(invoice.carrierId||order.ownCompanyId)||null;
  const customer=findCompanyById(invoice.customerId||order.customerId)||null;
  const bank=companyBankDetails(carrier);
  const amount=invoice.amount||invoiceAmountForOrder(order);
  const amtLine=amount>0?`${fmt(amount)} ₽`:(invoice.pricePending?'уточняется перевозчиком':'—');
  const bankLines=[
    bank.bankName?`Банк: ${esc(bank.bankName)}`:null,
    bank.bankBik?`БИК: ${esc(bank.bankBik)}`:null,
    bank.bankAccount?`Р/с: ${esc(bank.bankAccount)}`:null,
    bank.bankCorrAccount?`К/с: ${esc(bank.bankCorrAccount)}`:null
  ].filter(Boolean).join('<br>');
  return `
    <div class="doc-head">
      <div class="brand">АРМАДА</div>
      <h1>Счёт на оплату №${esc(invoice.number)}</h1>
      <div class="muted">от ${esc(invoice.invoiceDate?orderDocDateRu(invoice.invoiceDate):(typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(invoice.createdAt):invoice.createdAt))}</div>
    </div>
    <table><thead><tr><th>Поле</th><th>Значение</th></tr></thead><tbody>
      <tr><td>Получатель</td><td>${esc(invoice.carrierName||carrier&&carrier.name||'—')}${carrier&&carrier.inn?`<br>ИНН ${esc(carrier.inn)}`:''}</td></tr>
      <tr><td>Плательщик</td><td>${esc(invoice.customerName||customer&&customer.name||'—')}${customer&&customer.inn?`<br>ИНН ${esc(customer.inn)}`:''}</td></tr>
      <tr><td>Основание</td><td>Заявка №${esc(invoice.orderSeq||invoice.number)} · ${esc(invoice.route||routeText(order))}</td></tr>
    </tbody></table>
    <p><strong>К оплате: ${amtLine}</strong></p>
    <p>${esc(invoiceVatText(carrier||{}, amount))}</p>
    ${bankLines?`<p>${bankLines}</p>`:''}`;
}
function openCustomerInvoiceHtmlTab(html, title, win){
  const w=win||window.open('', '_blank');
  if(!w){
    alert('Разрешите всплывающие окна в браузере, чтобы открыть счёт.');
    return false;
  }
  try{
    w.document.open();
    w.document.write(html);
    w.document.close();
  }catch(err){
    console.warn('openCustomerInvoice', err);
    try{ w.close(); }catch(_){}
    alert('Не удалось открыть счёт во вкладке');
    return false;
  }
  try{ if(title) w.document.title=title; }catch(_){}
  return true;
}
function openCustomerInvoiceLocal(inv, order, win){
  const html=customerInvoiceHtml(inv);
  if(!html){ alert('Не удалось сформировать счёт'); return false; }
  const title=`Счёт №${inv.number||inv.id}`;
  if(!openCustomerInvoiceHtmlTab(html, title, win)) downloadCustomerInvoice(inv.id);
  return true;
}
function openCustomerInvoice(invoiceId, orderId){
  let inv=invoiceId?findInvoiceById(invoiceId):null;
  if(!inv&&orderId) inv=findInvoiceByOrderId(orderId);
  if(!inv){ alert('Счёт не найден — обновите страницу или нажмите «Обновить» в шапке портала'); return; }
  const order=(state.orders||[]).find(o=>o.id===inv.orderId)||{};
  if(typeof invoiceReadyForCustomer==='function'&&!invoiceReadyForCustomer(order, inv)){
    alert('QR для оплаты появится после согласования цены.');
    return;
  }
  if(inv.tochkaBillId&&typeof customerInvoiceTochkaPdfBlob==='function'){
    const w=window.open('', '_blank');
    if(w){
      customerInvoiceTochkaPdfBlob(inv,'bill').then(blob=>{
        if(blob&&customerInvoiceShowBlob(blob, w, `schet-${inv.number||inv.id}.pdf`)) return;
        openCustomerInvoiceLocal(inv, order, w);
      });
      return;
    }
  }
  openCustomerInvoiceLocal(inv, order);
}
