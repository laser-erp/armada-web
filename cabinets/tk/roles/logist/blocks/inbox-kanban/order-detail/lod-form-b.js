/* Карточка заявки логиста (openDetail из logist-order-detail.js): HTML формы, часть 2. Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailFormHtmlB(o,id,ctx){
  const {portalOpen,vTypeHint,assignSection,pricePair,pricingMode,tripLimitWarnHtml,shiftCode,orderCustomerPriceOnly,priceClientShow,priceCarrierShow,marginShow}=ctx;
  return `    <details class="form-section admin-order-fold" open>
      <summary class="form-section-title">${portalOpen?'Груз и ТС':'3. Груз'}</summary>
      <div class="form-fields">
        <input type="hidden" id="d-cargo-kind" value="${esc(o.cargoKind||'')}" />
        <label for="d-vehicle-vtype">Тип ТС (как у заказчика)</label>
        <select id="d-vehicle-vtype">
          <option value="">— не указан —</option>
          ${['tent','van','board','dump','platform','shalanda','reefer','container','open','metal','isotherm'].map(id=>{
            const lbl=typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id;
            const sel=(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0]===id)?' selected':'';
            return `<option value="${esc(id)}"${sel}>${esc(lbl)}</option>`;
          }).join('')}
        </select>
        ${vTypeHint?`<p class="hint">Из заявки: <strong>${esc(vTypeHint)}</strong>. Требования к кузову подставлены ниже.</p>`:''}
        <label>Требования к ТС (т / Д×Ш×В)</label>
        <div class="row">
          <input id="d-req-pay" inputmode="decimal" placeholder="т" value="${o.reqPayloadTons??''}" style="flex:0 0 64px;text-align:center" />
          <input id="d-req-l" inputmode="decimal" placeholder="Д, м" value="${o.reqLengthM??''}" style="flex:1;text-align:center" />
          <input id="d-req-w" inputmode="decimal" placeholder="Ш, м" value="${o.reqWidthM??''}" style="flex:1;text-align:center" />
          <input id="d-req-h" inputmode="decimal" placeholder="В, м" value="${o.reqHeightM??''}" style="flex:1;text-align:center" />
        </div>
        <label for="d-body-type">Кузов</label>
        <select id="d-body-type">
          <option value="">— не указан —</option>
          ${(BODY_TYPES||[]).map(t=>`<option value="${esc(t.id)}" ${o.reqBodyType===t.id?'selected':''}>${esc(t.label)}</option>`).join('')}
        </select>
        <label for="d-cargo-desc">Описание груза (для документов)</label>
        <input id="d-cargo-desc" value="${esc(o.cargoDescription||'')}" placeholder="Паллеты, оборудование…" />
        <div class="form-triple">
          <div>
            <label for="d-cargo-places">Мест</label>
            <input id="d-cargo-places" inputmode="numeric" value="${o.cargoPlaces??''}" placeholder="8" />
          </div>
          <div>
            <label for="d-cargo-volume">Объём, м³</label>
            <input id="d-cargo-volume" inputmode="decimal" value="${o.cargoVolumeM3??''}" placeholder="из Д×Ш×В" />
          </div>
          <div>
            <label for="d-cargo-weight">Масса, кг</label>
            <input id="d-cargo-weight" inputmode="decimal" value="${o.cargoWeightKg??''}" placeholder="5000" />
          </div>
        </div>
        <div class="form-pair">
          <div>
            <label for="d-trip-mode">Рейс</label>
            <select id="d-trip-mode">
              <option value="city" ${o.tripMode!=='intercity'?'selected':''}>Город</option>
              <option value="intercity" ${o.tripMode==='intercity'?'selected':''}>Межгород</option>
            </select>
          </div>
          <div>
            <label for="d-route-km">Км по дороге</label>
            <input id="d-route-km" inputmode="numeric" value="${o.routeKm??''}" placeholder="авто" />
          </div>
        </div>
      </div>
    </details>
    ${assignSection||`<details class="form-section admin-order-fold" open>
      <summary class="form-section-title">4. Перевозчик / водитель / авто</summary>
      <div class="form-fields">
        <div class="form-pair">
          <div><label for="d-driver-name">Водитель</label><input id="d-driver-name" value="${esc(o.driverName||'')}" placeholder="ФИО водителя" /></div>
          <div><label for="d-vehicle-plate">Авто · госномер</label><input id="d-vehicle-plate" value="${esc((typeof orderDocVehiclePlate==='function'?orderDocVehiclePlate(o):o.vehiclePlate)||'').replace(/^—$/,'')}" placeholder="Госномер" /></div>
        </div>
        <div class="form-pair">
          <div><label for="d-driver-phone">Телефон</label><input id="d-driver-phone" inputmode="tel" value="${esc(orderDriverPhone(o))}" placeholder="+79990000000" /></div>
        </div>
        <div id="d-driver-docs-warn" hidden></div>
      </div>
    </details>`}
    <details class="form-section admin-order-fold" open>
      <summary class="form-section-title">${portalOpen?'Деньги':'5. Деньги'}</summary>
      <p class="form-section-hint order-money-kind">${esc(adminOrderPriceHintLine(o))}</p>
      ${pricePair&&pricePair.hint?`<p class="hint" id="d-price-tariff-hint">${esc(pricePair.hint)}</p>`:''}
      <div class="form-fields">
        <label for="d-pricing-mode">Вид оплаты</label>
        <select id="d-pricing-mode">
          ${pricingMode?'':'<option value="" selected>не задан</option>'}
          <option value="trip" ${pricingMode==='trip'?'selected':''}>Рейс — фикс в заявке</option>
          <option value="hourly" ${pricingMode==='hourly'?'selected':''}>Почасовая — по факту, не ниже минималки</option>
          <option value="shift" ${pricingMode==='shift'?'selected':''}>Смена — пакет из тарифа</option>
        </select>
        <div id="d-pricing-trip-fields" style="display:${pricingMode==='trip'?'':'none'}">
          <label for="d-trip-price">Цена за рейс в заявке, ₽</label>
          <input id="d-trip-price" inputmode="decimal" value="${o.tripPrice!=null&&+o.tripPrice>0?o.tripPrice:''}" placeholder="стоимость рейса" />
          <div class="form-triple">
            <div>
              <label for="d-trip-km-limit">Лимит км</label>
              <input id="d-trip-km-limit" inputmode="numeric" value="${o.tripKmLimit??''}" placeholder="необяз." />
            </div>
            <div>
              <label for="d-trip-load-min">Лимит погрузки, мин</label>
              <input id="d-trip-load-min" inputmode="numeric" value="${o.tripLoadingMinutesLimit??''}" placeholder="необяз." />
            </div>
            <div>
              <label for="d-trip-unload-min">Лимит выгрузки, мин</label>
              <input id="d-trip-unload-min" inputmode="numeric" value="${o.tripUnloadingMinutesLimit??''}" placeholder="необяз." />
            </div>
          </div>
          <p class="hint">Время и км по факту; превышение лимитов подсвечивается, доплата — отдельным правилом.</p>
          ${tripLimitWarnHtml}
        </div>
        <div id="d-pricing-shift-fields" style="display:${pricingMode==='shift'?'':'none'}">
          <label for="d-shift-code">Пакет смены</label>
          <select id="d-shift-code">
            ${shiftCode?'':'<option value="" selected>не задан</option>'}
            ${['3+1','4+1','5+1','7+1','8+1'].map(code=>`<option value="${esc(code)}" ${shiftCode===code?'selected':''}>${esc(code)}</option>`).join('')}
          </select>
        </div>
        <p class="hint" id="d-pricing-hourly-hint" style="display:${pricingMode==='hourly'?'':'none'}">Минимум часов (работа+подача) — из тарифа перевозчика по типу ТС.</p>
        ${orderCustomerPriceOnly?`
        <label for="d-price-client">${o.executorType==='own'?'Заказчику':'Итоговая цена'}, ₽</label>
        <input id="d-price-client" inputmode="decimal" value="${priceClientShow??''}" placeholder="итог" />
        `:`<div class="form-pair">
          <div>
            <label for="d-price-carrier">Перевозчику, ₽</label>
            <input id="d-price-carrier" inputmode="decimal" value="${priceCarrierShow??''}" placeholder="из тарифа" />
          </div>
          <div>
            <label for="d-price-client">Заказчику, ₽</label>
            <input id="d-price-client" inputmode="decimal" value="${priceClientShow??''}" placeholder="итог" />
          </div>
        </div>
        <label for="d-price-margin">Наценка, ₽</label>
        <input id="d-price-margin" inputmode="decimal" readonly value="${marginShow!=null?marginShow:''}" placeholder="price − carrier" />
        <button type="button" class="secondary" id="d-price-recalc" style="width:auto">Пересчитать из тарифа</button>`}
        <div class="form-pair">
          <div>
            <label for="d-discount-amount">Скидка</label>
            <div class="discount-field">
              <input id="d-discount-amount" inputmode="decimal" value="${String(o.discountKind||'').toLowerCase()==='pct'?'':(o.discountForClient??'')}" placeholder="0" ${String(o.discountKind||'').toLowerCase()==='pct'?'hidden':''} />
              <input id="d-discount-percent" inputmode="decimal" value="${String(o.discountKind||'').toLowerCase()==='pct'?(o.discountPercent??''):''}" placeholder="0" ${String(o.discountKind||'').toLowerCase()==='pct'?'':'hidden'} />
              <select id="d-discount-kind" aria-label="Единица скидки — рубли или проценты">
                <option value="rub" ${String(o.discountKind||'').toLowerCase()==='pct'?'':'selected'}>₽</option>
                <option value="pct" ${String(o.discountKind||'').toLowerCase()==='pct'?'selected':''}>%</option>
              </select>
            </div>
          </div>
          <div>
            <label for="d-discount-reason">Причина скидки</label>
            <input id="d-discount-reason" value="${esc(o.discountReason||'')}" placeholder="например, предоплата" />
          </div>
        </div>
        <p class="hint" id="d-discount-summary">${esc(adminOrderDiscountSummaryText(o))}</p>
        ${(()=>{
          if(!o.priceForClientManual||typeof customerOrderFinalPrice!=='function') return '';
          const fp=customerOrderFinalPrice(o);
          return fp&&fp.total>0&&fp.total!==Math.round(+o.priceForClient||0)?`<p class="hint" id="d-price-tariff-final">по тарифу: ${fmt(fp.total)} ₽</p>`:'';
        })()}
        ${o.executorType!=='own'&&typeof logistMarginLine==='function'&&logistMarginLine(o)?`<p class="hint">${esc(logistMarginLine(o))}</p>`:''}
        ${o.bookedPlate?`<p class="hint">${o.bookStatus==='confirmed'?'Бронь подтверждена':'Запрос брони'}: ${esc(o.bookedPlate)}</p>`:''}
      </div>
    </details>
`;
}
