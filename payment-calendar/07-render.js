/* ============================ тост/рендер ============================ */

function paycalToast(msg, kind) {
  const el = document.getElementById('paycal-toast');
  if (!el) return;
  el.textContent = msg || '';
  el.className = `pc-toast ${kind || ''}`;
  el.hidden = !msg;
  if (_pcToastTimer) clearTimeout(_pcToastTimer);
  if (msg) _pcToastTimer = setTimeout(() => { el.hidden = true; }, 4200);
}

function paycalFilterInputs() {
  return { filter: _pcFilter, q: _pcSearch, linked: _pcLinked, dateBy: _pcDateBy, from: _pcFrom, to: _pcTo, todayIso: _pcAsOf || paycalTodayIso() };
}
function paycalVisibleRows() {
  return paycalFilteredRows(_pcRows, paycalFilterInputs());
}

function paycalRenderFilters() {
  const host = document.getElementById('paycal-filters');
  if (!host) return;
  const todayIso = _pcAsOf || paycalTodayIso();
  const visible = paycalVisibleRows();
  const cur = (PC_FILTERS.find(([id]) => id === _pcFilter) || ['all', 'Все'])[1];
  const tabs = paycalIsMobile() ? paycalMobileTabsHtml(_pcRows, todayIso) : '';
  const view = paycalIsMobile() ? `<div class="pc-m-viewrow">
    <span class="pc-m-current">${esc(cur)} <b>${visible.length}</b></span>
    <div class="pc-m-viewtoggle"><button type="button" class="${_pcView==='cards'?'on':''}" data-pc-view="cards">Карточки</button><button type="button" class="${_pcView==='table'?'on':''}" data-pc-view="table">Таблица</button></div>
  </div>` : '';
  host.innerHTML = `${tabs}<div class="pc-card pc-filters${_pcMobileFiltersOpen?' mobile-open':''}">
    <div class="pc-chips" id="paycal-chips">${paycalChipsHtml(_pcRows, _pcFilter, todayIso)}</div>
    <div class="pc-search-row">
      <input class="pc-input pc-search" id="paycal-search" type="search" placeholder="Поиск: заказчик, № заказа/счёта, трек, комментарий…" value="${esc(_pcSearch)}" autocomplete="off">
      <button type="button" class="pc-btn pc-btn-outline pc-btn-sm pc-m-filter-btn" id="paycal-m-filter-btn">Фильтры</button>
      <select class="pc-select" id="paycal-linked" title="Связь с АРМАДОЙ">
        <option value="all"${_pcLinked === 'all' ? ' selected' : ''}>Все строки</option>
        <option value="armada"${_pcLinked === 'armada' ? ' selected' : ''}>Связаны с АРМАДОЙ</option>
        <option value="legacy"${_pcLinked === 'legacy' ? ' selected' : ''}>Исторические / внешние</option>
      </select>
      <select class="pc-select" id="paycal-date-by" title="По какой дате период">
        <option value="due"${_pcDateBy === 'due' ? ' selected' : ''}>Период по сроку</option>
        <option value="trip"${_pcDateBy === 'trip' ? ' selected' : ''}>Период по рейсу</option>
      </select>
      <input class="pc-input pc-date" id="paycal-from" type="text" inputmode="numeric" placeholder="с ДД.ММ.ГГГГ" value="${esc(_pcFrom)}">
      <input class="pc-input pc-date" id="paycal-to" type="text" inputmode="numeric" placeholder="по ДД.ММ.ГГГГ" value="${esc(_pcTo)}">
      <button type="button" class="pc-btn pc-btn-ghost pc-btn-sm" data-pc-reset="1">Сбросить</button>
    </div>
  </div>${view}`;
}

function paycalRenderHolidays() {
  const host = document.getElementById('paycal-holidays');
  if (!host) return;
  if (!_pcHolidaysOpen) { host.innerHTML = ''; return; }
  const s = _pcSettings || {};
  const stat = Array.isArray(s.staticHolidays) ? s.staticHolidays : [];
  const extra = Array.isArray(s.extraHolidays) ? s.extraHolidays : [];
  const hol = Array.isArray(s.holidays) ? s.holidays : [];
  const canSet = paycalCanEditSettings();
  const chips = hol.map((d) => `<span class="pc-hol${extra.includes(d) ? ' extra' : ''}">${esc(paycalDateRu(d))}</span>`).join('');
  const warn = (s.warnings || []).map((w) => `<p class="pc-hol-warn">${esc(w)}</p>`).join('');
  host.innerHTML = `<div class="pc-card pc-holidays">
    <h3>Праздники и нерабочие будни — ${hol.length} дат</h3>
    <p class="pc-hint" style="margin:0 0 8px;font-size:11.5px;color:var(--pc-muted)">Срок оплаты считается по рабочим дням (пн–пт) с учётом праздников РФ; 31.12.2026 — нерабочий. Статические даты 2026–2027 зашиты в API (${stat.length} шт.); дополнительные можно добавить ниже.</p>
    ${warn}
    <div class="pc-holidays-list">${chips}</div>
    ${canSet ? `<div class="pc-field"><label for="paycal-hol-extra">Дополнительные нерабочие будни (по одному на строку, ДД.ММ.ГГГГ)</label><textarea class="pc-textarea" id="paycal-hol-extra" rows="2" placeholder="напр. 03.01.2028">${esc(extra.map(paycalDateRu).join('\n'))}</textarea></div><div class="pc-quick-row"><button type="button" class="pc-btn pc-btn-primary pc-btn-sm" id="paycal-hol-save">Сохранить праздники</button></div>` : '<p class="pc-hint" style="font-size:11px;color:var(--pc-muted);margin:0">Изменять список праздников может руководитель кабинета или суперадмин.</p>'}
  </div>`;
}

function paycalRenderTable() {
  const host = document.getElementById('paycal-table');
  if (!host) return;
  const rows = paycalVisibleRows();
  const canEdit = paycalCanEdit();
  const todayIso = _pcAsOf || paycalTodayIso();
  host.innerHTML = paycalTableHtml(rows, { canEdit, todayIso });
  const emptySync = document.getElementById('paycal-empty-sync');
  if (emptySync) emptySync.onclick = () => paycalSync();
  const emptyAdd = document.getElementById('paycal-empty-add');
  if (emptyAdd) emptyAdd.onclick = () => paycalOpenDrawer('__new__', {});
}

function paycalRender() {
  const errEl = document.getElementById('paycal-error');
  if (errEl) errEl.innerHTML = _pcError ? `<div class="pc-error">${esc(_pcError)}</div>` : '';
  const sub = document.getElementById('paycal-sub');
  if (sub) {
    const hc = _pcSettings && Array.isArray(_pcSettings.holidays) ? _pcSettings.holidays.length : 29;
    sub.innerHTML = `Срок оплаты — <b>от получения документов</b>; по договорам «N б.д. с даты окончания перевозки» (напр., АртДекор) — <b>от выгрузки</b>. Праздники РФ: <b>${hc} дат</b> 2026–2027, рабочие субботы не учитываются. ${_pcAsOf ? `Данные на <b>${esc(paycalDateRu(_pcAsOf))}</b>.` : ''}`;
  }
  const kpi = document.getElementById('paycal-kpi');
  if (kpi) kpi.innerHTML = `<div class="pc-kpi-grid">${paycalKpiHtml(_pcSummary)}<div class="pc-kpi kpi-accent" id="paycal-advance-kpi">${typeof paycalAdvanceKpiHtml === 'function' ? paycalAdvanceKpiHtml() : ''}</div></div>`;
  const mini = document.getElementById('paycal-mini');
  if (mini) mini.innerHTML = `<div class="pc-mini-strip">${paycalMiniHtml(_pcSummary, _pcAsOf || paycalTodayIso())}</div>`;
  paycalRenderFilters();
  paycalRenderHolidays();
  paycalRenderTable();
  const canEdit = paycalCanEdit();
  ['paycal-add', 'paycal-sync'].forEach((id) => { const b = document.getElementById(id); if (b) b.style.display = canEdit ? '' : 'none'; });
  const hb = document.getElementById('paycal-holidays-btn');
  if (hb) {
    const hc = _pcSettings && Array.isArray(_pcSettings.holidays) ? _pcSettings.holidays.length : 29;
    hb.textContent = `Праздники (${hc})`;
  }
}
