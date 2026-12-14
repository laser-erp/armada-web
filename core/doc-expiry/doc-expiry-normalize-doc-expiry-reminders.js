/* Функции из doc-expiry.js (normalizeDocExpiryReminders, docExpiryRemindersForSpace, parseDocExpiryDateInput, formatDocExpiryDateRu …) — перенесено без изменений, фаза 7.4. Грузится ДО doc-expiry.js. */

function normalizeDocExpiryReminders(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  let warn = parseInt(String(src.warnDays ?? ''), 10);
  let urgent = parseInt(String(src.urgentDays ?? ''), 10);
  if (!Number.isFinite(warn) || warn < 1) warn = DOC_EXPIRY_DEFAULT_WARN_DAYS;
  if (!Number.isFinite(urgent) || urgent < 1) urgent = DOC_EXPIRY_DEFAULT_URGENT_DAYS;
  if (urgent > warn) urgent = warn;
  return { warnDays: warn, urgentDays: urgent };
}

function docExpiryRemindersForSpace(sp) {
  if (!sp) {
    return { warnDays: DOC_EXPIRY_DEFAULT_WARN_DAYS, urgentDays: DOC_EXPIRY_DEFAULT_URGENT_DAYS };
  }
  return normalizeDocExpiryReminders(sp.docExpiryReminders);
}

function parseDocExpiryDateInput(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(s + 'T12:00:00');
    return Number.isNaN(d.getTime()) ? '' : s;
  }
  const m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
    const d = new Date(iso + 'T12:00:00');
    return Number.isNaN(d.getTime()) ? '' : iso;
  }
  return '';
}

function formatDocExpiryDateRu(iso) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const p = s.split('-');
  return `${p[2]}.${p[1]}.${p[0]}`;
}

function docExpiryDaysLeft(iso) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const end = new Date(s + 'T23:59:59');
  if (Number.isNaN(end.getTime())) return null;
  return Math.ceil((end.getTime() - Date.now()) / (24 * 3600 * 1000));
}

/** level: none | ok | warn | urgent | over */
function docExpiryLevelForDays(daysLeft, cfg) {
  const c = normalizeDocExpiryReminders(cfg);
  if (daysLeft == null) return 'none';
  if (daysLeft < 0) return 'over';
  if (daysLeft <= c.urgentDays) return 'urgent';
  if (daysLeft <= c.warnDays) return 'warn';
  return 'ok';
}

function docExpiryLevelRank(level) {
  if (level === 'over') return 4;
  if (level === 'urgent') return 3;
  if (level === 'warn') return 2;
  if (level === 'ok') return 1;
  return 0;
}

function worstDocExpiryLevel(levels) {
  let w = 'none';
  (levels || []).forEach((l) => {
    if (docExpiryLevelRank(l) > docExpiryLevelRank(w)) w = l;
  });
  return w;
}

function docExpiryStatusPhrase(daysLeft) {
  if (daysLeft == null) return '';
  if (daysLeft < 0) {
    const n = -daysLeft;
    return n === 1 ? 'просрочено 1 день' : `просрочено ${n} дн.`;
  }
  if (daysLeft === 0) return 'истекает сегодня';
  if (daysLeft === 1) return 'истекает завтра';
  return `истекает через ${daysLeft} дн.`;
}

function docExpiryItemFromField(def, iso, cfg) {
  const days = docExpiryDaysLeft(iso);
  const level = docExpiryLevelForDays(days, cfg);
  return {
    key: def.key,
    label: def.label,
    iso: iso || '',
    daysLeft: days,
    level,
    phrase: iso ? docExpiryStatusPhrase(days) : 'дата не указана'
  };
}

function vehicleDocExpiryItems(v, cfg) {
  if (!v) return [];
  return VEHICLE_DOC_EXPIRY_FIELDS.map((def) =>
    docExpiryItemFromField(def, String(v[def.key] || '').trim(), cfg)
  );
}

function driverDocExpiryItems(d, cfg) {
  if (!d) return [];
  return DRIVER_DOC_EXPIRY_FIELDS.map((def) =>
    docExpiryItemFromField(def, String(d[def.key] || '').trim(), cfg)
  );
}

function docExpiryTrackedItems(items) {
  return (items || []).filter((it) => it.iso);
}

function docExpiryWorstFromItems(items) {
  return worstDocExpiryLevel(docExpiryTrackedItems(items).map((it) => it.level));
}

function docExpiryBadgeClass(level) {
  if (level === 'over') return 'doc-expiry-badge doc-expiry-over';
  if (level === 'urgent') return 'doc-expiry-badge doc-expiry-urgent';
  if (level === 'warn') return 'doc-expiry-badge doc-expiry-warn';
  if (level === 'ok') return 'doc-expiry-badge doc-expiry-ok';
  return 'doc-expiry-badge doc-expiry-none';
}

function docExpiryBadgeShortLabel(level) {
  if (level === 'over') return 'просрочено';
  if (level === 'urgent') return 'срочно';
  if (level === 'warn') return 'скоро';
  if (level === 'ok') return 'ок';
  return '';
}

function docExpiryBadgeHtml(level, title) {
  const lbl = docExpiryBadgeShortLabel(level);
  if (!lbl) return '';
  const t = title ? ` title="${esc(title)}"` : '';
  return `<span class="${docExpiryBadgeClass(level)}"${t}>${esc(lbl)}</span>`;
}

function docExpiryVehicleBadgeHtml(v, cfg) {
  const items = vehicleDocExpiryItems(v, cfg);
  const tracked = docExpiryTrackedItems(items);
  if (!tracked.length) return '';
  const level = docExpiryWorstFromItems(items);
  const tip = tracked.map((it) => `${it.label}: ${it.phrase}`).join(' · ');
  return docExpiryBadgeHtml(level, tip);
}

function docExpiryDriverBadgeHtml(d, cfg) {
  const items = driverDocExpiryItems(d, cfg);
  const tracked = docExpiryTrackedItems(items);
  if (!tracked.length) return '';
  const level = docExpiryWorstFromItems(items);
  const tip = tracked.map((it) => `${it.label}: ${it.phrase}`).join(' · ');
  return docExpiryBadgeHtml(level, tip);
}

function docExpiryConfigForCurrentSpace() {
  const sid = typeof currentSpaceId === 'function' ? currentSpaceId() : null;
  const sp = sid && typeof findSpaceById === 'function' ? findSpaceById(sid) : null;
  return docExpiryRemindersForSpace(sp);
}

function docExpiryScopeCompanyId() {
  const co = typeof currentOwnCompany === 'function' ? currentOwnCompany() : null;
  return co && co.id ? co.id : null;
}

function docExpiryFleetVehiclesInScope() {
  const coId = docExpiryScopeCompanyId();
  const inSpace = (v) => {
    if (!v) return false;
    if (coId && v.companyId === coId) return true;
    if (typeof companyInMySpace === 'function' && typeof findCompanyById === 'function') {
      const c = findCompanyById(v.companyId);
      return c && companyInMySpace(c);
    }
    return !coId;
  };
  return (typeof state !== 'undefined' && state.vehicles ? state.vehicles : []).filter(inSpace);
}

function docExpiryDriversInScope() {
  const coId = docExpiryScopeCompanyId();
  const list = typeof state !== 'undefined' && state.drivers ? state.drivers : [];
  if (coId && typeof fleetDriversForCompany === 'function') return fleetDriversForCompany(coId);
  return list.filter((d) => {
    if (!d) return false;
    if (!coId) return true;
    return d.companyId === coId;
  });
}
