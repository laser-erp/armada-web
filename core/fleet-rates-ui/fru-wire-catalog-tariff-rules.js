/* Функции из fleet-rates-ui.js (wireCatalogTariffRules, companyRatesByTypeHtml, wireCompanyRatesByType) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates-ui.js. */

function wireCatalogTariffRules(root) {
  if (!root) return;
  const slot = root.querySelector('#catalog-tariff-rules-mount');
  if (!slot) return;
  loadTariffRulesCatalog().then((rows) => {
    slot.innerHTML = `<section><h3 class="form-section-title" style="font-size:1rem">Общие правила тарифов</h3>
        <p class="cat-panel-hint">Общие правила тарифа: компании и машины берут их, пока не заданы свои.</p>
        ${catalogTariffRulesPanelHtml(rows)}</section>`;
    slot.querySelectorAll('.co-cat-rule-edit').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.ruleId;
        const rec = (rows || []).find((r) => r.id === id);
        if (!rec) return;
        const d = rec.data || {};
        const city = (d.rates && d.rates.city) || {};
        const hourly = prompt('Город ₽/ч', city.hourlyRate != null ? String(city.hourlyRate) : '');
        if (hourly === null) return;
        const n = +String(hourly).replace(',', '.');
        if (!(n > 0)) {
          alert('Нужно число > 0');
          return;
        }
        if (!d.rates) d.rates = {};
        if (!d.rates.city) d.rates.city = {};
        d.rates.city.hourlyRate = n;
        fetchArmadaApi(
          '/catalogs/' + encodeURIComponent(id),
          {
            method: 'PATCH',
            headers: Object.assign({}, armadaApiJsonHeaders(), { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ name: rec.name, data: d }),
          },
          60000
        )
          .then((res) => {
            if (!res.ok) throw new Error('save');
            if (typeof flashCatOk === 'function') flashCatOk('Общее правило сохранено');
            return loadTariffRulesCatalog();
          })
          .then((fresh) => {
            slot.innerHTML = `<section><h3 class="form-section-title" style="font-size:1rem">Общие правила тарифов</h3>
                <p class="cat-panel-hint">Общие правила тарифа.</p>${catalogTariffRulesPanelHtml(fresh)}</section>`;
            wireCatalogTariffRules(root);
          })
          .catch(() => alert('Сохранение только на staging (PATCH /catalogs)'));
      };
    });
  });
}

function companyRatesByTypeHtml(c, typeSel) {
  FR.normalizeCompanyRatesByType(c);
  const types = FR.RATES_BY_TYPE_IDS || [];
  const t0 = typeSel || types[0] || 'board';
  const ov = FR.companyTypeOverrideEntry(c, t0);
  const active = FR.effectiveRatesByTypeEntry(c, t0);
  const locked = !ov;
  const badge = locked
    ? '<span class="chip">унаследовано из общего справочника</span>'
    : '<span class="chip hot">уточнено компанией</span>';
  const typeOpts = types.map((t) => `<option value="${fruEsc(t)}" ${t === t0 ? 'selected' : ''}>${fruEsc(t)}</option>`).join('');
  const shifts = (active.city && active.city.shiftOptions) || [];
  const shiftRows = companyShiftTableHtml(shifts);
  const dis = locked ? ' disabled' : '';
  return `
    <h4>Тарифы по типам ТС</h4>
    <p class="hint">${badge}</p>
    <label>Тип ТС</label>
    <select id="co-rbt-type">${typeOpts}</select>
    <button type="button" class="secondary" id="co-rbt-clarify" style="width:auto;margin:6px 0">Уточнить</button>
    <div class="form-pair">
      <div><label>Город ₽/ч</label><input id="co-rbt-hourly" inputmode="decimal"${dis} value="${active.city && active.city.hourlyRate != null ? active.city.hourlyRate : ''}" /></div>
      <div><label>Включено км</label><input id="co-rbt-inckm" inputmode="decimal"${dis} value="${active.city && active.city.includedKm != null ? active.city.includedKm : ''}" /></div>
    </div>
    <div class="form-pair">
      <div><label>₽/км сверх</label><input id="co-rbt-extrakm" inputmode="decimal"${dis} value="${active.city && active.city.extraKmRate != null ? active.city.extraKmRate : ''}" /></div>
      <div><label>Межгород ₽/км</label><input id="co-rbt-ic-km" inputmode="decimal"${dis} value="${active.intercity && active.intercity.perKm != null ? active.intercity.perKm : ''}" /></div>
    </div>
    <label>Межгород длинн. ₽/км</label><input id="co-rbt-ic-kml" inputmode="decimal"${dis} value="${active.intercity && active.intercity.perKmLong != null ? active.intercity.perKmLong : ''}" />
    <p class="hint">Смены (город)</p>
    <table class="svc-full" style="width:100%;font-size:.8rem"><thead><tr><th>Часов работы</th><th>Часов подачи</th><th>Цена ₽</th><th title="Минималка для почасовой оплаты">Мин.</th><th></th></tr></thead><tbody id="co-rbt-shifts">${shiftRows}</tbody></table>
    <button type="button" class="secondary" id="co-rbt-shift-add" style="width:auto;margin-top:4px"${locked ? ' disabled' : ''}>+ Добавить смену</button>
    <button type="button" class="secondary" id="co-rbt-save" style="width:auto;margin-top:6px"${locked ? ' disabled' : ''}>Сохранить тариф типа</button>`;
}

function wireCompanyRatesByType(c, box) {
  if (!box || !c) return;
  const mount = document.createElement('div');
  mount.className = 'co-rates-by-type-box';
  loadTariffRulesCatalog().then(() => {
    mount.innerHTML = companyRatesByTypeHtml(c);
    box.appendChild(mount);
    bindCompanyRatesMount(c, mount);
  });
}
