/* Функции из order-documents.js (sendCustomerDocumentEmail, sendCustomerAllReadyDocumentsEmail, openCustomerOrderDocument, wireCustomerOrderDocuments …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function sendCustomerDocumentEmail(orderId, kind){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  const email=customerContactEmail(o);
  if(!email){ alert('Укажите email контакта в карточке заказчика'); return; }
  if(!documentEmailCanSend(kind,o)){ alert('Документ ещё не готов для отправки'); return; }
  const subject=encodeURIComponent(documentEmailSubject(kind,o));
  const body=encodeURIComponent(documentEmailBody(kind,o));
  logDocumentEmailSent(orderId, kind, email);
  window.location.href=`mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`;
}
function sendCustomerAllReadyDocumentsEmail(orderId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  const email=customerContactEmail(o);
  if(!email){ alert('Укажите email контакта в карточке заказчика'); return; }
  const kinds=['invoice','framework','application','transportApp','etrn','act'].filter(k=>documentEmailCanSend(k,o));
  if(!kinds.length){ alert('Пока нет готовых документов для отправки'); return; }
  const subject=encodeURIComponent(`АРМАДА: документы по заявке №${o.sequentialNumber||'—'}`);
  const body=encodeURIComponent([
    'Здравствуйте!',
    '',
    `По заявке №${o.sequentialNumber||'—'} доступны документы: ${kinds.join(', ')}.`,
    '',
    'Скачайте в личном кабинете: https://app.armada.sx/z/',
    'Вкладка «Бух доки».',
    '',
    'С уважением, АРМАДА'
  ].join('\n'));
  kinds.forEach(k=>logDocumentEmailSent(orderId, k, email));
  window.location.href=`mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`;
}
function openCustomerOrderDocument(orderId, kind){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  if(kind==='invoice'){
    let inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(orderId):null;
    if(!inv&&typeof ensureCustomerInvoiceForOrder==='function') inv=ensureCustomerInvoiceForOrder(orderId);
    if(inv&&typeof openCustomerInvoice==='function') openCustomerInvoice(inv.id, orderId);
    else alert('Счёт ещё не сформирован');
    return;
  }
  if(kind==='framework'){
    const co=findCompanyById(o.customerId);
    const carrier=findCompanyById(o.ownCompanyId)||(typeof carrierOwnCompanyForSpace==='function'?carrierOwnCompanyForSpace(o.spaceId):null);
    if(co) openFrameworkContractPrint(co, carrier);
    return;
  }
  if(kind==='etrn'){
    if(!o.etrn){ alert('ЭТрН будет создан перед выездом или перевозчиком после назначения ТС и водителя.'); return; }
    if(typeof openEtrnPrint==='function') openEtrnPrint(orderId);
    return;
  }
  if(kind==='act'){
    if(!looksClosedOrder(o)){ alert('Акт будет доступен после закрытия заказа перевозчиком.'); return; }
    ensureOrderDocs(o);
    o.docs.act.status='ready';
    o.docs.act.updatedAt=new Date().toISOString();
    upsertOrder(o);
    persist();
    const title=`Акт · заявка №${o.sequentialNumber}`;
    openPrintHtml(title, buildOrderDocBody('act', o));
    return;
  }
  ensureOrderDocs(o);
  if(!orderHasDriverVehicleAssigned(o) && (kind==='application'||kind==='transportApp')){
    alert('Документ будет доступен после назначения водителя и ТС перевозчиком.');
    return;
  }
  const title=`${(DOC_KINDS.find(k=>k.id===kind)||{}).title||'Документ'} · заявка №${o.sequentialNumber}`;
  openPrintHtml(title, buildOrderDocBody(kind, o, {audience:'customer'}));
}
function wireCustomerOrderDocuments(root){
  (root||document).querySelectorAll('.cust-doc-open').forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      openCustomerOrderDocument(btn.getAttribute('data-order-id'), btn.getAttribute('data-doc-kind'));
    };
  });
  (root||document).querySelectorAll('.cust-doc-email').forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      sendCustomerDocumentEmail(btn.getAttribute('data-order-id'), btn.getAttribute('data-doc-kind'));
    };
  });
  (root||document).querySelectorAll('.cust-doc-email-all').forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      sendCustomerAllReadyDocumentsEmail(btn.getAttribute('data-order-id'));
    };
  });
  (root||document).querySelectorAll('.cust-doc-print-tn').forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      const orderId=btn.getAttribute('data-order-id');
      if(typeof printOrderDoc==='function') printOrderDoc(orderId,'paperTn','customer');
    };
  });
}
function customerFrameworkContractBannerHtml(customerCo, carrierCo, opts){
  opts=opts||{};
  if(!customerCo) return '';
  const st=customerFrameworkContractStatus(customerCo);
  if(st==='signed') return '';
  const carrierName=carrierCo&&carrierCo.name||'перевозчиком';
  if(opts.compact){
    return `<div class="cust-alert-row cust-alert-row--contract" id="cust-contract-banner">
      <span class="cust-alert-row-dot" aria-hidden="true"></span>
      <div class="cust-alert-row-main">
        <span class="cust-alert-row-label">Договор</span>
        <span class="cust-alert-row-sub">Рамочный договор с ${esc(carrierName)}</span>
      </div>
      <div class="cust-alert-row-actions">
        <button type="button" class="secondary cust-alert-btn" id="cust-contract-preview">Просмотр</button>
        <label class="cust-alert-check"><input type="checkbox" id="cust-contract-agree"/><span class="cust-alert-check-lbl">Согласен</span></label>
        <button type="button" class="primary cust-alert-btn" id="cust-contract-sign" disabled>Подписать</button>
      </div>
    </div>`;
  }
  return `<section class="form-section cust-contract-banner" id="cust-contract-banner">
    <h2 class="form-section-title">Рамочный договор</h2>
    <p class="hint">Для работы с ${esc(carrierName)} нужен договор на перевозку. Прочитайте условия и подтвердите согласие — или подключите Контур/Диадок позже.</p>
    <div class="cust-contract-actions">
      <button type="button" class="secondary" id="cust-contract-preview">Просмотреть договор</button>
      <label class="cust-check-item"><input type="checkbox" id="cust-contract-agree"/> Согласен с условиями договора</label>
      <button type="button" class="primary" id="cust-contract-sign" disabled>Подписать</button>
    </div>
    <p class="hint" id="cust-contract-status">${st==='pending'?'Ожидает вашей подписи':'Договор будет подготовлен при первой заявке'}</p>
  </section>`;
}
/** Роль фирмы space в документообороте по заявке */
function orderDocRoleForSpace(o, spaceId){
  if(!o||!spaceId) return null;
  if(o.partnerSpaceId===spaceId) return 'carrier';
  if(o.spaceId===spaceId){
    if(o.partnerSpaceId && o.partnerSpaceId!==spaceId) return 'customer';
    if(o.onExchange || (o.wasOnExchange && !o.partnerSpaceId)) return 'customer';
    return 'carrier';
  }
  return null;
}
function orderDocRoleLabel(role){
  if(role==='carrier') return 'Мы перевозчик';
  if(role==='customer') return 'Мы заказчик';
  return '—';
}
function adminOrderDocItems(){
  return [
    {id:'invoice', title:'Счёт на оплату'},
    {id:'framework', title:'Рамочный договор'},
    {id:'application', title:'Заявка на перевозку'},
    {id:'transportApp', title:'Договор‑заявка'},
    {id:'etrn', title:'ЭТрН'},
    {id:'act', title:'Акт выполненных работ'}
  ];
}
function adminDocsDefaultFirmFilter(){
  const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
  if(sid) return sid;
  const owner=state.adminOwnerFilter||'all';
  if(owner&&owner!=='all') return owner;
  return 'all';
}

function adminOrderVisibleForDocs(o, opts){
  if(!o||!currentAdmin) return false;
  if(typeof deletedOrderIdSet==='function'&&deletedOrderIdSet().has(o.id)) return false;
  const superAdm=!!(opts&&opts.superAll);
  const firmFilter=(opts&&opts.firmFilter)||'all';
  const sid=typeof currentSpaceId==='function'?currentSpaceId():null;

  if(!superAdm){
    const mine=typeof isMyFirmOrder==='function'&&isMyFirmOrder(o);
    const partner=typeof isPartnerOnOrder==='function'&&isPartnerOnOrder(o);
    if(mine||partner) return true;
    if(typeof orderBelongsToAdmin==='function'&&orderBelongsToAdmin(o, currentAdmin.id)) return true;
    return false;
  }

  if(firmFilter==='all') return true;
  const osid=typeof orderSpaceId==='function'?orderSpaceId(o):o.spaceId;
  if(firmFilter==='_none') return !osid;
  return osid===firmFilter||o.partnerSpaceId===firmFilter;
}
