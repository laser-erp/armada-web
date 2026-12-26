/* Функции из epd-sign.js (openEpdTitulSignSandboxPanel, openEpdTitulSign, applyEpdSignReturnFromUrl, epdSignPlaqueHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО epd-sign.js. */

function openEpdTitulSignSandboxPanel(orderId, titul, role, o, opts){
  opts=opts||{};
  titul=String(titul||'').toLowerCase();
  role=role||epdRoleForTitul(titul);
  const titLabel=typeof etrnTitulLabel==='function'?etrnTitulLabel(titul):titul.toUpperCase();
  const ctx=epdSignContextForRole(role);
  const op=epdOperatorInfo();
  const customerT1=role==='customer'&&titul==='t1';
  const prof=getEpdSignProfile(role, ctx.entityId);
  const needIssue=!customerT1&&(!prof||prof.status!=='active');
  const hint=customerT1
    ?'Тестовый режим: подпись T1 сохранится в заявке для проверки цепочки. Для реальной перевозки нужна КЭП грузоотправителя у оператора ЭДО; без КЭП на погрузке — бумажная транспортная накладная.'
    :(`${needIssue?`Сначала оформите ${EPD_SIGN_ROLES[role].kind==='pep'?'ПЭП':'КЭП'} — кнопка ниже. `:''}Тестовый режим: подпись имитируется, пока ${esc(op.name)} не подключён на сервере.`);
  const confirmLbl=customerT1?'Подписать T1':`Подписать ${esc(titul.toUpperCase())} (sandbox)`;
  const sandboxHtml=`<div class="epd-sandbox-card">
      <p><strong>${esc(titLabel)}</strong> · заказ № ${esc(o.sequentialNumber||'—')}</p>
      <p class="hint">${hint}</p>
      <button type="button" class="primary" id="epd-sandbox-confirm">${confirmLbl}</button>
      ${needIssue?`<button type="button" class="secondary" id="epd-sandbox-issue">КЭП через ${esc(op.name)} (браузер)</button>`:''}
    </div>`;
  openEpdSandboxPanel(sandboxHtml, {
    title:`ЭТрН · ${titLabel}`,
    onClose:()=>epdRefreshUi({ refreshDriverCabinet:role==='driver' })
  });
  const issueBtn=$('epd-sandbox-issue');
  if(issueBtn) issueBtn.onclick=async()=>{ await closeEpdOperatorShell({ refresh:false }); await openEpdSignUp(role, ctx.entityId); };
  const confirmBtn=$('epd-sandbox-confirm');
  if(confirmBtn) confirmBtn.onclick=()=>{
    if(typeof signEtrnTitul==='function'){
      const by=role==='customer'?(typeof orderShipperInfo==='function'?(orderShipperInfo(o).name||'грузоотправитель'):'грузоотправитель')
        :role==='carrier'?'перевозчик':(typeof DRIVER!=='undefined'&&DRIVER?DRIVER:'водитель');
      signEtrnTitul(orderId, titul, by, opts&&opts.etrnExternalId);
    }
    closeEpdOperatorShell({ refresh:true });
  };
  return true;
}

async function openEpdTitulSign(orderId, titul, role, opts){
  opts=opts||{};
  titul=String(titul||'').toLowerCase();
  role=role||epdRoleForTitul(titul);
  const o=(state&&state.orders||[]).find(x=>x.id===orderId);
  if(!o){ alert('Заказ не найден'); return false; }
  if(!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, { silent:true });
  if(role==='customer'&&titul==='t1'){
    if(typeof showCustomerEtrnT1SignDialog==='function') return showCustomerEtrnT1SignDialog(orderId);
    return openEpdTitulSignSandboxPanel(orderId, titul, role, o, opts);
  }
  const titLabel=typeof etrnTitulLabel==='function'?etrnTitulLabel(titul):titul.toUpperCase();
  const ctx=epdSignContextForRole(role);
  let url=await fetchEpdTitulSignUrl(orderId, titul, role);
  if(url&&!String(url).startsWith('sandbox://')&&!epdUrlMustOpenExternally(url)){
    return openEpdOperatorShell(url, {
      title:`ЭТрН · ${titLabel}`,
      lead:`Подпись титула через оператора. Документ остаётся в АРМАДА, подпись — у оператора ЭПД.`,
      pollRole:role, pollEntityId:ctx.entityId,
      onClose:async()=>{
        if(typeof fetchEtrnFromApi==='function'){
          const remote=await fetchEtrnFromApi(orderId);
          if(remote){ applyEtrnToOrder(o, remote); upsertOrder(o); persist(); }
        }
      }
    });
  }
  return openEpdTitulSignSandboxPanel(orderId, titul, role, o, opts);
}

function applyEpdSignReturnFromUrl(){
  try{
    const q=new URLSearchParams(location.search||'');
    const signFlag=String(q.get('epd-sign')||'').trim();
    if(signFlag!=='ok'&&signFlag!=='1') return;
    const role=String(q.get('role')||'').trim();
    const orderId=String(q.get('orderId')||'').trim();
    const titul=String(q.get('titul')||'').trim();
    if(role&&EPD_SIGN_ROLES[role]){
      const ctx=epdSignContextForRole(role);
      if(ctx.entityId) upsertEpdSignProfile(role, ctx.entityId, { status:'active', issuedAt:new Date().toISOString(), lastCheckedAt:new Date().toISOString() });
    }
    if(orderId&&titul&&typeof fetchEtrnFromApi==='function'){
      fetchEtrnFromApi(orderId).then(remote=>{
        if(!remote) return;
        const o=(state.orders||[]).find(x=>x.id===orderId);
        if(o){ applyEtrnToOrder(o, remote); upsertOrder(o); persist(); epdRefreshUi({}); }
      });
    }
    epdRefreshUi({});
  }catch(_){}
}

function epdSignPlaqueHtml(st, kindLabel){
  if(st==='active'){
    return `<div class="epd-sign-plaque epd-sign-plaque--active" role="status">
        <span class="epd-sign-plaque-icon" aria-hidden="true">✓</span>
        <div class="epd-sign-plaque-body">
          <strong>Подпись активна</strong>
          <span class="hint">${esc(kindLabel)} готова к использованию в документах и ЭТрН</span>
        </div>
      </div>`;
  }
  if(st==='pending'){
    return `<div class="epd-sign-plaque epd-sign-plaque--pending" role="status">
        <span class="epd-sign-plaque-icon" aria-hidden="true">…</span>
        <div class="epd-sign-plaque-body">
          <strong>Оформление не завершено</strong>
          <span class="hint">Завершите выпуск у оператора ЭПД</span>
        </div>
      </div>`;
  }
  if(st==='expired'){
    return `<div class="epd-sign-plaque epd-sign-plaque--expired" role="status">
        <span class="epd-sign-plaque-icon" aria-hidden="true">!</span>
        <div class="epd-sign-plaque-body">
          <strong>Подпись истекла</strong>
          <span class="hint">Выпустите ${esc(kindLabel)} заново</span>
        </div>
      </div>`;
  }
  return `<div class="epd-sign-plaque epd-sign-plaque--none" role="status">
      <span class="epd-sign-plaque-icon" aria-hidden="true">○</span>
      <div class="epd-sign-plaque-body">
        <strong>Подпись не оформлена</strong>
        <span class="hint">Нужна для подписания документов через оператора</span>
      </div>
    </div>`;
}

function epdSignButtonsHtml(st, role, ctx, kindLabel, opts){
  opts=opts||{};
  const short=!!opts.compact;
  const issueLbl=short?'Выпустить':`Выпустить ${kindLabel}`;
  const issueBtn=`<button type="button" class="primary epd-sign-open" data-epd-sign-role="${esc(role)}" data-epd-entity-id="${esc(ctx.entityId||'')}">${esc(issueLbl)}</button>`;
  const continueBtn=`<button type="button" class="primary epd-sign-open" data-epd-sign-role="${esc(role)}" data-epd-entity-id="${esc(ctx.entityId||'')}">Продолжить</button>`;
  const renewBtn=`<button type="button" class="primary epd-sign-open" data-epd-sign-role="${esc(role)}" data-epd-entity-id="${esc(ctx.entityId||'')}">Заново</button>`;
  const checkBtn=`<button type="button" class="secondary epd-sign-check" data-epd-sign-role="${esc(role)}" data-epd-entity-id="${esc(ctx.entityId||'')}">${short?'Статус':'Проверить'}</button>`;
  const resetBtn=`<button type="button" class="hint epd-sign-reset" data-epd-sign-role="${esc(role)}" data-epd-entity-id="${esc(ctx.entityId||'')}">Сброс</button>`;
  if(st==='active') return short?'':`${checkBtn}${resetBtn}`;
  if(st==='pending') return `${continueBtn}${checkBtn}`;
  if(st==='expired') return `${renewBtn}`;
  return `${issueBtn}`;
}

function epdSignActionsHtml(st, role, ctx, kindLabel){
  return `<div class="epd-sign-card-actions">${epdSignButtonsHtml(st, role, ctx, kindLabel)}</div>`;
}

function epdSignCustomerStripHtml(){
  if(typeof currentCustomer==='undefined'||!currentCustomer) return '';
  if(typeof customerOrders==='function'&&typeof customerEtrnT1Pending==='function'){
    if(customerOrders().some(o=>customerEtrnT1Pending(o))) return '';
  }
  const role='customer';
  const meta=EPD_SIGN_ROLES[role];
  const ctx=epdSignContextForRole(role);
  if(!ctx.entityId) return '';
  const prof=getEpdSignProfile(role, ctx.entityId);
  const st=prof&&prof.status||'none';
  const kindLabel=meta.kind==='pep'?'ПЭП':'КЭП';
  if(st==='active'){
    return `<div class="cust-alert-row cust-alert-row--ok" data-epd-sign-role="${esc(role)}">
        <span class="cust-alert-row-dot" aria-hidden="true"></span>
        <div class="cust-alert-row-main">
          <span class="cust-alert-row-label">${esc(kindLabel)}</span>
          <span class="cust-alert-row-sub">Подпись активна</span>
        </div>
      </div>`;
  }
  const subs={ none:`Выпустите ${kindLabel} для подписания документов`, pending:'Завершите выпуск у оператора', expired:`${kindLabel} истекла — выпустите заново` };
  const sub=subs[st]||subs.none;
  const actions=epdSignButtonsHtml(st, role, ctx, kindLabel, { compact:true });
  if(!actions) return '';
  return `<div class="cust-alert-row cust-alert-row--sign" data-epd-sign-role="${esc(role)}">
      <span class="cust-alert-row-dot" aria-hidden="true"></span>
      <div class="cust-alert-row-main">
        <span class="cust-alert-row-label">${esc(kindLabel)}</span>
        <span class="cust-alert-row-sub">${esc(sub)}</span>
      </div>
      <div class="cust-alert-row-actions">${actions}</div>
    </div>`;
}

function epdKonturOAuthStartUrl(spaceId){
  const sid=String(spaceId||'').trim()||(typeof currentSpaceId==='function'?currentSpaceId():'')||'';
  const base=(typeof API_BASE==='string'&&API_BASE)?String(API_BASE).replace(/\/$/,''):(`${location.origin}/armada-api`);
  return sid?`${base}/oauth/kontur/start?spaceId=${encodeURIComponent(sid)}`:`${base}/oauth/kontur/start`;
}
