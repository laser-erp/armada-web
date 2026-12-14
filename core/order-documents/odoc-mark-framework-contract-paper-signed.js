/* Функции из order-documents.js (markFrameworkContractPaperSigned, frameworkContractPanelHtml, wireFrameworkContractPanel, customerFrameworkContractSigned …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function markFrameworkContractPaperSigned(customerCo, side, signedByName){
  if(!customerCo) return null;
  const carrier=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  let fc=normalizeFrameworkContract(customerCo.frameworkContract);
  if(!fc.carrierId&&carrier) fc.carrierId=carrier.id;
  if(!fc.carrierName&&carrier) fc.carrierName=carrier.name||'';
  fc.documentGeneratedAt=fc.documentGeneratedAt||new Date().toISOString();
  const who=String(signedByName||'').trim()||(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.name)||'';
  const at=new Date().toISOString();
  if(side==='partner'||side==='customer'){
    fc.partnerSignedAt=at;
    fc.partnerSignedBy=who;
  } else {
    fc.ourSignedAt=at;
    fc.ourSignedBy=who;
  }
  fc=syncFrameworkContractSignedState(fc);
  if(fc.status==='signed') fc.signMethod=fc.signMethod||'paper';
  customerCo.frameworkContract=fc;
  customerCo.contractSigned=fc.status==='signed';
  upsertCompany(customerCo);
  bumpDataEpoch('framework-contract-paper');
  if(typeof persist==='function') persist();
  return customerCo;
}
function frameworkContractPanelHtml(customerCo){
  if(!customerCo) return '';
  const fc=normalizeFrameworkContract(customerCo.frameworkContract);
  const lbl=frameworkContractStatusLabel(customerCo);
  const lines=[
    fc.documentGeneratedAt?`PDF: ${typeof dateTime==='function'?dateTime(fc.documentGeneratedAt):fc.documentGeneratedAt}`:null,
    fc.ourSignedAt?`Мы: ${typeof dateTime==='function'?dateTime(fc.ourSignedAt):fc.ourSignedAt}${fc.ourSignedBy?` · ${fc.ourSignedBy}`:''}`:null,
    fc.partnerSignedAt?`Заказчик: ${typeof dateTime==='function'?dateTime(fc.partnerSignedAt):fc.partnerSignedAt}${fc.partnerSignedBy?` · ${fc.partnerSignedBy}`:''}`:null
  ].filter(Boolean).join('<br>');
  const edoReady=!!(state.settings&&state.settings.epdOperator);
  return `<p class="hint">Статус: <strong>${esc(lbl)}</strong></p>
    ${lines?`<p class="hint">${lines}</p>`:''}
    <p class="hint">PDF → печать → подпись с печатью. ЭДО — когда оператор подключён.</p>
    <div class="framework-contract-actions">
      <button type="button" class="secondary" data-fw-pdf="${esc(customerCo.id)}">PDF договора</button>
      <button type="button" class="secondary" data-fw-print="${esc(customerCo.id)}">Печать</button>
      <button type="button" class="secondary" data-fw-our-sign="${esc(customerCo.id)}" ${fc.ourSignedAt?'disabled':''}>Мы подписали (бумага)</button>
      <button type="button" class="secondary" data-fw-partner-sign="${esc(customerCo.id)}" ${fc.partnerSignedAt?'disabled':''}>Заказчик подписал</button>
      <button type="button" class="secondary" data-fw-edo="${esc(customerCo.id)}" ${edoReady?'':'disabled'} title="${edoReady?'':'Подключите оператора ЭДО'}">Через ЭДО</button>
    </div>`;
}
function wireFrameworkContractPanel(customerCo, root){
  const box=root||document;
  if(!customerCo||!customerCo.id) return;
  const carrier=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  const coId=customerCo.id;
  const refresh=()=>{
    const host=$('co-framework-contract');
    const fresh=findCompanyById(coId)||customerCo;
    if(host&&typeof frameworkContractPanelHtml==='function') host.innerHTML=frameworkContractPanelHtml(fresh);
    wireFrameworkContractPanel(fresh, root);
  };
  const pdfBtn=box.querySelector(`[data-fw-pdf="${coId}"]`);
  if(pdfBtn) pdfBtn.onclick=()=>{
    const co=findCompanyById(coId);
    if(!co) return;
    let fc=normalizeFrameworkContract(co.frameworkContract);
    fc.documentGeneratedAt=new Date().toISOString();
    if(carrier){ fc.carrierId=carrier.id; fc.carrierName=carrier.name||''; }
    co.frameworkContract=fc;
    upsertCompany(co);
    if(typeof persist==='function') persist();
    openFrameworkContractPrint(co, carrier);
    refresh();
  };
  const prBtn=box.querySelector(`[data-fw-print="${coId}"]`);
  if(prBtn) prBtn.onclick=()=>{ const co=findCompanyById(coId); if(co) openFrameworkContractPrint(co, carrier); };
  const ourBtn=box.querySelector(`[data-fw-our-sign="${coId}"]`);
  if(ourBtn) ourBtn.onclick=()=>{
    markFrameworkContractPaperSigned(findCompanyById(coId), 'our', typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.name);
    refresh();
  };
  const ptBtn=box.querySelector(`[data-fw-partner-sign="${coId}"]`);
  if(ptBtn) ptBtn.onclick=()=>{
    const nm=prompt('ФИО подписанта заказчика (необязательно)')||'';
    markFrameworkContractPaperSigned(findCompanyById(coId), 'partner', nm);
    refresh();
  };
  const edoBtn=box.querySelector(`[data-fw-edo="${coId}"]`);
  if(edoBtn) edoBtn.onclick=()=>{
    alert('Подписание рамочного договора через ЭДО — в следующем обновлении. Пока: PDF и подпись на бумаге с печатью.');
  };
}
function customerFrameworkContractSigned(co){
  if(!co) return false;
  if(co.contractSigned) return true;
  const fc=normalizeFrameworkContract(co.frameworkContract);
  return fc.status==='signed';
}
function customerFrameworkContractStatus(co){
  if(customerFrameworkContractSigned(co)) return 'signed';
  const fc=normalizeFrameworkContract(co&&co.frameworkContract);
  if(fc.status==='pending'||fc.status==='pending_sign') return 'pending';
  return 'none';
}
function customerFrameworkContractLabel(st){
  if(st==='signed') return 'Подписан';
  if(st==='pending') return 'Ожидает подписания';
  return 'Не оформлен';
}
function ensureCustomerFrameworkContract(customerCo, carrierCo){
  if(!customerCo) return null;
  const signed=customerFrameworkContractSigned(customerCo);
  if(signed) return customerCo;
  let fc=normalizeFrameworkContract(customerCo.frameworkContract);
  if(fc.status==='none'){
    fc={
      status:'pending',
      carrierId:carrierCo&&carrierCo.id||fc.carrierId||null,
      carrierName:carrierCo&&carrierCo.name||fc.carrierName||'',
      sentAt:new Date().toISOString(),
      signedAt:null,
      signedBy:''
    };
    customerCo.frameworkContract=fc;
    customerCo.contractSigned=false;
    upsertCompany(customerCo);
    bumpDataEpoch('framework-contract-pending');
  }
  return customerCo;
}
function signCustomerFrameworkContract(customerId, signedByName){
  const co=findCompanyById(customerId);
  if(!co) return false;
  const fc=normalizeFrameworkContract(co.frameworkContract);
  co.contractSigned=true;
  co.frameworkContract={
    ...fc,
    status:'signed',
    signedAt:new Date().toISOString(),
    signedBy:String(signedByName||'').trim()
  };
  upsertCompany(co);
  bumpDataEpoch('framework-contract-signed');
  if(typeof persist==='function') persist();
  return true;
}
function buildFrameworkContractBody(customerCo, carrierCo){
  const sid=(carrierCo&&carrierCo.spaceId)||(customerCo&&customerCo.spaceId)||(typeof currentSpaceId==='function'?currentSpaceId():null);
  if(typeof buildOrderDocFromTemplate==='function'&&sid&&hasCustomDocTemplate(sid,'framework')){
    const demoOrder={customerId:customerCo&&customerCo.id,customer:customerCo&&customerCo.name,ownCompanyId:carrierCo&&carrierCo.id,ownCompanyName:carrierCo&&carrierCo.name,spaceId:sid,sequentialNumber:'—',createdAt:new Date().toISOString()};
    return buildOrderDocFromTemplate('framework', demoOrder, sid);
  }
  const customer=customerCo?resolveParty(customerCo.id, customerCo.name, customerCo.spaceId):{name:'—',inn:'',address:''};
  const carrier=resolveParty(carrierCo&&carrierCo.id, carrierCo&&carrierCo.name, carrierCo&&carrierCo.spaceId);
  const fc=normalizeFrameworkContract(customerCo&&customerCo.frameworkContract);
  const signedLine=fc.signedAt?`<p class="muted">Подписан в системе: ${esc(dateTime(fc.signedAt))}${fc.signedBy?` · ${esc(fc.signedBy)}`:''}</p>`:'';
  return `
    <div class="doc-head">
      <div class="brand">АРМАДА</div>
      <h1>Договор на оказание транспортно‑экспедиционных услуг</h1>
      <div class="muted">рамочный · между заказчиком и перевозчиком</div>
    </div>
    ${signedLine}
    <h2>1. Стороны</h2>
    <p><strong>Заказчик:</strong></p>${partyLinesHtml(customer)}
    <p><strong>Перевозчик:</strong></p>${partyLinesHtml(carrier)}
    <h2>2. Предмет</h2>
    <p>Перевозчик обязуется по заявкам Заказчика оказывать услуги автомобильной перевозки грузов, а Заказчик — принимать и оплачивать услуги на условиях настоящего договора и отдельных заявок (договоров‑заявок) в системе АРМАДА.</p>
    <h2>3. Порядок работы</h2>
    <p>3.1. Заказчик направляет заявку через портал или иным согласованным способом.<br>
    3.2. Стоимость, маршрут, сроки подачи ТС и иные условия конкретной перевозки фиксируются в заявке на перевозку / договоре‑заявке.<br>
    3.3. Электронные документы (счёт, заявка, ЭТрН) формируются в личном кабинете.</p>
    <h2>4. Оплата</h2>
    <p>Оплата производится по счёту Перевозчика в сроки, указанные в заявке. Форма расчётов — безналичный перевод или иная, согласованная сторонами.</p>
    <h2>5. Электронное взаимодействие</h2>
    <p>Настоящий договор может быть принят Заказчиком путём проставления отметки «Согласен с условиями» в портале с фиксацией даты и времени. Полноценная квалифицированная подпись — через оператора ЭДО (Контур, СБИС, Диадок) после подключения интеграции.</p>
    <h2>6. Срок</h2>
    <p>Договор действует с даты подписания до расторжения любой из сторон с уведомлением за 30 календарных дней.</p>
    <div class="sign">
      <div>Заказчик _______________ / _______________ <span class="muted">(печать)</span></div>
      <div>Перевозчик _______________ / _______________ <span class="muted">(печать)</span></div>
    </div>`;
}
function openFrameworkContractPrint(customerCo, carrierCo){
  const title=`Договор · ${customerCo&&customerCo.name||'заказчик'}`;
  openPrintHtml(title, buildFrameworkContractBody(customerCo, carrierCo));
}

function orderDriverVehicleDocPhotos(o){
  if(!o) return [];
  // №124: фото документов водителя — из карточки водителя (кто её видит), не из заявки
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  const drv=(typeof driverRecordForOrder==='function'?driverRecordForOrder(o, firmId):null)||{};
  return [
    {src:drv.passportPhoto||o.driverPassportPhoto, label:'Паспорт'},
    {src:drv.passportRegPhoto||o.driverPassportRegPhoto, label:'Прописка'},
    {src:drv.licensePhotoFront||o.driverLicensePhotoFront, label:'ВУ лицо'},
    {src:drv.licensePhotoBack||o.driverLicensePhotoBack, label:'ВУ оборот'},
    {src:o.vehicleStsPhoto, label:'СТС'}
  ].map(x=>({label:x.label, src:typeof docPhotoOrNull==='function'?docPhotoOrNull(x.src):null}))
    .filter(x=>x.src);
}
