/* Функции из fleet-rates-ui.js (fruEsc, persistCompanyRatesImmediate, fruOutsideKadLabel, shiftPriceValue …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates-ui.js. */
/* было «if (!FR) return;» — обёртка снята (фаза 7.4): без тарифов armadaFleetRatesUi не выставляется (ниже) */

function fruEsc(s) {
  return typeof window.esc === 'function' ? window.esc(s) : String(s || '');
}

function persistCompanyRatesImmediate(company) {
  if (typeof persistLocalOnly === 'function') persistLocalOnly();
  const id = company && company.id;
  if (typeof persistAdminFleetEntityImmediate === 'function' && id) {
    persistAdminFleetEntityImmediate('company', id).catch(() => {});
    return;
  }
  if (typeof persist === 'function') persist();
}

function fruOutsideKadLabel(code) {
  return (FR.outsideKadLabel && FR.outsideKadLabel(code)) || (FR.OUTSIDE_KAD_LABELS && FR.OUTSIDE_KAD_LABELS[code]) || code;
}

function shiftPriceValue(row) {
  if (!row) return '';
  if (row.price != null && row.price !== '') return row.price;
  if (row.shift != null && row.shift !== '') return row.shift;
  return '';
}

function shiftTableHtml(block, prefix) {
  return (block.shiftOptions || [])
    .map((row, i) => {
      const wh = row.workHours != null ? row.workHours : '';
      const dh = row.deliveryHours != null ? row.deliveryHours : '';
      const pr = shiftPriceValue(row);
      const minChk = FR.shiftOptionIsMinimum && FR.shiftOptionIsMinimum(row) ? ' checked' : '';
      return `<tr data-shift-block="${prefix}" data-shift-i="${i}">
          <td><input class="vc-shift-wh" data-shift-block="${prefix}" data-shift-i="${i}" inputmode="numeric" value="${wh}" style="width:3.2rem" /></td>
          <td><input class="vc-shift-dh" data-shift-block="${prefix}" data-shift-i="${i}" inputmode="numeric" value="${dh}" style="width:3.2rem" /></td>
          <td><input class="vc-shift-price" data-shift-block="${prefix}" data-shift-i="${i}" inputmode="numeric" value="${pr}" style="width:5rem" /></td>
          <td style="text-align:center"><input type="checkbox" class="vc-shift-min" data-shift-block="${prefix}" data-shift-i="${i}" title="Минималка почасовой"${minChk} /></td>
          <td><button type="button" class="icon-btn danger vc-shift-del" data-shift-block="${prefix}" data-shift-i="${i}" title="Удалить">×</button></td>
        </tr>`;
    })
    .join('');
}

function companyShiftTableHtml(shifts) {
  return (shifts || [])
    .map((row, i) => {
      const wh = row.workHours != null ? row.workHours : '';
      const dh = row.deliveryHours != null ? row.deliveryHours : '';
      const pr = shiftPriceValue(row);
      const minChk = FR.shiftOptionIsMinimum && FR.shiftOptionIsMinimum(row) ? ' checked' : '';
      return `<tr data-co-shift-i="${i}">
          <td><input class="co-rbt-shift-wh" data-shift-i="${i}" inputmode="numeric" value="${wh}" style="width:3.2rem" /></td>
          <td><input class="co-rbt-shift-dh" data-shift-i="${i}" inputmode="numeric" value="${dh}" style="width:3.2rem" /></td>
          <td><input class="co-rbt-shift-price" data-shift-i="${i}" inputmode="numeric" value="${pr}" style="width:5rem" /></td>
          <td style="text-align:center"><input type="checkbox" class="co-rbt-shift-min" data-shift-i="${i}" title="Минималка почасовой"${minChk} /></td>
          <td><button type="button" class="icon-btn danger co-rbt-shift-del" data-shift-i="${i}" title="Удалить">×</button></td>
        </tr>`;
    })
    .join('');
}

function readShiftRowsFromVehicleForm(root, blockKey) {
  const rows = [];
  root.querySelectorAll(`tr[data-shift-block="${blockKey}"]`).forEach((tr) => {
    const i = tr.dataset.shiftI;
    const wh = +String((tr.querySelector(`.vc-shift-wh[data-shift-i="${i}"]`) || {}).value || '').replace(',', '.');
    const dh = +String((tr.querySelector(`.vc-shift-dh[data-shift-i="${i}"]`) || {}).value || '').replace(',', '.');
    const pr = +String((tr.querySelector(`.vc-shift-price[data-shift-i="${i}"]`) || {}).value || '').replace(',', '.');
    const isMin = !!(tr.querySelector(`.vc-shift-min[data-shift-i="${i}"]`) || {}).checked;
    const workHours = wh > 0 && !Number.isNaN(wh) ? wh : null;
    const deliveryHours = dh >= 0 && !Number.isNaN(dh) ? dh : null;
    const code = workHours && deliveryHours != null ? workHours + '+' + deliveryHours : '4+1';
    const row = {
      code,
      workHours: workHours || 4,
      deliveryHours: deliveryHours != null ? deliveryHours : 1,
      price: pr > 0 && !Number.isNaN(pr) ? pr : null,
      shift: pr > 0 && !Number.isNaN(pr) ? pr : null,
    };
    if (isMin) row.isMinimum = true;
    rows.push(row);
  });
  return rows;
}

function ratesTabHtml(v, company) {
  const inherited = v && v.rates === null;
  const co = company || (typeof findCompanyById === 'function' ? findCompanyById(v.companyId) : null);
  const r = inherited ? FR.resolveRatesForVehicle(v, co) : FR.normalizeVehicleRates(v);
  const outsideOpts = FR.OUTSIDE_KAD_TYPES
    .map(
      (t) =>
        `<option value="${fruEsc(t)}" ${r.city.outsideKadPolicy.type === t ? 'selected' : ''}>${fruEsc(fruOutsideKadLabel(t))}</option>`
    )
    .join('');
  const shiftsCity = shiftTableHtml(r.city, 'city');
  const shiftsSpec = shiftTableHtml(r.special, 'special');
  const inheritBadge = inherited
    ? '<span class="chip">унаследовано от компании</span>'
    : '<span class="chip hot">свои условия</span>';
  const inheritHint = inherited
    ? `<p class="hint">${inheritBadge} Тариф от компании${co && co.name ? ' «' + fruEsc(co.name) + '»' : ''}. «Переопределить» — свои условия на машине.</p>
      <button type="button" class="secondary" id="vr-inherit-reset" style="width:auto;margin-bottom:8px">Переопределить</button>`
    : `<p class="hint">${inheritBadge}</p><button type="button" class="secondary" id="vr-inherit-company" style="width:auto;margin-bottom:8px">Снова наследовать от компании</button>`;
  return `
    <section class="form-section vc-panel-rates" data-vc-panel="rates" hidden>
      <h2 class="form-section-title">Тарифы</h2>
      ${inheritHint}
      <p class="form-section-hint">Город, межгород и спецтехника. ◎ — эталон из справочника; если поменять значение вручную, оно сохранится как ваше.</p>
      <div class="fin-grid">
        <label>Город ₽/ч <span class="catalog-ref-mark">◎</span><input id="vr-city-hourly" inputmode="decimal" value="${r.city.hourlyRate ?? ''}" /></label>
        <label>км/ч подачи <span class="catalog-ref-mark">◎</span><input id="vr-city-kmph" inputmode="decimal" value="${r.city.kmPerDeliveryHour ?? ''}" /></label>
        <label>Включено км <span class="catalog-ref-mark">◎</span><input id="vr-city-inckm" inputmode="decimal" value="${r.city.includedKm ?? ''}" /></label>
        <label>₽/км сверх <span class="catalog-ref-mark">◎</span><input id="vr-city-extrakm" inputmode="decimal" value="${r.city.extraKmRate ?? ''}" /></label>
        <label class="svc-full">За КАД <select id="vr-city-outside">${outsideOpts}</select></label>
        <label>Межгород ₽/км <span class="catalog-ref-mark">◎</span><input id="vr-ic-perkm" inputmode="decimal" value="${r.intercity.perKm ?? ''}" /></label>
        <label>Межгород длинн. <span class="catalog-ref-mark">◎</span><input id="vr-ic-perkml" inputmode="decimal" value="${r.intercity.perKmLong ?? ''}" /></label>
        <label>Минимум межгород <span class="catalog-ref-mark">◎</span><input id="vr-ic-min" inputmode="decimal" value="${r.intercity.minimum ?? ''}" /></label>
        <label>Ставка ₽/ч (спец) <span class="catalog-ref-mark">◎</span><input id="vr-sp-hourly" inputmode="decimal" value="${r.special.hourlyRate ?? ''}" /></label>
        <label class="svc-full">Примечание<input id="vr-sp-note" value="${fruEsc(r.special.deliveryNote || '')}" /></label>
        <p class="hint svc-full">Смены (город)</p>
        <table class="svc-full vc-shift-table" style="width:100%;font-size:.8rem"><thead><tr><th>Часов работы</th><th>Часов подачи</th><th>Цена ₽</th><th>Мин.</th><th></th></tr></thead><tbody id="vr-shifts-city">${shiftsCity}</tbody></table>
        <button type="button" class="secondary svc-full vc-shift-add" data-shift-block="city" style="width:auto;margin-bottom:8px">+ Добавить смену</button>
        <p class="hint svc-full">Смены (спецтехника)</p>
        <table class="svc-full vc-shift-table" style="width:100%;font-size:.8rem"><thead><tr><th>Часов работы</th><th>Часов подачи</th><th>Цена ₽</th><th>Мин.</th><th></th></tr></thead><tbody id="vr-shifts-special">${shiftsSpec}</tbody></table>
        <button type="button" class="secondary svc-full vc-shift-add" data-shift-block="special" style="width:auto;margin-bottom:8px">+ Добавить смену</button>
        <label>Минимальная доплата<input id="vr-min-sur" inputmode="numeric" value="${r.minSurcharge ?? ''}" /></label>
        <button type="button" class="secondary" id="vr-reset-market" style="width:auto">Сбросить к эталону</button>
        <button type="button" class="primary cat-add-btn fin-full" id="vr-save" ${inherited ? 'disabled' : ''}>Сохранить тарифы</button>
      </div>
    </section>`;
}

function scheduleTabHtml(v) {
  const s = v.schedule || FR.defaultSchedule();
  const tpl = s.template || {};
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const dayRows = days
    .map((d) => {
      const row = tpl[d];
      const off = !row;
      const ru = { monday: 'Пн', tuesday: 'Вт', wednesday: 'Ср', thursday: 'Чт', friday: 'Пт', saturday: 'Сб', sunday: 'Вс' }[d] || d;
      return `<label class="vc-sched-row"><b>${ru}</b><input data-sched-day="${d}-start" inputmode="numeric" value="${row ? row.start : ''}" placeholder="${off ? 'выходной' : '08:00'}" ${off ? 'disabled' : ''}/><span>—</span><input data-sched-day="${d}-end" inputmode="numeric" value="${row ? row.end : ''}" placeholder="${off ? '' : '20:00'}" ${off ? 'disabled' : ''}/></label>`;
    })
    .join('');
  const ex = (s.exceptions || [])
    .map(
      (e, i) =>
        `<div class="hint">${fruEsc(e.date)} · ${fruEsc(e.type)} — ${fruEsc(e.reason || '')} <button type="button" data-del-ex="${i}" class="icon-btn danger">×</button></div>`
    )
    .join('');
  return `
    <section class="form-section vc-panel-schedule" data-vc-panel="schedule" hidden>
      <h2 class="form-section-title">График работы</h2>
      <div class="vc-sched-grid">${dayRows}</div>
      <h3 style="font-size:.85rem;margin:8px 0 4px">Исключения</h3>
      <div id="vr-ex-list">${ex || '<div class="hint">Нет исключений</div>'}</div>
      <button type="button" class="secondary" id="vr-sched-save" style="width:auto;margin-top:8px">Сохранить график</button>
      <button type="button" class="secondary" id="vr-sched-apply" style="width:auto;margin-top:8px">Применить к другим машинам фирмы</button>
    </section>`;
}
