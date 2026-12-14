/* Вторая половина core/doc-expiry/doc-expiry-doc-expiry-collect-alerts.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ doc-expiry-doc-expiry-collect-alerts.js. */

function readVehicleDocExpiryFromDom(box) {
  const out = {};
  (box || document).querySelectorAll('[data-veh-expiry]').forEach((inp) => {
    const key = inp.dataset.vehExpiry;
    if (!key) return;
    out[key] = parseDocExpiryDateInput(inp.value);
  });
  return out;
}

function docExpiryDriverFieldsHtml(d) {
  const fields = DRIVER_DOC_EXPIRY_FIELDS.map((def) => {
    const iso = String((d && d[def.key]) || '').trim();
    const display = iso ? formatDocExpiryDateRu(iso) || iso : '';
    return `<label>${esc(def.label)} (действует до)<input class="doc-expiry-date-input" data-drv-expiry="${esc(def.key)}" placeholder="ДД.ММ.ГГГГ" value="${esc(display)}" /></label>`;
  }).join('');
  return fields;
}

function readDriverDocExpiryFromDom(box) {
  const out = {};
  (box || document).querySelectorAll('[data-drv-expiry]').forEach((inp) => {
    const key = inp.dataset.drvExpiry;
    if (!key) return;
    out[key] = parseDocExpiryDateInput(inp.value);
  });
  return out;
}

function applyDocExpiryFieldsToVehicle(v, fields) {
  if (!v || !fields) return;
  Object.keys(fields).forEach((k) => {
    v[k] = fields[k] || '';
  });
}

function applyDocExpiryFieldsToDriver(d, fields) {
  if (!d || !fields) return;
  Object.keys(fields).forEach((k) => {
    d[k] = fields[k] || '';
  });
}

function saveDocExpiryRemindersToSpace(sp, cfg) {
  if (!sp) return false;
  sp.docExpiryReminders = normalizeDocExpiryReminders(cfg);
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('doc-expiry-settings');
  if (typeof persist === 'function') persist();
  return true;
}

function renderCabinetDocExpirySettings(form) {
  if (!form) return;
  const sid = typeof cabinetSettingsEffectiveSpaceId === 'function'
    ? cabinetSettingsEffectiveSpaceId()
    : typeof currentSpaceId === 'function'
      ? currentSpaceId()
      : null;
  const sp = sid && typeof findSpaceById === 'function' ? findSpaceById(sid) : null;
  const cfg = docExpiryRemindersForSpace(sp);
  const summary = docExpirySummaryPanelHtml(cfg);
  form.innerHTML = `
    <p class="cat-panel-hint">Сроки документов водителей и машин. Даты вводятся в справочнике; здесь — за сколько дней напоминать и сводка по парку.</p>
    <section class="form-section">
      <h2 class="form-section-title">Пороги напоминаний</h2>
      <div class="fin-grid">
        <label>Жёлтое «скоро», дней<input id="doc-exp-warn" inputmode="numeric" value="${esc(String(cfg.warnDays))}" /></label>
        <label>Красное «срочно», дней<input id="doc-exp-urgent" inputmode="numeric" value="${esc(String(cfg.urgentDays))}" /></label>
        <button type="button" class="primary cat-add-btn fin-full" id="doc-exp-save">Сохранить пороги</button>
      </div>
      <p class="hint">По умолчанию 30 и 7 дней. «Срочно» не может быть больше «скоро».</p>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Сводка</h2>
      <div id="doc-exp-summary-wrap">${summary}</div>
      <button type="button" class="secondary" id="doc-exp-open-cat" style="margin-top:8px;width:auto">Открыть справочник → Авто</button>
    </section>`;
  const save = $('doc-exp-save');
  if (save) {
    save.onclick = () => {
      if (!sp) {
        alert('Кабинет не выбран');
        return;
      }
      const next = normalizeDocExpiryReminders({
        warnDays: ($('doc-exp-warn') || {}).value,
        urgentDays: ($('doc-exp-urgent') || {}).value
      });
      saveDocExpiryRemindersToSpace(sp, next);
      if (typeof flashCatOk === 'function') flashCatOk('Пороги сохранены');
      renderCabinetDocExpirySettings(form);
    };
  }
  const openCat = $('doc-exp-open-cat');
  if (openCat) {
    openCat.onclick = () => {
      if (typeof cabinetSettingsFromHub !== 'undefined') cabinetSettingsFromHub = true;
      if (typeof catalogTab !== 'undefined') catalogTab = 'vehicles';
      if (typeof openCatalogs === 'function') openCatalogs();
    };
  }
}
