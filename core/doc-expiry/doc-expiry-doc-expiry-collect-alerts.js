/* Функции из doc-expiry.js (docExpiryCollectAlerts, docExpirySummaryCounts, docExpiryListHtml, docExpirySummaryPanelHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО doc-expiry.js. */

function docExpiryCollectAlerts(cfg) {
  const alerts = [];
  docExpiryFleetVehiclesInScope().forEach((v) => {
    vehicleDocExpiryItems(v, cfg).forEach((it) => {
      if (!it.iso || it.level === 'ok' || it.level === 'none') return;
      alerts.push({
        kind: 'vehicle',
        id: v.id,
        plate: v.plate,
        name: v.plate || 'ТС',
        label: it.label,
        phrase: it.phrase,
        level: it.level,
        iso: it.iso
      });
    });
  });
  docExpiryDriversInScope().forEach((d) => {
    driverDocExpiryItems(d, cfg).forEach((it) => {
      if (!it.iso || it.level === 'ok' || it.level === 'none') return;
      alerts.push({
        kind: 'driver',
        id: d.id,
        name: d.name,
        label: it.label,
        phrase: it.phrase,
        level: it.level,
        iso: it.iso
      });
    });
  });
  const rank = (l) => docExpiryLevelRank(l);
  alerts.sort((a, b) => rank(b.level) - rank(a.level) || String(a.name).localeCompare(String(b.name), 'ru'));
  return alerts;
}

function docExpirySummaryCounts(cfg) {
  const alerts = docExpiryCollectAlerts(cfg);
  const over = alerts.filter((a) => a.level === 'over').length;
  const urgent = alerts.filter((a) => a.level === 'urgent').length;
  const warn = alerts.filter((a) => a.level === 'warn').length;
  return { over, urgent, warn, total: alerts.length };
}

function docExpiryListHtml(items, opts) {
  const o = opts || {};
  const rows = (items || [])
    .map((it) => {
      const badge = docExpiryBadgeHtml(it.level, it.phrase);
      const dateRu = it.iso ? formatDocExpiryDateRu(it.iso) : '';
      return `<li class="doc-expiry-row doc-expiry-row--${esc(it.level)}">
        <span class="doc-expiry-row-label">${esc(it.label)}</span>
        <span class="doc-expiry-row-meta">${dateRu ? esc(dateRu) + ' · ' : ''}${esc(it.phrase)} ${badge}</span>
      </li>`;
    })
    .join('');
  if (!rows) {
    return o.emptyHint
      ? `<p class="hint doc-expiry-empty">${esc(o.emptyHint)}</p>`
      : '<p class="hint doc-expiry-empty">Даты не заполнены — диспетчер укажет в справочнике.</p>';
  }
  return `<ul class="doc-expiry-list">${rows}</ul>`;
}

function docExpirySummaryPanelHtml(cfg, alerts) {
  const c = normalizeDocExpiryReminders(cfg);
  const list = alerts || docExpiryCollectAlerts(c);
  const counts = docExpirySummaryCounts(c);
  const head =
    counts.total > 0
      ? `<p class="doc-expiry-summary-lead">Напоминание: за <strong>${c.warnDays}</strong> и <strong>${c.urgentDays}</strong> дней до срока. Сейчас внимание: <strong>${counts.total}</strong>${counts.over ? ` · просрочено ${counts.over}` : ''}${counts.urgent ? ` · срочно ${counts.urgent}` : ''}${counts.warn ? ` · скоро ${counts.warn}` : ''}.</p>`
      : `<p class="doc-expiry-summary-lead">Пороги: напоминать за <strong>${c.warnDays}</strong> и <strong>${c.urgentDays}</strong> дней. По введённым датам всё в порядке.</p>`;
  const body = list.length
    ? `<div class="doc-expiry-alert-list">${list
        .slice(0, 24)
        .map((a) => {
          const who = a.kind === 'vehicle' ? `🚛 ${a.plate || a.name}` : `👤 ${a.name}`;
          return `<div class="doc-expiry-alert doc-expiry-alert--${esc(a.level)}">
            <span class="doc-expiry-alert-who">${esc(who)}</span>
            <span class="doc-expiry-alert-what">${esc(a.label)} — ${esc(a.phrase)}</span>
            ${docExpiryBadgeHtml(a.level)}
          </div>`;
        })
        .join('')}${list.length > 24 ? `<p class="hint">Ещё ${list.length - 24}… откройте справочник.</p>` : ''}</div>`
    : '<p class="hint">Заполните сроки в карточках водителя и авто — здесь появится сводка.</p>';
  return `<section class="doc-expiry-summary">${head}${body}</section>`;
}

function docExpiryVehicleFieldsHtml(v) {
  const fields = VEHICLE_DOC_EXPIRY_FIELDS.map((def) => {
    const iso = String((v && v[def.key]) || '').trim();
    const display = iso ? formatDocExpiryDateRu(iso) || iso : '';
    return `<label>${esc(def.label)} (до)<input class="doc-expiry-date-input" data-veh-expiry="${esc(def.key)}" placeholder="ДД.ММ.ГГГГ" value="${esc(display)}" /></label>`;
  }).join('');
  return `<div class="fin-grid doc-expiry-fields">${fields}</div>`;
}
