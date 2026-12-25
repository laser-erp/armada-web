/* Карточка ТС: компактная разметка секции «Тариф / ГСМ норма» (вариант A).
   Только верстка: расчёты и обработчики остаются в fru/rates и fru-wire-vehicle-card. */
function vccRatesHtml(v){
  const inherited = v && v.rates === null;
  const co = typeof findCompanyById === 'function' ? findCompanyById(v.companyId) : null;
  const r = inherited ? FR.resolveRatesForVehicle(v, co) : FR.normalizeVehicleRates(v);
  const cons = v.consumptionPer100Km > 0 ? v.consumptionPer100Km : 20;
  const outsideOpts = FR.OUTSIDE_KAD_TYPES.map(t =>
    `<option value="${fruEsc(t)}" ${r.city.outsideKadPolicy.type === t ? 'selected' : ''}>${fruEsc(fruOutsideKadLabel(t))}</option>`
  ).join('');
  const shiftsCity = shiftTableHtml(r.city, 'city');
  const shiftsSpec = shiftTableHtml(r.special, 'special');
  const chip = inherited
    ? '<span class="chip">унаследовано от компании</span>'
    : '<span class="chip hot">свои условия</span>';
  const inheritBtn = inherited
    ? '<button type="button" class="secondary vcc-rates-link" id="vr-inherit-reset">Переопределить</button>'
    : '<button type="button" class="secondary vcc-rates-link" id="vr-inherit-company">Снова наследовать от компании</button>';
  const help = [
    'Норма ГСМ, л/100 км — в расчётах ГСМ и рекомендаций по заказу.',
    'Тариф машины — переопределение тарифа компании по типу кузова.',
    inherited && co && co.name ? 'Сейчас действует тариф компании «' + co.name + '».' : '',
    inherited ? '«Переопределить» — задать свои условия на машине.' : 'Свои условия применяются только к этой машине; «Снова наследовать от компании» вернёт тариф компании.',
    '◎ — эталон из справочника; изменённое вручную значение сохраняется за машиной.',
    'Город, межгород и спецтехника.'
  ].filter(Boolean).join(' ');
  return `
    <div class="vcc-rates">
      <div class="vcc-rates-head">
        ${chip}
        <span class="vcc-rates-help" title="${fruEsc(help)}" aria-label="Подсказка по тарифу">?</span>
        ${inheritBtn}
      </div>
      <div class="fin-grid vcc-rates-grid">
        <label>Норма ГСМ, л/100 км<input id="vc-cons" inputmode="decimal" value="${cons}" placeholder="20" /></label>
        <label>Город ₽/ч <span class="catalog-ref-mark">◎</span><input id="vr-city-hourly" inputmode="decimal" value="${r.city.hourlyRate ?? ''}" /></label>
        <label>км/ч подачи <span class="catalog-ref-mark">◎</span><input id="vr-city-kmph" inputmode="decimal" value="${r.city.kmPerDeliveryHour ?? ''}" /></label>
        <label>Включено км <span class="catalog-ref-mark">◎</span><input id="vr-city-inckm" inputmode="decimal" value="${r.city.includedKm ?? ''}" /></label>
        <label>₽/км сверх <span class="catalog-ref-mark">◎</span><input id="vr-city-extrakm" inputmode="decimal" value="${r.city.extraKmRate ?? ''}" /></label>
        <label>За КАД<select id="vr-city-outside">${outsideOpts}</select></label>
        <label>Межгород ₽/км <span class="catalog-ref-mark">◎</span><input id="vr-ic-perkm" inputmode="decimal" value="${r.intercity.perKm ?? ''}" /></label>
        <label>Межгород длинн. <span class="catalog-ref-mark">◎</span><input id="vr-ic-perkml" inputmode="decimal" value="${r.intercity.perKmLong ?? ''}" /></label>
        <label>Минимум межгород <span class="catalog-ref-mark">◎</span><input id="vr-ic-min" inputmode="decimal" value="${r.intercity.minimum ?? ''}" /></label>
        <label>Ставка ₽/ч (спецтехника) <span class="catalog-ref-mark">◎</span><input id="vr-sp-hourly" inputmode="decimal" value="${r.special.hourlyRate ?? ''}" /></label>
        <label>Минимальная доплата<input id="vr-min-sur" inputmode="numeric" value="${r.minSurcharge ?? ''}" /></label>
        <label>Примечание<input id="vr-sp-note" value="${fruEsc(r.special.deliveryNote || '')}" /></label>
      </div>
      <div class="vcc-shifts">
        <div class="vcc-shift-block">
          <div class="vcc-shift-head"><b>Смены (город)</b><button type="button" class="secondary vc-shift-add" data-shift-block="city">+ Добавить смену</button></div>
          <table class="vcc-shift-table"><thead><tr><th>Часов работы</th><th>Часов подачи</th><th>Цена ₽</th><th>Мин.</th><th></th></tr></thead><tbody id="vr-shifts-city">${shiftsCity}</tbody></table>
        </div>
        <div class="vcc-shift-block">
          <div class="vcc-shift-head"><b>Смены (спецтехника)</b><button type="button" class="secondary vc-shift-add" data-shift-block="special">+ Добавить смену</button></div>
          <table class="vcc-shift-table"><thead><tr><th>Часов работы</th><th>Часов подачи</th><th>Цена ₽</th><th>Мин.</th><th></th></tr></thead><tbody id="vr-shifts-special">${shiftsSpec}</tbody></table>
        </div>
      </div>
      <div class="vcc-rates-actions">
        <button type="button" class="secondary" id="vr-reset-market">Сбросить к эталону</button>
        <button type="button" class="primary vcc-rates-save" id="vr-save" ${inherited ? 'disabled' : ''}>Сохранить тарифы</button>
      </div>
    </div>`;
}
