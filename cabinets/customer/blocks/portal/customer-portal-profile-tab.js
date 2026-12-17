/* «Забыли PIN?» для заказчика (Евгений 15.11): вкладка «Профиль» — почта для восстановления PIN.
   17.12: экран переоформлен в единый каркас /z (Вариант 1): карточка почты + «Как это работает»,
   справа — «Доступ в кабинет» и «Связанные разделы». Логика и id блока восстановления — прежние. */
function mountCustomerProfileTab(){
  const panel=$('cust-tab-profile');
  if(!panel||panel.dataset.mounted==='1') return;
  panel.dataset.mounted='1';
  const co=typeof resolveCustomerPortalCompany==='function'?resolveCustomerPortalCompany()
    :(typeof currentCustomer!=='undefined'&&currentCustomer&&typeof findCompanyById==='function'?findCompanyById(currentCustomer.companyId):null);
  const carrier=typeof customerCarrierForForm==='function'?customerCarrierForForm():null;
  const rawPhone=(typeof currentCustomer!=='undefined'&&currentCustomer&&currentCustomer.phone)||'';
  const phFmt=typeof formatPhone==='function'?formatPhone(rawPhone):rawPhone;
  const prettyPhone=String(phFmt||'').replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/,'+7 $1 $2-$3-$4');
  const orgName=(co&&co.name)||'Заказчик';
  const orgInn=(co&&co.inn)||'—';
  const carName=(carrier&&carrier.name)||'—';
  const ico=(name)=>{
    const p={
      org:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
      truck:'<rect x="3" y="8" width="11" height="8" rx="1"/><path d="M14 10h3l3 3v3h-6v-6z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
      key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/>',
      user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
      info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'
    }[name]||'';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  };
  const link=(goto,ic,title,sub,cnt)=>{
    return `<button type="button" class="cust-link-row" data-cust-goto="${goto}">
      <span class="cust-link-ic">${ico(ic)}</span>
      <span class="cust-link-txt"><span class="t">${title}</span><span class="d">${sub||''}</span></span>
      <span class="cust-link-cnt"${cnt?'':' hidden'}>${cnt||''}</span>
      <svg class="cust-link-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
    </button>`;
  };
  panel.innerHTML=`<div class="cust-page-head">
      <div class="cust-page-head-l">
        <div class="cust-eyebrow"><span class="cust-eyebrow-dot"></span>Кабинет заказчика · <span class="cust-eyebrow-org">${esc(orgName)}</span></div>
        <h1 class="cust-h1">Профиль</h1>
        <p class="cust-sub">Почта для восстановления PIN и данные вашего доступа в кабинет заказчика.</p>
      </div>
    </div>
    <div class="cust-grid">
      <div class="cust-col">
        <div class="cust-card cust-profile-card" id="cust-profile-card">
          <div class="cust-card-head">
            <div><h2 class="cust-card-title">Почта для восстановления PIN</h2><p class="cust-card-sub">Если забудете PIN, на эту почту придёт ссылка на новый.</p></div>
            <span class="cust-chip grey" id="cust-profile-email-status">не указана</span>
          </div>
          <div class="cust-card-body"><div id="cust-profile-recovery"></div></div>
        </div>
        <div class="cust-card">
          <div class="cust-card-head"><div><h2 class="cust-card-title">Как это работает</h2></div></div>
          <div class="cust-card-body">
            <div class="cust-steps">
              <div class="cust-step"><span class="cust-step-n">1</span><span>Укажите почту и текущий PIN и нажмите «Подтвердить почту» — на почту придёт ссылка для подтверждения.</span></div>
              <div class="cust-step"><span class="cust-step-n">2</span><span>Если забудете PIN, на подтверждённую почту придёт ссылка на новый.</span></div>
              <div class="cust-step"><span class="cust-step-n">3</span><span>Почта не заменяет вход: в кабинет вы входите по телефону и PIN.</span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="cust-col cust-col-aside">
        <div class="cust-card">
          <div class="cust-card-head"><div><h2 class="cust-card-title">Доступ в кабинет</h2><p class="cust-card-sub">Данные вашей организации и вход в кабинет заказчика.</p></div></div>
          <div class="cust-card-body">
            <div class="cust-access-row"><span class="cust-access-ic">${ico('org')}</span><div class="cust-access-txt"><span class="t">Организация</span><span class="d">ИНН ${esc(orgInn)}</span></div><span class="cust-access-v">${esc(orgName)}</span></div>
            <div class="cust-access-row"><span class="cust-access-ic">${ico('truck')}</span><div class="cust-access-txt"><span class="t">Перевозчик</span><span class="d">ваши заявки уходят ему</span></div><span class="cust-access-v">${esc(carName)}</span></div>
            <div class="cust-access-row"><span class="cust-access-ic">${ico('key')}</span><div class="cust-access-txt"><span class="t">Вход</span><span class="d">телефон и PIN</span></div><span class="cust-access-v">${esc(prettyPhone||'—')}</span></div>
            <div class="cust-access-row"><span class="cust-access-ic">${ico('user')}</span><div class="cust-access-txt"><span class="t">Роль</span><span class="d">кабинет заказчика</span></div><span class="cust-access-v">Заказчик</span></div>
          </div>
        </div>
        <div class="cust-card cust-aside-related">
          <div class="cust-aside-related-head">Связанные разделы</div>
          ${link('counterparties','org','Контрагенты','','')}
          ${link('orders','clip','Мои заявки','','')}
          ${link('docs','file','Бух доки','','')}
        </div>
      </div>
    </div>`;
  // ico('clip')/ico('file') не заданы в карте выше — подставляем компактные иконки для связанных разделов
  panel.querySelectorAll('.cust-link-row[data-cust-goto="orders"] .cust-link-ic').forEach(el=>{ el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/></svg>'; });
  panel.querySelectorAll('.cust-link-row[data-cust-goto="docs"] .cust-link-ic').forEach(el=>{ el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>'; });
  const host=panel.querySelector('#cust-profile-recovery');
  if(host&&typeof mountRecoveryEmailBlock==='function'){
    const p=mountRecoveryEmailBlock(host);
    if(p&&typeof p.then==='function'){
      p.then(()=>{
        const st=panel.querySelector('#recovery-email-state');
        const ok=!!st&&/^Подтверждена/.test(String(st.textContent||'').trim());
        if(st) st.classList.toggle('is-ok', ok);
        const chip=panel.querySelector('#cust-profile-email-status');
        if(chip){ chip.textContent=ok?'подтверждена':'не указана'; chip.className='cust-chip '+(ok?'green':'grey'); }
      }).catch(()=>{});
    }
  }
  if(typeof syncCustomerCabinetExtras==='function') syncCustomerCabinetExtras();
}
