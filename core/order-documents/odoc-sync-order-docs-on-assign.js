/* Функции из order-documents.js (syncOrderDocsOnAssign, customerOrderDocStatus, customerPaperTnOrderHintHtml, customerOrderDocumentsHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function syncOrderDocsOnAssign(o){
  if(!o||!orderHasDriverVehicleAssigned(o)) return false;
  const snapBefore=orderDocsAssignComparableSnap(o);
  if(typeof syncOrderDriverVehicleDocs==='function') syncOrderDriverVehicleDocs(o);
  if(typeof publishCustomerDriverDocsConfirm==='function') publishCustomerDriverDocsConfirm(o);
  ensureOwnFleetTransportApp(o);
  // 14.12 БАГИ №239: у партнёра/перевозчика транспортный документ обновляем при каждом переназначении
  if(typeof healTransportAppDriver==='function') healTransportAppDriver(o);
  ensureOrderDocs(o);
  const now=new Date().toISOString();
  ['application','transportApp','paperTn'].forEach(kind=>{
    const cur=o.docs[kind];
    if(!cur||typeof cur!=='object') return;
    if(kind==='paperTn'&&typeof orderTransportDocUsesEtrn==='function'&&orderTransportDocUsesEtrn(o)) return;
    if(cur.status==='draft'){
      cur.status='ready';
      if(!cur.updatedAt) cur.updatedAt=now;
      if(kind==='transportApp'&&o.transportApp&&!o.transportApp.signedAt){
        o.transportApp.signedAt=now;
        cur.status='signed';
      }
    }else if(cur.status==='ready'&&!cur.updatedAt){
      cur.updatedAt=now;
    }
  });
  const snapAfter=orderDocsAssignComparableSnap(o);
  const autoInv=typeof tryAutoCreateCustomerInvoiceForOrder==='function'?tryAutoCreateCustomerInvoiceForOrder(o):null;
  if(snapBefore===snapAfter) return !!autoInv;
  if(typeof bumpDataEpochAuto==='function') bumpDataEpochAuto('doc-assign-sync', o.id);
  else if(typeof bumpDataEpoch==='function') bumpDataEpoch('doc-assign-sync');
  return true;
}

function customerOrderDocStatus(kind, o){
  ensureOrderDocs(o);
  if(kind==='invoice'){
    const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(o.id):null;
    const ready=typeof invoiceReadyForCustomer==='function'?invoiceReadyForCustomer(o, inv):!!(inv&&inv.amount>0);
    if(!inv){
      const can=typeof orderReadyForCustomerInvoice==='function'&&orderReadyForCustomerInvoice(o);
      return {label:can?'Не выставлен':'После назначения и договор‑заявки', cls:'draft', available:false};
    }
    if(!ready) return {label:'После согласования цены', cls:'draft', available:false};
    return {label:'Готов', cls:'ready', available:true};
  }
  if(kind==='framework'){
    const co=findCompanyById(o.customerId);
    const st=customerFrameworkContractStatus(co);
    return {label:customerFrameworkContractLabel(st), cls:st==='signed'?'signed':st==='pending'?'sent':'draft', available:true};
  }
  if(kind==='act'){
    if(!looksClosedOrder(o)) return {label:'После закрытия заказа', cls:'draft', available:false};
    return {label:'Готов', cls:'ready', available:true};
  }
  if(kind==='paperTn'){
    if(!orderHasDriverVehicleAssigned(o)) return {label:'После назначения ТС', cls:'draft', available:false};
    return {label:'Бланк для печати', cls:'ready', available:true};
  }
  if(kind==='etrn'){
    const et=o.etrn;
    if(!orderHasDriverVehicleAssigned(o)) return {label:'После назначения ТС', cls:'draft', available:false};
    if(!et) return {label:'Перед выездом', cls:'draft', available:false};
    if(typeof customerEtrnT1Pending==='function'&&customerEtrnT1Pending(o)){
      const lbl=typeof customerCanSignEtrnT1==='function'&&customerCanSignEtrnT1(o)?'Ждёт подпись T1':'Ждёт грузоотправителя';
      return {label:lbl, cls:'sent', available:true};
    }
    if(orderEtrnTransportActive&&orderEtrnTransportActive(o)) return {label:'У водителя (QR)', cls:'ready', available:true};
    const st=et.status||'draft';
    const lbl=st==='signed'||st==='completed'?'Готов':st==='draft'?'Черновик':'В работе';
    return {label:lbl, cls:st==='draft'?'draft':'ready', available:true};
  }
  if(kind==='application'||kind==='transportApp'){
    if(!orderHasDriverVehicleAssigned(o) && kind==='application'){
      const st=o.docs.application.status;
      if(st==='ready'||st==='sent'||st==='signed') return {label:docStatusLabel(st), cls:st, available:true};
      return {label:'После назначения ТС', cls:'draft', available:false};
    }
    if(!orderHasDriverVehicleAssigned(o)){
      return {label:'После назначения ТС и водителя', cls:'draft', available:false};
    }
    const st=o.docs[kind].status||'draft';
    return {label:docStatusLabel(st), cls:st, available:st!=='draft'};
  }
  const st=o.docs[kind]&&o.docs[kind].status||'draft';
  return {label:docStatusLabel(st), cls:st, available:st!=='draft'};
}
function customerPaperTnOrderHintHtml(o){
  if(!o) return '';
  if(typeof orderTransportDocUsesEtrn==='function'&&orderTransportDocUsesEtrn(o)) return '';
  return `<p class="meta cust-paper-tn-hint">Документ: бумажная ТН</p>`;
}
function customerOrderDocumentsHtml(o){
  const sid=(typeof orderSpaceId==='function'?orderSpaceId(o):null)||o.spaceId||null;
  const sp=sid&&typeof findSpaceById==='function'?findSpaceById(sid):null;
  const etrnFnOn=!sp||typeof cabinetFunctionEnabledForUi!=='function'||cabinetFunctionEnabledForUi('docs','etrn_flow',sp);
  const tnFnOn=!sp||typeof cabinetFunctionEnabledForUi!=='function'||cabinetFunctionEnabledForUi('docs','tn_print',sp);
  let usesEtrn=typeof orderTransportDocUsesEtrn==='function'?orderTransportDocUsesEtrn(o):true;
  if(!etrnFnOn) usesEtrn=false;
  const items=[
    {id:'invoice', title:'Счёт на оплату'},
    {id:'framework', title:'Рамочный договор'},
    {id:'application', title:'Заявка на перевозку'},
    {id:'transportApp', title:'Договор‑заявка'},
    usesEtrn
      ?{id:'etrn', title:'ЭТрН'}
      :{id:'paperTn', title:'Транспортная накладная (бумажная)'},
    {id:'act', title:'Акт выполненных работ'}
  ];
  const email=customerContactEmail(o);
  const rows=items.map(it=>{
    const st=customerOrderDocStatus(it.id, o);
    let mainBtn='';
    if(it.id==='paperTn'){
      mainBtn=st.available&&tnFnOn
        ?`<button type="button" class="secondary cust-doc-print-tn" data-order-id="${esc(o.id)}">Печать бланка</button>`
        :`<span class="hint">—</span>`;
    }else{
      mainBtn=st.available
        ?`<button type="button" class="secondary cust-doc-open" data-order-id="${esc(o.id)}" data-doc-kind="${esc(it.id)}">Открыть</button>`
        :`<span class="hint">—</span>`;
    }
    let etrnSignBtn='';
    if(usesEtrn&&it.id==='etrn'&&typeof customerEtrnT1Pending==='function'&&customerEtrnT1Pending(o)
      &&typeof customerCanSignEtrnT1==='function'&&customerCanSignEtrnT1(o)){
      etrnSignBtn=`<button type="button" class="primary cust-etrn-t1-sign" data-order-id="${esc(o.id)}">Подписать T1</button>`;
    }
    const mailBtn=email&&it.id!=='paperTn'&&documentEmailCanSend(it.id, o)
      ?`<button type="button" class="secondary cust-doc-email" data-order-id="${esc(o.id)}" data-doc-kind="${esc(it.id)}">На email</button>`
      :'';
    return `<div class="cust-doc-row">
      <div><span class="cust-doc-name">${esc(it.title)}</span>
      <span class="doc-status ${esc(st.cls)}">${esc(st.label)}</span></div>
      <div class="cust-doc-actions">${etrnSignBtn}${mainBtn}${mailBtn}</div>
    </div>`;
  }).join('');
  const etrnHint=(usesEtrn&&typeof customerEtrnT1Pending==='function'&&customerEtrnT1Pending(o))
    ?'<p class="hint">ЭТрН — электронная транспортная накладная. T1 подписывает грузоотправитель здесь кнопкой «Подписать T1», не путать с «Договор‑заявкой».</p>'
    :'';
  const paperHint=!usesEtrn?customerPaperTnOrderHintHtml(o):'';
  const emailHint=email?`<p class="hint cust-doc-email-hint">Документы можно отправить на ${esc(email)}</p>`:'';
  return `<div class="cust-order-docs">${paperHint}${etrnHint}${emailHint}${rows}</div>`;
}
function customerContactEmail(o){
  const co=o&&findCompanyById(o.customerId);
  if(!co) return '';
  const contacts=Array.isArray(co.contacts)?co.contacts:[];
  const portalPhone=currentCustomer&&currentCustomer.phone;
  let c=contacts.find(x=>portalPhone&&x.phone&&samePhone(x.phone, portalPhone));
  if(!c) c=contacts.find(x=>x.isPrimary)||contacts[0];
  const fromContact=c&&(c.email||c.mail);
  if(fromContact&&String(fromContact).includes('@')) return String(fromContact).trim();
  if(co.email&&String(co.email).includes('@')) return String(co.email).trim();
  return '';
}
function samePhone(a,b){
  const da=String(a||'').replace(/\D/g,'').slice(-10);
  const db=String(b||'').replace(/\D/g,'').slice(-10);
  return da&&db&&da===db;
}
function documentEmailCanSend(kind, o){
  if(!customerContactEmail(o)) return false;
  if(kind==='invoice'){
    const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(o.id):null;
    return !!(inv&&typeof invoiceReadyForCustomer==='function'&&invoiceReadyForCustomer(o, inv));
  }
  if(kind==='framework') return true;
  if(kind==='etrn') return !!o.etrn;
  if(kind==='act') return looksClosedOrder(o);
  if(kind==='application'||kind==='transportApp') return orderHasDriverVehicleAssigned(o);
  return false;
}
function documentEmailSubject(kind, o){
  const titles={invoice:'Счёт',framework:'Договор',application:'Заявка',transportApp:'Договор-заявка',etrn:'ЭТрН',act:'Акт'};
  return `АРМАДА: ${titles[kind]||'Документ'} по заявке №${o.sequentialNumber||'—'}`;
}
function documentEmailBody(kind, o){
  const base=(typeof location!=='undefined'&&location.origin)?location.origin:'https://app.armada.sx';
  const portal=`${base}/z/`;
  const lines=[
    `Здравствуйте!`,
    ``,
    `По заявке №${o.sequentialNumber||'—'} (${routeText(o)||'маршрут'}) подготовлен документ: ${documentEmailSubject(kind,o).replace(/^АРМАДА: /,'')}.`,
    ``,
    `Скачать в личном кабинете: ${portal}`,
    `Вкладка «Бух доки» → документы по заявке.`,
    ``,
    `С уважением, АРМАДА`
  ];
  if(kind==='invoice'){
    const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(o.id):null;
    if(inv) lines.splice(4,0,`Счёт №${inv.number} на сумму ${fmt(inv.amountRub||0)} ₽.`);
  }
  return lines.join('\n');
}
function logDocumentEmailSent(orderId, kind, email){
  if(!Array.isArray(state.documentEmailLog)) state.documentEmailLog=[];
  state.documentEmailLog.push({ id:uuid(), orderId, kind, email, at:new Date().toISOString() });
  if(state.documentEmailLog.length>200) state.documentEmailLog=state.documentEmailLog.slice(-200);
  if(typeof persist==='function') persist();
}
