/* Функции из admin-cabinet-settings.js (renderCabinetSettingsFleet, renderCabinetSettingsCounterparties, defaultRoleForCounterpartyFilter, sid …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-settings.js. */
/* «Перегруз при назначении своих машин» — общий блок для «Своего автопарка»:
   в едином кабинете показывается карточкой в каталоге «Авто» и в старом экране настроек парка. */
function cabinetOverloadSettingsHtml(){
  const overloadModeNow=(cabinetOverloadSpace()||{}).overloadLogistMode==='confirm'?'confirm':'block';
  return `<section class="form-section cab-overload">
    <h2 class="form-section-title">Перегруз при назначении своих машин</h2>
    <div class="fin-grid">
      <label class="fin-full">Перегруз по СТС (в пределах ПП № 2060)<select id="cab-overload-mode">
        <option value="block"${overloadModeNow==='confirm'?'':' selected'}>запрещать</option>
        <option value="confirm"${overloadModeNow==='confirm'?' selected':''}>разрешать с подтверждением логиста</option>
      </select></label>
      <button type="button" class="primary cat-add-btn fin-full" id="cab-overload-save">Сохранить</button>
    </div>
    <p class="hint">Тяжеловесное ТС (масса больше допустимой по ПП № 2060) запрещено всегда.</p>
  </section>`;
}

function wireCabinetOverloadSettings(root){
  const scope=root||(typeof document!=='undefined'?document:null);
  if(!scope||!scope.querySelector) return;
  const ovSave=scope.querySelector('#cab-overload-save');
  if(!ovSave) return;
  ovSave.onclick=()=>{
    const spX=cabinetOverloadSpace();
    if(!spX){ alert('Кабинет не выбран'); return; }
    const v=((scope.querySelector('#cab-overload-mode')||{}).value)==='confirm'?'confirm':'block';
    if(v==='confirm') spX.overloadLogistMode='confirm'; else delete spX.overloadLogistMode;
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('overload-mode-settings');
    if(typeof persist==='function') persist();
    if(typeof flashCatOk==='function') flashCatOk('Сохранено');
  };
}

function renderCabinetSettingsFleet(form){
  const st=cabinetSettingsStats();
  const co=st.ownCo;
  form.innerHTML=`
    <section class="cab-card">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">Машины и тариф</h2>
          <p class="cab-card-sub">${co?`Парк «${esc(co.name)}». `:''}Машины, ТО, СТС и тариф — в карточках ниже. Водители — в «Сотрудниках», реквизиты фирмы — в «Компании».</p>
        </div>
      </div>
      <div class="cab-card-body">
        <div class="cabinet-tiles">
          <button type="button" class="cabinet-tile" data-cat-from-cab="vehicles"><span class="cabinet-tile-n">${st.veh}</span><b>Авто</b><span class="meta">ТС, ТО, СТС</span></button>
          <button type="button" class="cabinet-tile" data-cat-from-cab="finance"><span class="cabinet-tile-n">₽</span><b>Тариф</b><span class="meta">₽/км, ₽/ч, пакет</span></button>
        </div>
        <p class="hint" style="margin-top:8px">Ссылки для водителей и заказчиков — в блоке <b>5. Ссылки и входы</b> на главной странице настроек.</p>
      </div>
    </section>
    ${cabinetOverloadSettingsHtml()}
  `;
  form.querySelectorAll('[data-cat-from-cab]').forEach(b=>b.onclick=()=>openCatalogsFromCabinet(b.dataset.catFromCab));
  wireCabinetOverloadSettings(form);
}

function renderCabinetSettingsCounterparties(form){
  const f=cabinetCounterpartyFilter||'all';
  const list=cabinetCounterpartiesInScope().filter(cabinetCounterpartyMatchesFilter);
  const q=(cabinetCounterpartySearch||'').trim().toLowerCase();
  const filterBtn=(key,label)=>`<button type="button" class="${f===key?'on':''}" data-cp-filter="${key}">${label}</button>`;
  const tabs=`
    <div class="cabinet-partner-tabs">
      ${filterBtn('all','Все')}
      ${filterBtn('customer','Заказчики')}
      ${filterBtn('carrier','Перевозчики')}
      ${filterBtn('other','Иные')}
    </div>`;
  const cards=list.map(c=>{
    const fcSt=typeof companyHasRole==='function'&&companyHasRole(c,'customer')&&typeof customerFrameworkContractStatus==='function'?customerFrameworkContractStatus(c):null;
    const fcBadge=fcSt==='signed'?'<span class="chip ok">договор</span>':fcSt==='pending'?'<span class="chip">договор…</span>':'';
    const emailOff=companyHasRole(c,'customer')&&typeof companyEmailNotifyDisabled==='function'?companyEmailNotifyDisabled(c):[];
    const emailChips=companyHasRole(c,'customer')?(emailOff.length
      ?emailOff.map(k=>`<span class="chip red">${esc((typeof EMAIL_NOTIFY_LABELS!=='undefined'&&EMAIL_NOTIFY_LABELS[k])||k)} выкл</span>`).join(' ')
      :'<span class="chip ok">письма вкл</span>'):'';
    const nDrv=typeof companyHasRole==='function'&&companyHasRole(c,'carrier')&&typeof fleetDriversForCompany==='function'?fleetDriversForCompany(c.id).length:0;
    const nVeh=typeof companyHasRole==='function'&&companyHasRole(c,'carrier')&&typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(c.id).length:(c.vehicles||[]).length;
    const nAddr=((c.loadingAddresses||[]).length+(c.unloadingAddresses||[]).length);
    const hay=[c.name,c.inn,c.ogrn].filter(Boolean).join(' ').toLowerCase();
    const hidden=q&&!hay.includes(q);
    return `<tr data-co-row="${esc(c.id)}" data-cp-search="${esc(hay)}" style="${hidden?'display:none':''}">
      <td><button type="button" class="cab-cp-name" data-edit-cp="${esc(c.id)}">${esc(c.name)}</button> ${fcBadge}${emailChips?' '+emailChips:''}</td>
      <td data-l="ИНН">${c.inn?esc(c.inn):'—'}</td>
      <td data-l="Роль">${cabinetCounterpartyRoleChips(c)}</td>
      <td data-l="Портал">${companyHasRole(c,'customer')&&c.portalEnabled?'<span class="cab-cp-on">включён</span>':'—'}</td>
      <td class="cab-cp-meta" data-l="Парк">${[nDrv?`вод. ${nDrv}`:null,nVeh?`ТС ${nVeh}`:null,nAddr?`адр. ${nAddr}`:null].filter(Boolean).join(' · ')||''}</td>
      <td class="cab-cp-debt" data-l="Долг" data-cp-debt-inn="${companyHasRole(c,'customer')&&c.inn?esc(c.inn):''}">${companyHasRole(c,'customer')&&c.inn?'…':'—'}</td>
      <td class="cab-staff-act"><button type="button" class="icon-btn danger" data-del-cp="${esc(c.id)}" title="Удалить" aria-label="Удалить ${esc(c.name)}">×</button></td>
    </tr>`;
  }).join('')||`<tr><td colspan="7" class="hint">Пока нет контрагентов — добавьте кнопкой выше</td></tr>`;
  // единый кабинет (Вариант 1): журнал — в белой карточке; «Добавить контрагента» — основная кнопка шапки.
  form.innerHTML=`
    <section class="cab-card cab-card--counterparties">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">Справочник</h2>
          <p class="cab-card-sub">Журнал всех контрагентов кабинета (кроме вашей фирмы). Нажмите строку — карточка с реквизитами, ролями, порталом заказчика, адресами и договорами.</p>
        </div>
      </div>
      <div class="cab-card-body">
        <div class="cab-toolbar">
          <input class="cat-search" id="cab-cp-search" placeholder="Поиск: название или ИНН…" value="${esc(cabinetCounterpartySearch||'')}" />
          ${tabs}
          <button type="button" class="cab-btn cab-btn-outline" id="cab-contracts-all">Все договоры</button>
          <button type="button" class="primary cat-add-btn" id="cab-cp-new" style="width:auto;flex:0 0 auto;padding:8px 14px!important">+ Добавить контрагента</button>
        </div>
        <div class="cab-staff-table-wrap"><table class="cab-staff-table"><thead><tr><th>Название</th><th>ИНН</th><th>Роль</th><th>Портал /z</th><th>Парк, адреса</th><th>Долг</th><th></th></tr></thead><tbody id="cab-cp-list">${cards}</tbody></table></div>
      </div>
      <div class="cab-card-foot"><span class="cab-foot-note">Реквизиты контрагента подставляются в заявку и документы; банк, договоры и адреса хранятся в карточке.</span></div>
    </section>
  `;
  void fillCounterpartyDebts(form); // «Долг» по ИНН — после ответа /payments/debts
  form.querySelectorAll('[data-cp-filter]').forEach(b=>b.onclick=()=>{
    cabinetCounterpartyFilter=b.dataset.cpFilter||'all';
    openCabinetSettings('counterparties');
  });
  const searchEl=$('cab-cp-search');
  if(searchEl){
    searchEl.oninput=()=>{
      cabinetCounterpartySearch=searchEl.value||'';
      const qq=cabinetCounterpartySearch.trim().toLowerCase();
      document.querySelectorAll('#cab-cp-list [data-co-row]').forEach(row=>{
        const hay=row.getAttribute('data-cp-search')||'';
        row.style.display=!qq||hay.includes(qq)?'':'none';
      });
    };
  }
  $('cab-cp-new')&&($('cab-cp-new').onclick=()=>openCounterpartyEditorFromCabinet(null, defaultRoleForCounterpartyFilter()));
  document.querySelectorAll('[data-edit-cp]').forEach(b=>b.onclick=()=>{
    openCounterpartyEditorFromCabinet(findCompanyById(b.dataset.editCp), null);
  });
  document.querySelectorAll('[data-del-cp]').forEach(b=>b.onclick=async ()=>{
    const okDel=typeof armadaConfirmFleet==='function'?await armadaConfirmFleet({title:'Удалить контрагента?', message:'Карточка уйдёт из справочника. Заявки и документы с ним останутся.', okLabel:'Удалить', cancelLabel:'Отмена'}):confirm('Удалить контрагента из справочника?');
    if(!okDel) return;
    if(!await armadaDeleteFleetItemOrAlert('companies', b.dataset.delCp)) return;
    state.companies=(state.companies||[]).filter(c=>c.id!==b.dataset.delCp);
    bumpDataEpoch('del-company');
    persist();
    openCabinetSettings('counterparties');
  });
  const ca=$('cab-contracts-all');
  if(ca) ca.onclick=()=>{
    cabinetSettingsCounterpartyEdit=false;
    openCatalogsFromCabinet('contracts');
  };
}

function defaultRoleForCounterpartyFilter(){
  const f=cabinetCounterpartyFilter||'all';
  if(f==='customer') return 'customer';
  if(f==='carrier') return 'carrier';
  return 'customer';
}

function sid(){
  if(typeof cabinetSettingsEffectiveSpaceId==='function') return cabinetSettingsEffectiveSpaceId();
  return typeof currentSpaceId==='function'?currentSpaceId():null;
}

function openCounterpartyEditorFromCabinet(company, newRoleHint){
  cabinetSettingsFromHub=true;
  cabinetSettingsCounterpartyEdit=true;
  cabinetSettingsPartnerRole=newRoleHint||defaultRoleForCounterpartyFilter();
  if(typeof catalogDriverCompanyId!=='undefined') catalogDriverCompanyId=null;
  if(typeof openCatalogs==='function'){
    catalogTab='companies';
    openCatalogs();
    if(company) setTimeout(()=>{
      const btn=document.querySelector(`[data-edit-co="${company.id}"]`);
      if(btn) btn.click();
      else {
        const c=findCompanyById(company.id);
        if(c&&typeof catalogCompanyIsPartnerCustomer==='function'&&catalogCompanyIsPartnerCustomer(c)){
          catalogTab='customers';
          showCatalogTab&&showCatalogTab('customers');
        }
        const btn2=document.querySelector(`[data-edit-co="${company.id}"]`);
        if(btn2) btn2.click();
      }
    }, 80);
    else setTimeout(()=>{ $('co-new')&&$('co-new').click(); }, 80);
  }
}

/** @deprecated use openCounterpartyEditorFromCabinet */
function openPartnerEditorFromCabinet(company, role){
  openCounterpartyEditorFromCabinet(company, role);
}

function openCatalogsFromCabinet(tab){
  cabinetSettingsFromHub=true;
  if(tab!=='contracts') cabinetSettingsCounterpartyEdit=false;
  catalogTab=tab||'companies';
  // единый кабинет: вход из вкладки/меню — показываем весь кабинет, без «залипшего» фильтра компании
  if(typeof catalogDriverCompanyId!=='undefined') catalogDriverCompanyId=null;
  if(typeof openCatalogs==='function') openCatalogs();
  // единый кабинет: одна компания в «Компании» — сразу открываем её карточку (2+ — список/выбор)
  if(catalogTab==='companies'&&typeof cabinetAutoOpenCompanyEditor==='function') cabinetAutoOpenCompanyEditor();
}

function cabinetSettingsBackFromCatalogs(){
  cabinetSettingsFromHub=false;
  if(catalogTab==='contracts'||cabinetSettingsCounterpartyEdit){
    cabinetSettingsCounterpartyEdit=false;
    cabinetSettingsPartnerRole=null;
    openCabinetSettings('counterparties');
  }
  else if(catalogTab==='companies') openCabinetSettings('hub'); // макет 16.11: «Профиль компании» — раздел хаба
  else if(catalogTab==='drivers') openCabinetSettings('staff'); // водители — в «Сотрудниках»
  else if(catalogTab==='finance'||catalogTab==='vehicles') openCabinetSettings('fleet');
  else openCabinetSettings('hub');
}

function catalogTabsVisibleFromCabinetHub(){
  if(!cabinetSettingsFromHub) return null;
  const t=catalogTab||'companies';
  if(t==='contracts') return ['contracts'];
  if(cabinetSettingsCounterpartyEdit||t==='customers') return ['companies'];
  if(t==='companies') return ['companies'];
  if(t==='drivers') return ['drivers'];
  return ['vehicles','finance'];
}

function shouldHideAdminCatalogsNav(){
  if(!currentAdmin) return true;
  if(typeof catalogAllCabinetsOpen==='function'&&catalogAllCabinetsOpen()) return false;
  return true;
}

function shouldHideAdminLinksNav(){
  if(!currentAdmin) return true;
  return true;
}
