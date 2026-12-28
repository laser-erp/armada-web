/* Функции из admin-cabinet-settings.js (openCabinetSettings, cabinetBlockHtml, renderCabinetSettingsHub) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-settings.js. */

function openCabinetSettings(view){
  if(!currentAdmin){
    if(typeof fillAdminLoginSelect==='function') fillAdminLoginSelect();
    show('admin-pin');
    return;
  }
  if(typeof canAccessCabinetSettingsHub==='function'&&!canAccessCabinetSettingsHub()){
    alert('Настройки кабинета доступны владельцу кабинета или супер-админу');
    return;
  }
  let v=view||'hub';
  if(v==='partners-customers'){ cabinetCounterpartyFilter='customer'; v='counterparties'; }
  if(v==='partners-carriers'){ cabinetCounterpartyFilter='carrier'; v='counterparties'; }
  cabinetSettingsView=v;
  markCabinetSettingsNavOn();
  if(typeof paintCatalogOwnerFilters==='function') paintCatalogOwnerFilters();
  const form=$('cabinet-settings-form');
  const title=$('cabinet-settings-title');
  if(!form) return;
  if(v!=='theme'&&form.classList) form.classList.remove('cabinet-theme-form'); // не тащим стили «Оформления» на другие разделы
  if(title){
    const titles={
      hub:'Настройки кабинета',
      staff:'Сотрудники',
      fleet:'Свой автопарк',
      counterparties:'Контрагенты',
      theme:'Оформление кабинета',
      'doc-expiry':'Сроки документов',
      billing:'Тарифы и оплата',
      payroll:'Бухгалтерия'
    };
    title.textContent=titles[cabinetSettingsView]||titles.hub;
  }
  if(cabinetSettingsView==='hub') renderCabinetSettingsHub(form);
  else if(cabinetSettingsView==='staff') renderCabinetSettingsStaff(form);
  else if(cabinetSettingsView==='fleet') renderCabinetSettingsFleet(form);
  else if(cabinetSettingsView==='counterparties') renderCabinetSettingsCounterparties(form);
  else if(cabinetSettingsView==='theme'&&typeof renderCabinetSettingsTheme==='function') renderCabinetSettingsTheme(form);
  else if(cabinetSettingsView==='doc-expiry'&&typeof renderCabinetDocExpirySettings==='function') renderCabinetDocExpirySettings(form);
  else if(cabinetSettingsView==='billing'&&typeof renderCabinetSettingsBilling==='function') renderCabinetSettingsBilling(form); // макет 16.11
  else if(cabinetSettingsView==='payroll'){ if(typeof renderPayrollAccounting==='function') renderPayrollAccounting(form); else if(typeof renderCabinetSettingsPayroll==='function') renderCabinetSettingsPayroll(form); } // Бухгалтерия: вкладки (23.12)
  const back=$('cabinet-settings-back');
  if(back){
    back.onclick=()=>{
      if(cabinetSettingsView==='hub'){ show('admin'); renderAdmin(); }
      else openCabinetSettings('hub');
    };
  }
  show('admin-cabinet-settings-screen');
  if(typeof cabinetFramePaintCabinet==='function') cabinetFramePaintCabinet(cabinetSettingsView);
  /* 17.12: при открытии раздела «Оформление» (и любого другого) — наверх, а не с середины прошлого экрана. */
  try{
    const sc=$('admin-cabinet-settings-screen');
    if(sc) sc.scrollTop=0;
    const sf=$('cabinet-settings-form');
    if(sf) sf.scrollTop=0;
  }catch(_){}
}

function cabinetBlockHtml(title, meta, hint, btnLabel, dataGo, metaClass){
  return `<section class="cabinet-block">
    <button type="button" class="cabinet-block-open" data-cab-go="${esc(dataGo)}">
      <h3 class="cabinet-block-title">${esc(title)}</h3>
      <p class="cabinet-block-meta${metaClass?' '+esc(metaClass):''}">${esc(meta)}</p>
      ${hint?`<p class="cabinet-block-hint">${hint}</p>`:''}
      <span class="cabinet-block-cta">${esc(btnLabel)} →</span>
    </button>
  </section>`;
}

function renderCabinetSettingsHub(form){
  const st=cabinetSettingsStats();
  const checklist=typeof pilotSetupChecklistHtml==='function'?pilotSetupChecklistHtml():'';
  let scopeHint='';
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()&&(state.adminOwnerFilter||'all')==='all'){
    const eff=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():null;
    const sp=eff&&typeof findSpaceById==='function'?findSpaceById(eff):null;
    if(sp&&sp.name) scopeHint=`<p class="hint super-cabinet-hub-scope">Показаны настройки кабинета «${esc(sp.name)}». В списке выше можно выбрать другой кабинет или «Все кабинеты» для справочника.</p>`;
  }
  const docSummary=(()=>{
    if(typeof docExpirySummaryCounts!=='function') return 'ОСАГО, ВУ, медсправка, ТО';
    const cfg=typeof docExpiryConfigForCurrentSpace==='function'?docExpiryConfigForCurrentSpace():{warnDays:30,urgentDays:7};
    const c=docExpirySummaryCounts(cfg);
    return c.total?`внимание: ${c.total}`:'всё в порядке';
  })();
  const docSummaryClass=docSummary==='всё в порядке'?'cab-hub-meta-ok':(String(docSummary).startsWith('внимание')?'cab-hub-meta-warn':'');
  // единый кабинет (Вариант 1): хаб — в белой карточке со списком разделов
  form.innerHTML=`
    ${checklist?`<section class="cab-card cab-card--checklist">${checklist}</section>`:''}
    ${scopeHint}
    <section class="cab-card cab-card--hub">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">Разделы кабинета</h2>
          <p class="cab-card-sub">Всё для настройки кабинета до работы с заказами. Заявки, рейсы, ЕТО и биржа — в главном меню.</p>
        </div>
      </div>
      <div class="cab-card-body cab-hub-list">
    ${cabinetBlockHtml(
      '1. Профиль компании',
      st.ownCo?(typeof escDisplay==='function'?escDisplay(st.ownCo.name):esc(st.ownCo.name))+(st.ownCo.inn?` · ИНН ${esc(st.ownCo.inn)}`:''):'Фирма не задана',
      'ИНН и реквизиты, банк, контакты для документов',
      'Открыть',
      'profile-company'
    )}
    ${cabinetBlockHtml(
      '2. Сотрудники',
      `${st.staff} сотр. · ${st.drv} вод.`,
      'Логисты, механик, медик, бухгалтер и водители',
      'Открыть',
      'staff'
    )}
    ${cabinetBlockHtml(
      '3. Свой автопарк',
      `${st.veh} ТС`,
      'Машины, ТО и СТС, тариф ₽/км',
      'Открыть',
      'fleet'
    )}
    ${cabinetBlockHtml(
      '4. Контрагенты',
      `${st.counterparties} в журнале · ${st.customers} заказч. · ${st.carriers} перев.`,
      'Реквизиты, роли, портал /z, адреса, договоры',
      'Открыть',
      'counterparties'
    )}
    ${cabinetBlockHtml(
      '5. Сроки документов',
      docSummary,
      'Пороги 30/7 дней и сводка по парку',
      'Открыть',
      'doc-expiry',
      docSummaryClass
    )}
    ${cabinetBlockHtml(
      '6. Оформление',
      'Тема, цвет, логотип, подпись для заказчиков',
      'Кабинет, водители, портал заказчика',
      'Открыть',
      'theme'
    )}
    ${cabinetBlockHtml(
      '7. Ссылки и входы',
      'Водитель /v · заказчик /z · админ /a',
      'QR и SMS для входа',
      'Открыть',
      'links'
    )}
    ${cabinetBlockHtml(
      '8. Тарифы и оплата',
      (()=>{ const sp=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():null; const lim=sp&&typeof billingLimitsForSpace==='function'?billingLimitsForSpace(sp):null; return lim&&lim.plan?`Тариф «${lim.plan.name}»`:'Тариф кабинета'; })(),
      'Срок оплаты, лимиты, все тарифы, история оплат',
      'Открыть',
      'billing'
    )}
    ${typeof driverPayModuleOn==='function'&&driverPayModuleOn()?cabinetBlockHtml('9. Бухгалтерия','Водители: начисления, выплаты и остаток','Остаток собирается из операций, отметка выплат, выгрузка в Excel','Открыть','payroll'):''}
      </div>
      <p class="cab-hub-tap-hint">ИНН, реквизиты, банк, контакты, сотрудники, автопарк, контрагенты — по тапу</p>
    </section>
  `;
  form.querySelectorAll('[data-cab-go]').forEach(b=>b.onclick=()=>{
    const go=b.dataset.cabGo;
    if(go==='links'){ cabinetSettingsFromHub=true; if(typeof openAdminLinks==='function') openAdminLinks(); return; }
    if(go==='profile-company'){ openCatalogsFromCabinet('companies'); return; } // макет 16.11
    if(go==='fleet'){ openCatalogsFromCabinet('vehicles'); return; } // единый кабинет: «Свой автопарк» = машины (тариф — внутренняя вкладка)
    openCabinetSettings(go);
  });
}

function cabinetOverloadSpace(){
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():null;
  return sid&&typeof findSpaceById==='function'?findSpaceById(sid):null;
}
