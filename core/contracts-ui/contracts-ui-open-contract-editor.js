/* Функции из contracts-ui.js (openContractEditor, orderContractsDetailHtml, wireOrderContractsDetail) — перенесено без изменений, фаза 7.4. Грузится ДО contracts-ui.js. */

function openContractEditor(contract, opts){
  opts=opts||{};
  const box=$('co-contract-editor')||$('contract-editor');
  if(!box){ alert('Редактор договоров недоступен'); return; }
  const c=contract?normalizeContract(contract):normalizeContract({
    id:uuid(),
    contractNumber:nextMainContractNumber(),
    contractDate:new Date().toISOString().slice(0,10),
    ourCompanyId:resolveOurCompanyIdForSpace(typeof catalogViewSpaceId==='function'?catalogViewSpaceId():currentSpaceId()),
    counterpartyId:opts.companyId||opts.counterpartyId||null,
    status:'draft',
    type:'carriage',
    subject:'Договор перевозки грузов',
    autorenew:true,
    edo:true
  });
  if(!c.ourCompanyId){
    const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
    if(my) c.ourCompanyId=my.id;
  }
  box.classList.add('show');
  if(typeof setCatalogEditorOpen==='function') setCatalogEditorOpen(true);
  const cp=findCompanyById(c.counterpartyId);
  const our=findCompanyById(c.ourCompanyId);
  const isMgr=typeof canManageContractTemplates==='function'&&canManageContractTemplates(c.spaceId);
  const fileMeta=typeof contractFileMeta==='function'?contractFileMeta(c):{has:false,isPdf:false,label:'',sizeLabel:''};
  const trips=(state.contracts||[]).filter(x=>x.parentContractId===c.id||x.orderId&&c.orderId===x.orderId);
  const linkedOrders=(state.orders||[]).filter(o=>o.contractId===c.id||o.tripContractId===c.id);
  box.innerHTML=`
    <div class="row co-editor-span-full" style="align-items:center;margin-bottom:6px">
      <h3 style="margin:0;flex:1;font-size:.95rem">Договор ${esc(c.contractNumber||'')}</h3>
      <button type="button" class="icon-btn" id="contract-editor-close" title="Закрыть">×</button>
    </div>
    <label>Номер</label><input id="ctr-number" value="${esc(c.contractNumber)}" />
    <label>Дата</label><input id="ctr-date" value="${esc(c.contractDate)}" placeholder="ГГГГ-ММ-ДД" />
    <label>Действует до</label><input id="ctr-valid-until" value="${esc(c.validUntil||'')}" placeholder="ГГГГ-ММ-ДД (пусто — бессрочный)" />
    <p class="hint" id="ctr-valid-hint">${c.validUntil?'Срок действия: '+esc(contractExpiryShort(c)):'Срок не указан — договор бессрочный.'}</p>
    <label>Наша фирма</label><input id="ctr-our" value="${esc(our&&our.name||c.ourCompanyId||'')}" readonly />
    <label>Контрагент</label><input id="ctr-cp" value="${esc(cp&&cp.name||c.counterpartyId||'')}" readonly />
    <label>Тип</label>
    <select id="ctr-type">
      <option value="carriage" ${c.type==='carriage'?'selected':''}>Перевозка</option>
      <option value="services" ${c.type==='services'?'selected':''}>Услуги</option>
      <option value="agency" ${c.type==='agency'?'selected':''}>Агентский</option>
    </select>
    <label>Предмет</label><input id="ctr-subject" value="${esc(c.subject||'')}" />
    <label>Срок оплаты</label>
    <select id="ctr-pay-mode">
      ${[['bank_days_after_end','Банковских дней с даты окончания перевозки'],['calendar_days_after_end','Календарных дней с даты окончания перевозки'],['per_order','По заявке (срок в каждой заявке)'],['month_day','До N-го числа следующего месяца'],['prepay','Предоплата 100% до погрузки'],['fact','По факту (после документов)'],['custom','Свой текст']].map(([v,l])=>`<option value="${v}" ${((c.paymentTerms&&c.paymentTerms.mode)||'per_order')===v?'selected':''}>${l}</option>`).join('')}
    </select>
    <label>Срок, дней</label><input id="ctr-pay-days" inputmode="numeric" value="${esc(String(c.paymentTerms&&c.paymentTerms.days!=null?c.paymentTerms.days:''))}" placeholder="например 4" />
    <label>Условия оплаты (текст для договора)</label><input id="ctr-pay-desc" value="${esc(c.paymentTerms&&c.paymentTerms.description||'')}" placeholder="пусто — сформируем по сроку" />
    <label>Направление</label>
    <select id="ctr-direction">
      <option value="outgoing" ${c.direction!=='incoming'?'selected':''}>Исходящий (наш, отправляем на подпись)</option>
      <option value="incoming" ${c.direction==='incoming'?'selected':''}>Входящий (прислали нам)</option>
    </select>
    <label>Входящий № / дата (если прислали нам)</label>
    <div class="row" style="gap:6px">
      <input id="ctr-incoming-number" value="${esc(c.incomingNumber||'')}" placeholder="№ из документа" ${c.direction==='incoming'?'':'disabled'} />
      <input id="ctr-incoming-date" value="${esc(c.incomingDate||'')}" placeholder="ГГГГ-ММ-ДД" ${c.direction==='incoming'?'':'disabled'} />
    </div>
    <label>Статус</label>
    <select id="ctr-status">
      <option value="draft" ${c.status==='draft'?'selected':''}>Черновик</option>
      <option value="sent" ${c.status==='sent'?'selected':''}>На подписании</option>
      <option value="active" ${c.status==='active'?'selected':''}>Действует</option>
      <option value="terminated" ${c.status==='terminated'?'selected':''}>Расторгнут</option>
    </select>
    <label>Подпись</label>
    <select id="ctr-sig-type">
      <option value="paper" ${c.signatureType==='paper'?'selected':''}>Бумага (скан)</option>
      <option value="ukep" ${c.signatureType==='ukep'?'selected':''}>УКЭП (ЭДО)</option>
      <option value="both" ${c.signatureType==='both'?'selected':''}>Скан + ЭДО</option>
    </select>
    <div class="row co-editor-span-full" style="gap:14px;flex-wrap:wrap;align-items:center;margin-top:2px">
      <label class="check" style="width:auto;cursor:pointer"><input type="checkbox" id="ctr-autorenew" ${c.autorenew?'checked':''}/> Автопродление</label>
      <label class="check" style="width:auto;cursor:pointer"><input type="checkbox" id="ctr-edo" ${c.edo?'checked':''}/> ЭДО (УКЭП)</label>
    </div>
    <div class="row co-editor-span-full" style="gap:8px;flex-wrap:wrap;margin-top:8px">
      <label class="secondary" style="width:auto;cursor:pointer;padding:8px 12px">
        <input type="file" id="ctr-scan-file" accept=".pdf,.jpg,.jpeg,.png,image/*,application/pdf" hidden />
        Прикрепить файл (PDF/JPG)
      </label>
      <button type="button" class="secondary" id="ctr-edo-sign" style="width:auto">Подписать УКЭП (ЭДО)</button>
      ${c.fileUrl?`<button type="button" class="secondary" id="ctr-open-scan" style="width:auto">${fileMeta.isPdf?'Открыть PDF':'Открыть скан'}</button>`:''}
      ${isMgr?'<button type="button" class="secondary" id="ctr-template" style="width:auto">Шаблон договора</button>':''}
    </div>
    <p class="hint">${fileMeta.has?`Файл договора: ${esc(fileMeta.isPdf?'PDF':'скан')}${fileMeta.sizeLabel?` (${esc(fileMeta.sizeLabel)})`:''}.`:''}${c.edoId?` ЭДО: ${esc(c.edoId)}`:''}${c.signedAt?` · подписан ${esc(typeof dateTime==='function'?dateTime(c.signedAt):c.signedAt)}`:''}</p>
    ${linkedOrders.length?`<h4>Связанные заявки</h4><ul class="hint">${linkedOrders.slice(0,8).map(o=>`<li>№${esc(o.sequentialNumber)} ${esc(o.customer||'')}</li>`).join('')}</ul>`:''}
    ${trips.length?`<h4>Договоры-заявки</h4><ul class="hint">${trips.map(t=>`<li>${esc(t.contractNumber)}</li>`).join('')}</ul>`:''}
    <button type="button" class="primary cat-add-btn" id="ctr-generate" style="margin-top:10px">Сформировать договор</button>
    <button type="button" class="primary cat-add-btn" id="ctr-save" style="margin-top:10px">Сохранить договор</button>
  `;
  // карточка договора — в правой колонке (ПК); на мобиле/если вне экрана — подкручиваем к ней
  const reveal=()=>{ try{ box.scrollIntoView({behavior:'smooth',block:'nearest'}); }catch(_){} };
  if(typeof requestAnimationFrame==='function') requestAnimationFrame(()=>setTimeout(reveal,30)); else setTimeout(reveal,30);
  const dirSel=$('ctr-direction');
  if(dirSel) dirSel.onchange=()=>{
    const inc=dirSel.value==='incoming';
    ['ctr-incoming-number','ctr-incoming-date'].forEach(id=>{ const el=$(id); if(el) el.disabled=!inc; });
  };
  $('contract-editor-close').onclick=()=>{
    box.classList.remove('show');
    box.innerHTML='';
    const coEd=$('co-editor');
    const coOpen=coEd&&coEd.classList.contains('show');
    if(typeof setCatalogEditorOpen==='function') setCatalogEditorOpen(!!coOpen);
  };
  const fileIn=$('ctr-scan-file');
  if(fileIn){
    fileIn.onchange=()=>{
      const f=fileIn.files&&fileIn.files[0];
      if(!f) return;
      const reader=new FileReader();
      reader.onload=()=>{
        try{ upsertContract(collectContractForm()); }catch(_){}
        attachContractScanFile(c.id, reader.result);
        openContractEditor(findContractById(c.id), opts);
      };
      reader.readAsDataURL(f);
    };
  }
  $('ctr-edo-sign')&&($('ctr-edo-sign').onclick=()=>{
    try{ upsertContract(collectContractForm()); }catch(_){}
    signContractViaEdo(c.id);
    openContractEditor(findContractById(c.id), opts);
  });
  $('ctr-open-scan')&&($('ctr-open-scan').onclick=()=>{
    if(typeof openContractFile==='function') openContractFile(findContractById(c.id)||c);
  });
  function collectContractForm(){ return {
    id:c.id,
    contractNumber:($('ctr-number').value||'').trim()||c.contractNumber,
    contractDate:($('ctr-date').value||'').trim()||c.contractDate,
    validUntil:contractDateOnly(($('ctr-valid-until')||{}).value||''),
    direction:(($('ctr-direction')||{}).value||'outgoing'),
    incomingNumber:((($('ctr-incoming-number')||{}).value||'').trim()),
    incomingDate:contractDateOnly((($('ctr-incoming-date')||{}).value||'')),
    ourCompanyId:c.ourCompanyId,
    counterpartyId:c.counterpartyId,
    type:($('ctr-type').value||'carriage'),
    subject:($('ctr-subject').value||'').trim(),
    paymentTerms:{
      mode:(($('ctr-pay-mode')||{}).value||'per_order'),
      days:(($('ctr-pay-days')||{}).value!==''?+($('ctr-pay-days').value):null),
      description:($('ctr-pay-desc').value||'').trim()
    },
    autorenew:!!(($('ctr-autorenew')||{}).checked),
    edo:!!(($('ctr-edo')||{}).checked),
    status:($('ctr-status').value||'draft'),
    signatureType:($('ctr-sig-type').value||'paper'),
    signedAt:c.signedAt,
    fileUrl:c.fileUrl,
    edoId:c.edoId,
    parentContractId:c.parentContractId,
    orderId:c.orderId,
    spaceId:c.spaceId
  }; }
  function saveContractForm(){
    const saved=upsertContract(collectContractForm());
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('contract-save');
    if(typeof persist==='function') persist();
    return saved;
  }
  $('ctr-template')&&($('ctr-template').onclick=()=>{
    if(typeof openContractTemplateEditor==='function') openContractTemplateEditor(c.spaceId);
  });
  $('ctr-generate')&&($('ctr-generate').onclick=()=>{
    const saved=saveContractForm();
    if(typeof flashCatOk==='function') flashCatOk('Договор сохранён');
    if(saved&&typeof openContractPreviewModal==='function') openContractPreviewModal(saved,{fromJournal:!!opts.fromJournal});
    else openContractEditor(saved, opts);
  });
  $('ctr-save').onclick=()=>{
    const saved=saveContractForm();
    if(typeof flashCatOk==='function') flashCatOk('Договор сохранён');
    if(opts.fromJournal&&typeof openCatalogs==='function') openCatalogs();
    else openContractEditor(saved, opts);
  };
}

function orderContractsDetailHtml(o){
  if(!o) return '';
  migrateContractsRegistry();
  const cpId=cpIdFromOrder(o);
  const mains=cpId?contractsForCounterparty(cpId):[];
  const curMain=o.contractId||'';
  const trip=o.tripContractId?findContractById(o.tripContractId):findContractById(`ctr-mig-trip-${o.id}`);
  const main=curMain?findContractById(curMain):mains.find(c=>c.status==='active')||mains[0];
  const pay=main&&main.paymentTerms?main.paymentTerms:(trip&&trip.paymentTerms);
  const opts=mains.map(c=>`<option value="${esc(c.id)}" ${c.id===curMain?'selected':''}>${esc(c.contractNumber)} · ${esc(contractStatusLabel(c.status))}</option>`).join('');
  return `<section class="form-section" id="order-contracts-section">
    <h2 class="form-section-title">Договоры</h2>
    <div class="form-fields">
      <label for="d-main-contract">Основной договор</label>
      <select id="d-main-contract">
        <option value="">— не выбран —</option>
        ${opts||''}
      </select>
      <p class="hint">Договор-заявка: <strong>${esc(trip&&trip.contractNumber||'—')}</strong>${trip&&trip.signedAt?` · ${esc(typeof dateTime==='function'?dateTime(trip.signedAt):trip.signedAt)}`:''}</p>
      ${pay?`<p class="hint">Оплата: ${esc(contractPaymentTermText(pay)||(pay.description||''))}</p>`:''}
      ${trip?`<button type="button" class="secondary" id="d-open-trip-contract" style="width:auto">Открыть договор-заявку</button>`:''}
      ${main?`<button type="button" class="secondary" id="d-open-main-contract" style="width:auto;margin-left:6px">Открыть основной договор</button>`:''}
    </div>
  </section>`;
}

function wireOrderContractsDetail(o){
  const mainSel=$('d-main-contract');
  if(mainSel) mainSel.onchange=()=>{ o.contractId=mainSel.value||null; };
  $('d-open-trip-contract')&&($('d-open-trip-contract').onclick=()=>{
    const t=o.tripContractId?findContractById(o.tripContractId):findContractById(`ctr-mig-trip-${o.id}`);
    if(t) openContractEditor(t,{});
  });
  $('d-open-main-contract')&&($('d-open-main-contract').onclick=()=>{
    const m=o.contractId?findContractById(o.contractId):null;
    if(m) openContractEditor(m,{});
  });
}
