/* Функции из epd-sign.js (epdKonturConnectCardHtml, wireEpdKonturConnect, epdSignCardHtml, wireEpdSignCard …) — перенесено без изменений, фаза 7.4. Грузится ДО epd-sign.js. */

function epdKonturConnectCardHtml(opts){
  opts=opts||{};
  const sid=(typeof currentSpaceId==='function'?currentSpaceId():null)||opts.spaceId;
  if(!sid) return '';
  const et=typeof billingCanUseEtrn==='function'?billingCanUseEtrn(sid):{ok:false};
  if(!et.ok) return '';
  const epd=typeof epdSpaceForSpaceId==='function'?epdSpaceForSpaceId(sid):{status:'pending',boxId:'',orgInn:''};
  const connected=epd.status==='connected'&&!!String(epd.boxId||'').trim();
  const stLbl=typeof epdSpaceStatusLabel==='function'?epdSpaceStatusLabel(epd.status):'';
  const op=epdOperatorInfo();
  const url=epdKonturOAuthStartUrl(sid);
  const inn=epd.orgInn?` · ИНН ${esc(epd.orgInn)}`:'';
  const boxHint=connected&&epd.boxId?`<p class="meta epd-sign-card-meta">Ящик Контура: …${esc(String(epd.boxId).slice(-12))}</p>`:'';
  const signupLink=`<a class="secondary" href="${esc(op.signup)}" target="_blank" rel="noopener">Зарегистрироваться в Контуре</a>`;
  const actions=connected
    ? `<div class="epd-sign-card-actions">
          <button type="button" class="secondary epd-kontur-connect-btn" data-oauth-url="${esc(url)}">Переподключить</button>
        </div>`
    : `<div class="epd-sign-card-actions">
          ${signupLink}
          <button type="button" class="primary epd-kontur-connect-btn" data-oauth-url="${esc(url)}">Подключить Контур</button>
        </div>
        <p class="hint epd-sign-card-hint">Сначала регистрация ИП/ООО в Контуре, затем «Подключить Контур» → «Разрешить». Страницу после входа не обновляйте.</p>`;
  const plaque=connected
    ? `<div class="epd-sign-plaque epd-sign-plaque--active" role="status"><span class="epd-sign-plaque-icon" aria-hidden="true">✓</span><div class="epd-sign-plaque-body"><strong>Организация подключена</strong><span class="hint">ЭТрН можно создавать и подписывать в заказах</span></div></div>`
    : `<div class="epd-sign-plaque epd-sign-plaque--none" role="status"><span class="epd-sign-plaque-icon" aria-hidden="true">○</span><div class="epd-sign-plaque-body"><strong>Организация не подключена</strong><span class="hint">Привяжите ваше ИП/ООО к Контуру — один раз</span></div></div>`;
  return `<section class="epd-sign-card epd-sign-card--${connected?'active':'none'} epd-kontur-connect-card">
      <h3 class="epd-sign-section-title">ЭТрН · ${esc(op.name)}</h3>
      ${plaque}
      <p class="meta epd-sign-card-meta">Статус: <strong>${esc(stLbl||'ждём')}</strong>${inn}</p>
      ${boxHint}
      ${actions}
    </section>`;
}

function wireEpdKonturConnect(root){
  (root||document).querySelectorAll('.epd-kontur-connect-btn').forEach(btn=>{
    if(btn.dataset.konturWired) return;
    btn.dataset.konturWired='1';
    btn.onclick=e=>{
      e.preventDefault();
      const href=btn.getAttribute('data-oauth-url')||'';
      if(href) location.href=href;
    };
  });
}

function epdSignCardHtml(role, opts){
  opts=opts||{};
  const meta=EPD_SIGN_ROLES[role];
  if(!meta) return '';
  const ctx=opts.ctx||epdSignContextForRole(role);
  const prof=ctx.entityId?getEpdSignProfile(role, ctx.entityId):null;
  const st=prof&&prof.status||'none';
  const op=epdOperatorInfo();
  const kindLabel=meta.kind==='pep'?'ПЭП':'КЭП';
  const issuedLine=prof&&prof.issuedAt&&st==='active'
    ?`<p class="meta epd-sign-issued">Выпущена: ${esc(typeof dateTime==='function'?dateTime(prof.issuedAt):prof.issuedAt)}</p>`:'';
  return `<section class="epd-sign-card epd-sign-card--${esc(st)}${opts.compact?' epd-sign-card--compact':''}" data-epd-sign-role="${esc(role)}">
      <h3 class="epd-sign-section-title">Электронная подпись</h3>
      <p class="meta epd-sign-card-sub">${esc(meta.title)}</p>
      ${epdSignPlaqueHtml(st, kindLabel)}
      ${issuedLine}
      <p class="hint epd-sign-card-hint">${esc(meta.hint)}</p>
      <p class="meta epd-sign-card-meta">Оператор <strong>${esc(op.name)}</strong> · ${esc(kindLabel)} · ЭТрН ${esc(meta.tituls)}</p>
      ${epdSignActionsHtml(st, role, ctx, kindLabel)}
      ${opts.extra||''}
    </section>`;
}

function wireEpdSignCard(root){
  (root||document).querySelectorAll('.epd-sign-open').forEach(btn=>{
    if(btn.dataset.epdWired) return;
    btn.dataset.epdWired='1';
    btn.onclick=async e=>{
      e.preventDefault();
      btn.disabled=true;
      try{ await openEpdSignUp(btn.getAttribute('data-epd-sign-role'), btn.getAttribute('data-epd-entity-id')||''); }
      finally{ btn.disabled=false; }
    };
  });
  (root||document).querySelectorAll('.epd-sign-check').forEach(btn=>{
    if(btn.dataset.epdCheckWired) return;
    btn.dataset.epdCheckWired='1';
    btn.onclick=async e=>{
      e.preventDefault();
      const role=btn.getAttribute('data-epd-sign-role');
      const entityId=btn.getAttribute('data-epd-entity-id')||'';
      btn.disabled=true;
      try{
        const synced=await syncEpdSignProfileFromApi(role, entityId);
        if(!synced) alert('Статус на сервере пока недоступен — подключите оператора ЭПД.');
        epdRefreshUi({ refreshDriverCabinet:role==='driver' });
      }finally{ btn.disabled=false; }
    };
  });
  (root||document).querySelectorAll('.epd-sign-reset').forEach(btn=>{
    if(btn.dataset.epdResetWired) return;
    btn.dataset.epdResetWired='1';
    btn.onclick=e=>{
      e.preventDefault();
      const role=btn.getAttribute('data-epd-sign-role');
      const entityId=btn.getAttribute('data-epd-entity-id')||'';
      if(!confirm('Сбросить статус подписи? Используйте, если «активна» появилась ошибочно.')) return;
      upsertEpdSignProfile(role, entityId, { status:'none', pendingUrl:'', issuedAt:'', expiresAt:'' });
      epdRefreshUi({ refreshDriverCabinet:role==='driver' });
    };
  });
}

function renderCustomerEpdSignCard(){
  if(typeof renderCustomerDocsAlerts==='function'){ renderCustomerDocsAlerts(); return; }
  const host=$('cust-docs-alerts')||$('cust-epd-sign-slot');
  if(!host||!currentCustomer) return;
  host.innerHTML=epdSignCustomerStripHtml()||epdSignCardHtml('customer');
  host.hidden=!host.innerHTML.trim();
  wireEpdSignCard(host);
}

function renderAdminEpdSignCard(){
  /* карточка встроена в renderAdminProfile() */
}

function epdSignNeedsAttention(role, entityId){
  const prof=getEpdSignProfile(role, entityId);
  return !prof||prof.status==='none'||prof.status==='expired';
}
