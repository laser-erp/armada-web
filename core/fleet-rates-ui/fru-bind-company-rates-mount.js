/* Функции из fleet-rates-ui.js (bindCompanyRatesMount, companyPoliciesHtml, wireCompanyPolicies, renderCustomerQuoteBox) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates-ui.js. */

function bindCompanyRatesMount(c, mount) {
  if (!mount || !c) return;
  const typeNow = (mount.querySelector('#co-rbt-type') || {}).value || 'board';
  let draftShifts = (FR.effectiveRatesByTypeEntry(c, typeNow).city.shiftOptions || []).slice();
  const num = (sel) => {
    const n = +String((mount.querySelector(sel) || {}).value || '').replace(',', '.');
    return n > 0 && !Number.isNaN(n) ? n : null;
  };
  const repaint = (typeId) => {
    mount.innerHTML = companyRatesByTypeHtml(c, typeId);
    bindCompanyRatesMount(c, mount);
  };
  const readCompanyShiftsFromForm = () => {
    const rows = [];
    mount.querySelectorAll('tr[data-co-shift-i]').forEach((tr) => {
      const i = tr.dataset.coShiftI;
      const wh = +String((tr.querySelector(`.co-rbt-shift-wh[data-shift-i="${i}"]`) || {}).value || '').replace(',', '.');
      const dh = +String((tr.querySelector(`.co-rbt-shift-dh[data-shift-i="${i}"]`) || {}).value || '').replace(',', '.');
      const pr = +String((tr.querySelector(`.co-rbt-shift-price[data-shift-i="${i}"]`) || {}).value || '').replace(',', '.');
      const isMin = !!(tr.querySelector(`.co-rbt-shift-min[data-shift-i="${i}"]`) || {}).checked;
      const workHours = wh > 0 && !Number.isNaN(wh) ? wh : 4;
      const deliveryHours = dh >= 0 && !Number.isNaN(dh) ? dh : 1;
      const row = {
        workHours,
        deliveryHours,
        price: pr > 0 && !Number.isNaN(pr) ? pr : null,
      };
      if (isMin) row.isMinimum = true;
      rows.push(row);
    });
    return rows;
  };
  mount.querySelector('#co-rbt-type') &&
    (mount.querySelector('#co-rbt-type').onchange = () => {
      repaint(mount.querySelector('#co-rbt-type').value);
    });
  mount.querySelector('#co-rbt-clarify') &&
    (mount.querySelector('#co-rbt-clarify').onclick = () => {
      const t = (mount.querySelector('#co-rbt-type') || {}).value || 'board';
      const eff = FR.effectiveRatesByTypeEntry(c, t);
      let entry = (c.ratesByType || []).find((x) => x && x.type === t);
      if (!entry) {
        entry = JSON.parse(JSON.stringify(eff));
        c.ratesByType = c.ratesByType || [];
        c.ratesByType.push(entry);
      }
      entry.companyOverride = true;
      c.ratesCorrectedByOwner = true;
      bumpDataEpoch('co-rates-clarify');
      persistCompanyRatesImmediate(c);
      repaint(t);
    });
  mount.querySelector('#co-rbt-shift-add') &&
    (mount.querySelector('#co-rbt-shift-add').onclick = () => {
      const tbody = mount.querySelector('#co-rbt-shifts');
      if (!tbody) return;
      draftShifts = readCompanyShiftsFromForm();
      draftShifts.push({ workHours: 4, deliveryHours: 1, price: null });
      tbody.innerHTML = companyShiftTableHtml(draftShifts);
    });
  mount.addEventListener('click', (ev) => {
    const btn = ev.target && ev.target.closest && ev.target.closest('.co-rbt-shift-del');
    if (!btn || !mount.contains(btn)) return;
    const i = +btn.dataset.shiftI;
    draftShifts = readCompanyShiftsFromForm();
    draftShifts.splice(i, 1);
    const tbody = mount.querySelector('#co-rbt-shifts');
    if (tbody) tbody.innerHTML = companyShiftTableHtml(draftShifts);
  });
  mount.querySelector('#co-rbt-save') &&
    (mount.querySelector('#co-rbt-save').onclick = () => {
      FR.normalizeCompanyRatesByType(c);
      const t = (mount.querySelector('#co-rbt-type') || {}).value || 'board';
      let entry = (c.ratesByType || []).find((x) => x.type === t);
      if (!entry) {
        entry = JSON.parse(JSON.stringify(FR.effectiveRatesByTypeEntry(c, t)));
        c.ratesByType.push(entry);
      }
      entry.companyOverride = true;
      entry.city = entry.city || {};
      entry.intercity = entry.intercity || {};
      entry.city.hourlyRate = num('#co-rbt-hourly');
      entry.city.includedKm = num('#co-rbt-inckm');
      entry.city.extraKmRate = num('#co-rbt-extrakm');
      entry.intercity.perKm = num('#co-rbt-ic-km');
      entry.intercity.perKmLong = num('#co-rbt-ic-kml');
      entry.city.shiftOptions = readCompanyShiftsFromForm().map((row) => {
        const code = row.workHours + '+' + row.deliveryHours;
        const out = {
          workHours: row.workHours,
          deliveryHours: row.deliveryHours,
          price: row.price,
          shift: row.price,
          code,
        };
        if (row.isMinimum) out.isMinimum = true;
        return out;
      });
      if (!entry.special) entry.special = FR.defaultRatesByTypeEntry(t).special;
      if (entry.special.hourlyRate == null) entry.special.hourlyRate = entry.city.hourlyRate;
      if (!entry.special.deliveryNote) {
        entry.special.deliveryNote = FR.defaultRatesByTypeEntry(t).special.deliveryNote;
      }
      c.ratesCorrectedByOwner = true;
      bumpDataEpoch('co-rates-by-type');
      persistCompanyRatesImmediate(c);
      if (typeof flashCatOk === 'function') flashCatOk('Тариф типа сохранён');
      repaint(t);
    });
}

function companyPoliciesHtml(c) {
  FR.normalizeCompanyPolicies(c);
  const a = c.acceptanceRules;
  const cp = c.cancellationPolicy;
  const rt = c.rating;
  return `
    <h4>Правила приёма заявок</h4>
    <div class="form-pair">
      <div><label>Приём заявок на завтра до</label><input id="co-cutoff" value="${fruEsc(a.cutOffTime || '16:00')}" /></div>
      <div><label>Срочная наценка</label><input id="co-urgent-mul" inputmode="decimal" value="${a.urgentSurcharge ?? 1.3}" /></div>
    </div>
    <h4>Политика отмен</h4>
    <p class="hint">Бесплатно за ${cp.freeCancellationHours || 24} ч · штраф от 12 ч: 10%</p>
    <h4>Рейтинг</h4>
    <p class="hint">Оценка ${rt.score} · заказов ${rt.totalOrders} · отмены ${(rt.cancellationRate * 100).toFixed(1)}%</p>
    <button type="button" class="secondary" id="co-policies-save" style="width:auto;margin-top:6px">Сохранить правила</button>`;
}

function wireCompanyPolicies(c, box) {
  if (!box || !c) return;
  const mount = document.createElement('div');
  mount.className = 'co-policies-box';
  mount.innerHTML = companyPoliciesHtml(c);
  box.appendChild(mount);
  const save = mount.querySelector('#co-policies-save');
  if (save) {
    save.onclick = () => {
      FR.normalizeCompanyPolicies(c);
      c.acceptanceRules.cutOffTime = (mount.querySelector('#co-cutoff') || {}).value || '16:00';
      c.acceptanceRules.urgentSurcharge = +(mount.querySelector('#co-urgent-mul') || {}).value || 1.3;
      c.ratesCorrectedByOwner = true;
      bumpDataEpoch('co-policies');
      persistCompanyRatesImmediate(c);
      flashCatOk('Правила компании сохранены');
    };
  }
}

function renderCustomerQuoteBox(order, vehicles, company, container) {
  if (!container || !FR.buildCustomerQuoteVariants) return;
  const variants = FR.buildCustomerQuoteVariants(vehicles, company, order, { distanceKm: order.routeDistanceKm || 40 });
  if (!variants.length) {
    container.innerHTML = '<div class="hint">Нет подходящих машин для расчёта</div>';
    return;
  }
  container.innerHTML = variants
    .map((v) => {
      const p = v.pick;
      const risks = (p.risks || []).map((r) => r.label).join(', ') || '—';
      const lines = (p.price.lines || [])
        .map((l) => `${fruEsc(l.label)}: ${l.amount} ₽`)
        .join(' · ');
      return `<div class="card" style="padding:8px;margin:6px 0">
          <strong>${fruEsc(v.title)}</strong> — ${p.price.total} ₽ · подача ~${p.eta.minutes} мин
          <div class="hint">${fruEsc(lines)}</div>
          <div class="hint">Риски: ${fruEsc(risks)}</div>
        </div>`;
    })
    .join('');
}
