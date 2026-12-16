/* Карточка заявки логиста (openDetail из logist-order-detail.js): HTML формы, часть 1. Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailFormHtml(o,id,ctx){
  return logistOrderDetailFormHtmlA(o,id,ctx)+logistOrderDetailFormHtmlB(o,id,ctx)+logistOrderDetailFormHtmlC(o,id,ctx);
}
function logistOrderDetailFormHtmlA(o,id,ctx){
  const {portalOpen,ownList,ownSelId,partyType,custInnShow,carrierOpts,carrierDef}=ctx;
  return `
    <div class="cust-form-blocks admin-order-blocks admin-order-wide-root">
    <div class="admin-order-wide-span">
    ${adminOrderDetailHeroHtml(o)}
    ${adminOrderCancelInfoHtml(o)}
    ${adminOrderRoadHeightWarnHtml(o)}
    </div>
    <div class="admin-order-wide-cols">
    <div class="admin-order-wide-main">
    <details class="form-section admin-order-fold" open>
      <summary class="form-section-title">${portalOpen?'Маршрут и время':'1. Маршрут и время'}</summary>
      <div class="form-fields">
        <div id="route-editor"></div>
        <div class="route-vehicle-at">
          <label class="route-vehicle-at-field" for="d-vehicle-date"><span class="route-vehicle-at-lbl">Подача ТС — дата</span>
            <input id="d-vehicle-date" lang="ru" placeholder="ДД.ММ.ГГГГ" inputmode="numeric" maxlength="10" value="${esc(toRuDateValue(o.vehicleAt))}" autocomplete="off" />
          </label>
          <label class="route-vehicle-at-field" for="d-vehicle-time"><span class="route-vehicle-at-lbl">Подача ТС — время</span>
            <input id="d-vehicle-time" lang="ru" placeholder="ЧЧ:ММ" inputmode="numeric" maxlength="5" value="${esc(toTimeHmValue(o.vehicleAt))}" autocomplete="off" />
          </label>
        </div>
        <div class="hint" id="d-free-hint">Ориентир освобождения: ${o.vehicleAt?esc(formatRuDateTimeAt(o.freeAt||computeFreeAt(o.vehicleAt,o,financeForOrder(o))))+' (подача + часы работы)':'укажите подачу ТС'}</div>
        <div class="form-pair">
          <div>
            <label for="d-loading-contact-name">Контакт на загрузке</label>
            <input id="d-loading-contact-name" value="${esc(o.loadingContactName||'')}" placeholder="ФИО" />
            <label for="d-loading-contact-phone">Телефон на загрузке</label>
            <input id="d-loading-contact-phone" inputmode="tel" value="${esc(formatPhone(o.loadingContactPhone||''))}" placeholder="+79990000000" />
          </div>
          <div>
            <label for="d-unloading-contact-name">Контакт на выгрузке</label>
            <input id="d-unloading-contact-name" value="${esc(o.unloadingContactName||'')}" placeholder="ФИО" />
            <label for="d-unloading-contact-phone">Телефон на выгрузке</label>
            <input id="d-unloading-contact-phone" inputmode="tel" value="${esc(formatPhone(o.unloadingContactPhone||''))}" placeholder="+79990000000" />
          </div>
        </div>
        <label class="cust-check-item">
          <input type="checkbox" id="d-shipper-same" ${o.shipperSameAsCustomer!==false?'checked':''} />
          <span>Грузоотправитель = заказчик</span>
        </label>
        <div id="d-shipper-fields" class="cust-shipper-fields" ${o.shipperSameAsCustomer!==false?'hidden':''}>
          <p class="hint">Грузоотправитель подписывает T1 в ЭТрН на погрузке (КЭП через оператора). Без КЭП — бумажная ТН на погрузке; ссылка T1 в приложении не заменяет бумагу и не НЭП.</p>
          <div class="form-pair">
            <div>
              <label for="d-shipper-name">Грузоотправитель</label>
              <input id="d-shipper-name" value="${esc(o.shipperName||'')}" placeholder="Организация или ФИО" />
            </div>
            <div>
              <label for="d-shipper-phone">Телефон</label>
              <input id="d-shipper-phone" inputmode="tel" value="${esc(formatPhone(o.shipperPhone||''))}" placeholder="+79990000000" />
            </div>
          </div>
          <label for="d-shipper-inn">ИНН грузоотправителя</label>
          <input id="d-shipper-inn" value="${esc(o.shipperInn||'')}" placeholder="необязательно" />
          <div class="form-pair">
            <div>
              <label for="d-shipper-kpp">КПП грузоотправителя</label>
              <input id="d-shipper-kpp" value="${esc(o.shipperKpp||'')}" placeholder="9 цифр" />
            </div>
            <div>
              <label for="d-shipper-ogrn">ОГРН грузоотправителя</label>
              <input id="d-shipper-ogrn" value="${esc(o.shipperOgrn||'')}" placeholder="13/15 цифр" />
            </div>
          </div>
          <label for="d-shipper-address">Адрес грузоотправителя</label>
          <input id="d-shipper-address" value="${esc(o.shipperAddress||'')}" placeholder="Город, улица, дом" />
        </div>
        <div class="form-pair">
          <div>
            <label for="d-consignee-name">Грузополучатель</label>
            <input id="d-consignee-name" value="${esc(o.consigneeName||'')}" placeholder="Организация или ФИО" />
          </div>
          <div>
            <label for="d-consignee-phone">Телефон</label>
            <input id="d-consignee-phone" inputmode="tel" value="${esc(formatPhone(o.consigneePhone||''))}" placeholder="+79990000000" />
          </div>
        </div>
        <label for="d-consignee-inn">ИНН грузополучателя</label>
        <input id="d-consignee-inn" value="${esc(o.consigneeInn||'')}" placeholder="необязательно" />
        <div class="form-pair">
          <div>
            <label for="d-consignee-kpp">КПП грузополучателя</label>
            <input id="d-consignee-kpp" value="${esc(o.consigneeKpp||'')}" placeholder="9 цифр" />
          </div>
          <div>
            <label for="d-consignee-ogrn">ОГРН грузополучателя</label>
            <input id="d-consignee-ogrn" value="${esc(o.consigneeOgrn||'')}" placeholder="13/15 цифр" />
          </div>
        </div>
        <label for="d-consignee-address">Адрес грузополучателя</label>
        <input id="d-consignee-address" value="${esc(o.consigneeAddress||'')}" placeholder="По умолчанию — адрес выгрузки" />
        ${o.shipperVerifiedAt||o.consigneeVerifiedAt?`<p class="hint">Сверка с ФНС: ГО ${o.shipperVerifiedAt?esc(String(o.shipperVerifiedAt).slice(0,10)):'—'}${o.shipperVerifyStatus==='kept'?' (расходится, оставлено)':''} · ГП ${o.consigneeVerifiedAt?esc(String(o.consigneeVerifiedAt).slice(0,10)):'—'}${o.consigneeVerifyStatus==='kept'?' (расходится, оставлено)':''}</p>`:''}
        <label for="d-loading-owner-inn">ИНН владельца объекта погрузки</label>
        <input id="d-loading-owner-inn" inputmode="numeric" maxlength="12" value="${esc(o.loadingOwnerInn||'')}" placeholder="для договор‑заявки" />
        <label for="d-transport-deadline">Срок перевозки (текст)</label>
        <input id="d-transport-deadline" value="${esc(o.transportDeadline||'')}" placeholder="если нужен явный срок, иначе — по freeAt" />
        <label for="d-empty-after">Пробег до стоянки, км</label>
        <input id="d-empty-after" inputmode="numeric" value="${o.emptyKmAfter??''}" placeholder="например 40" />
      </div>
    </details>
    <details class="form-section admin-order-fold" open>
      <summary class="form-section-title">${portalOpen?'Заказчик':'2. Заказчик'}</summary>
      <div class="form-fields">
        <label for="d-own-company">От нашей фирмы</label>
        <select id="d-own-company">${ownList.map(c=>`<option value="${esc(c.id)}" ${c.id===ownSelId?'selected':''}>${esc(c.name)}</option>`).join('')||`<option value="">— нет наших фирм —</option>`}</select>
        <label for="d-customer-type">Тип заказчика</label>
        <select id="d-customer-type">
          <option value="person" ${partyType==='person'?'selected':''}>Физическое лицо</option>
          <option value="legal" ${partyType==='legal'?'selected':''}>Юридическое лицо</option>
        </select>
        <label for="d-customer">Наименование / ФИО</label>
        <input id="d-customer" value="${esc(o.customer||'')}" placeholder="Компания или ФИО" />
        <div id="d-customer-inn-wrap" ${partyType==='person'?'hidden':''}>
          <label for="d-customer-inn">ИНН заказчика (обязательно для юр. лица)</label>
          <div class="row" style="gap:8px;align-items:center">
            <input id="d-customer-inn" inputmode="numeric" maxlength="12" placeholder="10 цифр" style="flex:1" value="${esc(custInnShow)}" />
            <button type="button" class="secondary" id="d-customer-inn-lookup" style="width:auto;flex:0 0 auto;padding:8px 12px">Загрузить</button>
          </div>
          <div class="hint" id="d-customer-inn-status"></div>
        </div>
        <div class="form-pair">
          <div>
            <label for="d-contact-name">Контакт</label>
            <input id="d-contact-name" value="${esc(o.contactName||'')}" placeholder="ФИО" />
          </div>
          <div>
            <label for="d-contact-phone">Телефон контакта</label>
            <input id="d-contact-phone" inputmode="tel" value="${esc(formatPhone(o.contactPhone||''))}" placeholder="+79990000000" />
          </div>
        </div>
        <label for="d-carrier-company">Перевозчик</label>
        <p class="hint">По умолчанию — наша фирма; смените, если возите партнёром.</p>
        <select id="d-carrier-company">${carrierOpts.map(c=>`<option value="${esc(c.id)}" ${(o.carrierCompanyId===c.id||(!o.carrierCompanyId&&c.id===carrierDef))?'selected':''}>${esc(c.name)}</option>`).join('')||`<option value="">— нет перевозчика —</option>`}</select>
      </div>
    </details>
    ${typeof orderContractsDetailHtml==='function'?orderContractsDetailHtml(o):''}
`;
}
