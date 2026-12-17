/* Разметка вкладок «Справочников» (#catalogs-form) — вынесена из openCatalogs (admin.js), фаза 7.4.
   Все внешние переменные openCatalogs передаются объектом.
   Единый кабинет (Вариант 1): в режиме cabinetSettingsFromHub панели оборачиваются в .cab-card
   с заголовками карточек; вне кабинета («Справочники») обёртки нейтральны (стили .cab-* — под .cab-ui). */
function catalogFormHtml(x){
  const {allCabinets, catalogHint, companyCards, customerCards, driverCards, vehicleCards, fleetCo, scopeCoId, tab, vehParamsMissingCount, vehParamsMissingFirstKey, companiesCount, vehiclesCount, driversCount}=x;
  const inCab=typeof cabinetSettingsFromHub!=='undefined'&&!!cabinetSettingsFromHub;
  const cabHead=(title,sub)=>inCab?`<div class="cab-card-head"><div><h2 class="cab-card-title">${esc(title)}</h2>${sub?`<p class="cab-card-sub">${esc(sub)}</p>`:''}</div></div>`:'';
  const cabCardOpen='<section class="cab-card cab-cat-card">';
  const cabBodyOpen='<div class="cab-card-body">';
  const cabBodyClose='</div></section>';
  return `
    <div id="co-editor" class="co-editor-box"></div>
    <div id="contract-editor" class="co-editor-box"></div>
    <div class="cat-panel ${tab==='companies'?'on':''}" data-cat-panel="companies">
      ${cabCardOpen}
      ${cabHead('Компании кабинета',(companiesCount||0)>1?'Выберите компанию — откроется карточка с реквизитами, банком и контактами.':'Карточка компании: реквизиты, банк и контакты.')}
      ${cabBodyOpen}
      ${catalogHint}
      <div class="row" style="gap:6px">
        <input class="cat-search" id="co-search" placeholder="Поиск: название или ИНН…" style="flex:1;margin:0" />
        <button type="button" class="primary cat-add-btn" id="co-new" style="width:auto;flex:0 0 auto;padding:8px 12px!important">+</button>
      </div>
      <div class="cat-list" id="co-list">${companyCards}</div>
      ${cabBodyClose}
    </div>

    <div class="cat-panel ${tab==='customers'?'on':''}" data-cat-panel="customers">
      ${cabCardOpen}
      ${cabHead('Заказчики','Заказчики и контрагенты с ролью «заказчик». Портал /z и адреса — в карточке.')}
      ${cabBodyOpen}
      <p class="cat-panel-hint">Заказчики и контрагенты с ролью «заказчик». Портал /z и адреса — в карточке.</p>
      <div class="row" style="gap:6px">
        <input class="cat-search" id="cust-search" placeholder="Поиск: название или ИНН…" style="flex:1;margin:0" />
        <button type="button" class="primary cat-add-btn" id="cust-new" style="width:auto;flex:0 0 auto;padding:8px 12px!important">+</button>
      </div>
      <div class="cat-list" id="cust-list">${customerCards}</div>
      ${cabBodyClose}
    </div>

    <div class="cat-panel ${tab==='drivers'?'on':''}" data-cat-panel="drivers">
      ${cabCardOpen}
      ${cabHead('Водители',(driversCount?'Водителей в кабинете: '+driversCount+'. ':'')+'ФИО, телефон, документы и доступ на /v/. Карточка открывается по клику.')}
      ${cabBodyOpen}
      ${(()=>{
        const fleetList=typeof catalogCompaniesForSelect==='function'?catalogCompaniesForSelect():ownCompaniesList().filter(c=>companyInMySpace(c));
        const activeId=scopeCoId||'';
        const firmPick=fleetList.length
          ? `<label class="svc-full">Компания<select id="drv-company-pick"><option value=""${!activeId?' selected':''}>Все компании в кабинете</option>${fleetList.map(c=>`<option value="${esc(c.id)}" ${activeId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`
          : '';
        const hint=scopeCoId&&fleetCo
          ? `Водители «${esc(fleetCo.name)}». Нажмите карточку — все документы в одном месте.`
          : (fleetList.length?'Водители выбранного кабинета. Уточните компанию в списке или оставьте «все».':(allCabinets?'Выберите компанию с парком':'Сначала нужна ваша фирма'));
        return `${firmPick}<p class="cat-panel-hint">${hint}</p>`;
      })()}
      <div class="cat-quick drv-add">
        <div class="row">
          <input id="own-drv-name" placeholder="ФИО" style="flex:1.2" />
          <input class="pct" id="own-drv-pct" inputmode="decimal" value="30" placeholder="%" title="%" />
          <input id="own-drv-phone" inputmode="tel" placeholder="+79990000000" style="flex:1" />
          <input id="own-drv-pin" inputmode="numeric" maxlength="8" placeholder="PIN" title="PIN водителя. Пусто — водитель задаст сам по ссылке-приглашению" style="flex:0 0 52px;text-align:center" />
          <label class="check" title="Биржа"><input type="checkbox" id="own-drv-ex"/> Б</label>
          <button type="button" class="icon-btn ok" id="own-drv-add" title="Добавить">+</button>
        </div>
      </div>
      <div class="cat-list">${driverCards}</div>
      ${cabBodyClose}
    </div>

    <div class="cat-panel ${tab==='vehicles'?'on':''}" data-cat-panel="vehicles">
      ${cabCardOpen}
      ${cabHead('Машины',(vehiclesCount?'Машин в парке: '+vehiclesCount+'. ':'')+'Тип кузова, тоннаж, габариты и сроки документов. Габариты и тоннаж — в подборе транспорта.')}
      ${cabBodyOpen}
      ${(()=>{
        const fleetList=typeof catalogCompaniesForSelect==='function'?catalogCompaniesForSelect():ownCompaniesList().filter(c=>companyInMySpace(c));
        const activeId=scopeCoId||'';
        const firmPick=fleetList.length
          ? `<label class="svc-full">Компания<select id="veh-company-pick"><option value=""${!activeId?' selected':''}>Все компании в кабинете</option>${fleetList.map(c=>`<option value="${esc(c.id)}" ${activeId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`
          : '';
        const hint=scopeCoId&&fleetCo
          ? `Авто «${esc(fleetCo.name)}»: тип кузова, тоннаж, прицеп — ниже. После изменений нажмите «Сохранить». «Ремонт и ТО» — сервис.`
          : (fleetList.length?'Авто выбранного кабинета. Уточните компанию в списке или оставьте «все».':(allCabinets?'Выберите компанию с парком':'Сначала нужна ваша фирма'));
        const paramsNotice=vehParamsMissingCount?`<div class="fleet-params-notice warn" role="status">
          <span class="fleet-params-notice-text">${esc(fleetVehiclesParamsMissingPhrase(vehParamsMissingCount))}</span>
          <button type="button" class="secondary fleet-params-notice-fill" id="veh-params-fill-btn" data-first-veh="${esc(vehParamsMissingFirstKey)}">Заполнить</button>
        </div>`:'';
        const docStrip=typeof docExpirySummaryCounts==='function'&&typeof docExpiryConfigForCurrentSpace==='function'?(function(){
          const cfg=docExpiryConfigForCurrentSpace();
          const c=docExpirySummaryCounts(cfg);
          if(!c.total) return '<p class="doc-expiry-catalog-strip ok">Сроки документов: по введённым датам всё в порядке.</p>';
          return `<p class="doc-expiry-catalog-strip warn">Сроки документов: внимание ${c.total}${c.over?`, просрочено ${c.over}`:''}. Подробнее — «Настройки кабинета → Сроки документов».</p>`;
        })():'';
        const addToggleBtn=fleetVehAddFormOpen?'':`<button type="button" class="primary cat-add-btn" id="own-veh-add-open" title="Добавить машину" style="width:auto;flex:0 0 auto;padding:8px 14px!important">+ Добавить машину</button>`;
        return `${firmPick}<p class="cat-panel-hint">${hint}</p>${paramsNotice}${docStrip}
        <div class="row catalog-veh-toolbar" style="gap:6px;align-items:flex-end;margin:8px 0 4px;flex-wrap:wrap">
          <input class="cat-search" id="veh-search" placeholder="Поиск: госномер, тип, водитель…" style="flex:1 1 100%;margin:0" autocomplete="off" />
          <label style="flex:1 1 140px;margin:0;min-width:0">
            <span class="hint" style="display:block;margin:0 0 2px">Тип кузова</span>
            <select id="veh-type-filter" style="width:100%">${fleetBodyTypeOptionsHtml('').replace('— тип кузова —','Все типы')}</select>
          </label>
          ${addToggleBtn}
        </div>`;
      })()}
      <div class="cat-list catalog-veh-list">${vehicleCards}</div>
      <div class="cat-quick${fleetVehAddFormOpen?'':' fleet-veh-add-collapsed'}" id="own-veh-add-box">
        <label class="svc-full" for="own-veh-model-search">Марка и модель из справочника</label>
        <input id="own-veh-model-search" class="svc-full" list="own-veh-model-list" placeholder="Начните вводить марку или модель…" autocomplete="off" />
        <datalist id="own-veh-model-list"></datalist>
        <input type="hidden" id="own-veh-model-code" />
        <p class="hint" id="own-veh-model-hint">Выберите модель из справочника или добавьте свою</p>
        <p class="hint cat-form-err" id="own-veh-add-err" hidden role="alert"></p>
        <div class="own-veh-add-actions">
          <button type="button" class="secondary" id="own-veh-manual-toggle">Скорректировать вручную</button>
          <button type="button" class="secondary" id="own-veh-catalog-reset" hidden>Сбросить к эталону</button>
          <button type="button" class="secondary" id="own-veh-custom-model">Добавить свою модель</button>
        </div>
        <div class="own-veh-add-grid">
          <div class="veh-add-fld">
            <label class="required" for="own-veh-plate">Госномер</label>
            <input id="own-veh-plate" placeholder="А123ВС 750" autocomplete="off" />
          </div>
          <div class="veh-add-fld veh-add-fld--cons">
            <label for="own-veh-cons">л/100</label>
            <input id="own-veh-cons" inputmode="decimal" value="20" placeholder="20" title="л/100 км" />
          </div>
          <div class="veh-add-fld veh-add-fld--add">
            <span class="veh-add-fld-spacer" aria-hidden="true"></span>
            <button type="button" class="icon-btn ok" id="own-veh-add" title="Добавить машину">+</button>
          </div>
          <div class="veh-add-fld veh-add-fld--body">
            <label class="required" for="own-veh-body">Тип кузова <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span></label>
            <select id="own-veh-body" title="Тип кузова" disabled class="veh-add-locked">${fleetBodyTypeOptionsHtml('')}</select>
          </div>
          <div class="veh-add-fld">
            <label class="required" for="own-veh-pay">т <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span></label>
            <input id="own-veh-pay" inputmode="decimal" placeholder="Тоннаж" title="Грузоподъёмность, т" disabled class="veh-add-locked" />
          </div>
          <div class="veh-add-fld">
            <label for="own-veh-sts-max" title="Разрешённая максимальная масса, кг (СТС п. F.1)">Макс. масса, кг</label>
            <input id="own-veh-sts-max" inputmode="decimal" placeholder="СТС F.1" title="Разрешённая максимальная масса, кг (СТС п. F.1)" />
          </div>
          <div class="veh-add-fld">
            <label for="own-veh-sts-curb" title="Масса без нагрузки (в снаряжённом состоянии), кг — СТС п. G / ЭПТС">Без нагрузки, кг</label>
            <input id="own-veh-sts-curb" inputmode="decimal" placeholder="СТС G / ЭПТС" title="Масса без нагрузки (в снаряжённом состоянии), кг — СТС п. G / ЭПТС" />
            <p class="error" id="own-veh-sts-err" hidden></p>
          </div>
          <div class="veh-add-fld">
            <label for="own-veh-axles" title="Число осей (ПП № 2060, Прил.3)">Число осей</label>
            <input id="own-veh-axles" inputmode="numeric" placeholder="2" title="Число осей (ПП № 2060, Прил.3)" />
          </div>
          <div class="veh-add-fld veh-add-fld--trailer">
            <span class="veh-add-fld-label">Прицеп</span>
            <label class="check veh-add-trailer-check" title="С прицепом"><input type="checkbox" id="own-veh-trailer" data-veh-trailer-toggle="own-add"/> С прицепом</label>
          </div>
          <div class="veh-add-fld veh-add-fld--trailer-plate" data-veh-trailer-plate-wrap="own-add" hidden>
            <label for="own-veh-trailer-plate">Госномер прицепа</label>
            <input id="own-veh-trailer-plate" placeholder="А123ВС 750" autocomplete="off" />
          </div>
          <div class="veh-add-fld">
            <label class="required" for="own-veh-l">Д, м <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span></label>
            <input id="own-veh-l" inputmode="decimal" placeholder="Длина" disabled class="veh-add-locked" />
          </div>
          <div class="veh-add-fld">
            <label class="required" for="own-veh-w">Ш, м <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span></label>
            <input id="own-veh-w" inputmode="decimal" placeholder="Ширина" disabled class="veh-add-locked" />
          </div>
          <div class="veh-add-fld">
            <label class="required" for="own-veh-h" id="own-veh-h-label">В, м <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span></label>
            <input id="own-veh-h" inputmode="decimal" placeholder="Высота" disabled class="veh-add-locked" />
          </div>
          <div class="veh-add-fld veh-add-fld--floor" id="own-veh-floor-wrap" hidden>
            <label class="required" for="own-veh-floor" id="own-veh-floor-label">${esc(fleetLoadingFloorLabel())}</label>
            <input id="own-veh-floor" inputmode="decimal" placeholder="1.2" disabled class="veh-add-locked" />
            <p class="hint" id="own-veh-floor-hint" hidden>${esc(fleetLoadingFloorHint())}</p>
          </div>
        </div>
      </div>
      ${cabBodyClose}
      ${inCab&&typeof cabinetOverloadSettingsHtml==='function'?cabinetOverloadSettingsHtml():''}
    </div>

    <div class="cat-panel ${tab==='contracts'?'on':''}" data-cat-panel="contracts">
      ${cabCardOpen}
      ${cabHead('Журнал договоров','Договоры с заказчиками и перевозчиками. Нажмите строку — откроется карточка договора.')}
      ${cabBodyOpen}
      ${typeof catalogContractsJournalHtml==='function'?catalogContractsJournalHtml():'<p class="hint">Модуль договоров не загружен</p>'}
      ${cabBodyClose}
    </div>

    <div class="cat-panel ${tab==='finance'?'on':''}" data-cat-panel="finance">
      ${cabCardOpen}
      ${cabHead('Тариф','Тариф фирмы: ₽/км, ₽/ч и пакет. Ниже — общие настройки и устаревшие карточки кабинета.')}
      ${cabBodyOpen}
      ${(()=>{
        const finCo=catalogFinanceCompany();
        const fin=finCo?financeForCompanyId(finCo.id):normalizeFinance(state.finance);
        const owns=typeof catalogOwnCompaniesInView==='function'?catalogOwnCompaniesInView():ownCompaniesList().filter(c=>companyInMySpace(c));
        const firmPick=owns.length>1
          ? `<label class="svc-full">Фирма<select id="fin-company">${owns.map(c=>`<option value="${esc(c.id)}" ${finCo&&c.id===finCo.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`
          : `<p class="cat-panel-hint">Тариф фирмы: <b>${esc((finCo&&finCo.name)||'—')}</b></p>`;
        return `
      <div id="catalog-tariff-rules-mount"></div>
      <p class="cat-panel-hint">Уточнение тарифов компании — в карточке фирмы (роль перевозчик/наш парк). Ниже — устаревшие карточки кабинета (₽/час по габаритам заявки).</p>
      <h3 class="form-section-title" style="margin-top:8px;font-size:1rem">Общие настройки</h3>
      <div class="fin-grid" style="margin-top:4px">
        ${firmPick}
        <label title="Наценка к ценам перевозчика при расчёте для заказчика">Наценка, %<input id="fin-markup" inputmode="decimal" value="${fin.markupPercent??15}" /></label>
        <label title="Наценка заказчику за подбор логистом">Ставка логиста, %<input id="fin-logist-fee" inputmode="decimal" value="${fin.logistFeePercent??10}" /></label>
      </div>
      ${cabinetTypeTariffRowsHtml(fin, finCo&&finCo.id)}
      <button class="primary cat-add-btn fin-full" id="fin-save" style="margin-top:12px">Сохранить тариф фирмы</button>`;
      })()}
      ${cabBodyClose}
    </div>

    <div class="toast-ok" id="cat-ok" style="display:none">Сохранено</div>
  `;
}
