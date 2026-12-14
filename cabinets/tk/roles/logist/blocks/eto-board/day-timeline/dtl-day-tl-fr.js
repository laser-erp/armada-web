/* Функции из cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js (dayTlFr, pad2, ymdFromDate, adminDayTimelineTodayYmd …) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */

function dayTlFr() {
  return globalThis.armadaFleetRates || {};
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function ymdFromDate(d) {
  if (typeof globalThis.moscowDayKey === 'function') return globalThis.moscowDayKey(d);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function adminDayTimelineTodayYmd() {
  return ymdFromDate(new Date());
}

function adminDayTimelineOrderDayYmd(iso) {
  if (!iso) return '';
  if (typeof globalThis.moscowDayKey === 'function') return globalThis.moscowDayKey(iso);
  return ymdFromOrderIso(iso);
}

function ruDateFromYmd(ymd) {
  const p = String(ymd || '').split('-').map(Number);
  if (p.length !== 3 || p.some((n) => Number.isNaN(n))) return String(ymd || '');
  return `${pad2(p[2])}.${pad2(p[1])}.${p[0]}`;
}

function ymdFromRuDateText(text) {
  const parse = typeof globalThis.parseRuDate === 'function' ? globalThis.parseRuDate : null;
  if (!parse) return '';
  const d = parse(text);
  if (!d) return '';
  return ymdFromDate(d);
}

function adminDayTimelineSelectedYmd() {
  if (state.adminDayTimelineYmd) return state.adminDayTimelineYmd;
  try {
    /* Евгений 18.11: открывалась дата месячной давности. Выбранный день помним только до конца суток, в которые его выбрали. */
    const raw = String(localStorage.getItem(STORAGE_KEY) || '');
    const [v, savedOn] = raw.split('|');
    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && savedOn === ymdFromDate(new Date())) {
      state.adminDayTimelineYmd = v;
      return v;
    }
  } catch (_) {}
  const today = ymdFromDate(new Date());
  state.adminDayTimelineYmd = today;
  return today;
}

function setAdminDayTimelineYmd(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return;
  state.adminDayTimelineYmd = ymd;
  try {
    localStorage.setItem(STORAGE_KEY, ymd + '|' + ymdFromDate(new Date()));
  } catch (_) {}
}

function ymdFromOrderIso(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return ymdFromDate(d);
}

function dayWindowMs(ymd) {
  const start = Date.parse(`${ymd}T${pad2(DAY_START_H)}:00:00${MSK_TZ_OFFSET}`);
  const end = Date.parse(`${ymd}T${pad2(DAY_END_H)}:00:00${MSK_TZ_OFFSET}`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    const p = ymd.split('-').map(Number);
    const locStart = new Date(p[0], p[1] - 1, p[2], DAY_START_H, 0, 0, 0).getTime();
    const locEnd = new Date(p[0], p[1] - 1, p[2], DAY_END_H, 0, 0, 0).getTime();
    return { start: locStart, end: locEnd, span: locEnd - locStart };
  }
  return { start, end, span: end - start };
}

function msToTimelineLeftPct(ms, ymd) {
  const w = dayWindowMs(ymd);
  if (!Number.isFinite(ms)) return 0;
  const rel = ((ms - w.start) / w.span) * 100;
  return Math.max(0, Math.min(100, rel));
}

function msToTimelineWidthPct(startMs, endMs, ymd) {
  const w = dayWindowMs(ymd);
  const a = Math.max(w.start, startMs);
  const b = Math.min(w.end, endMs);
  if (b <= a) return 0;
  return ((b - a) / w.span) * 100;
}

function formatHmFromMs(ms) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const parts = new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const h = parts.find((p) => p.type === 'hour');
    const m = parts.find((p) => p.type === 'minute');
    if (h && m) return `${h.value}:${m.value}`;
  } catch (_) {}
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function adminDayTimelineOrderIsCancelled(o) {
  return !!(o && (o.cancelledAt || (o.closedAt && o.cancelReason)));
}

function dayTlOrderScheduleStartMs(o) {
  const fn = dayTlFr().orderScheduleStartMs;
  return typeof fn === 'function' ? fn(o) : Date.parse(o.vehicleAt || 0);
}

function dayTlOrderScheduleEndMs(o) {
  const fn = dayTlFr().orderScheduleEndMs;
  if (typeof fn === 'function') return fn(o);
  return Date.parse(o.vehicleAt || 0) + 4 * 3600000;
}

/** Конец полосы на ленте (не меняет биржевые пересечения). */
function adminDayTimelineBarEndMs(o) {
  if (!o) return NaN;
  if (typeof looksClosedOrder === 'function' && looksClosedOrder(o)) {
    const closed = o.closedAt || o.parkingAt || o.endAt;
    const tc = Date.parse(closed || '');
    if (Number.isFinite(tc)) return tc;
  }
  if (o.freeAt) {
    const t = Date.parse(o.freeAt);
    if (Number.isFinite(t)) return t;
  }
  if (typeof computeFreeAt === 'function' && o.vehicleAt) {
    const fin = typeof financeForOrder === 'function' ? financeForOrder(o) : null;
    const iso = computeFreeAt(o.vehicleAt, o, fin);
    const t = Date.parse(iso);
    if (Number.isFinite(t)) return t;
  }
  const start = dayTlOrderScheduleStartMs(o);
  if (!Number.isFinite(start)) return NaN;
  return start + ADMIN_DAY_TIMELINE_FALLBACK_HOURS * 3600 * 1000;
}

function scheduleOverlapMinutes(aStart, aEnd, bStart, bEnd) {
  const overlap = dayTlFr().scheduleIntervalsOverlap;
  if (typeof overlap !== 'function' || !overlap(aStart, aEnd, bStart, bEnd)) return 0;
  const ae = Number.isFinite(aEnd) ? aEnd : aStart + 3600000;
  const be = Number.isFinite(bEnd) ? bEnd : bStart + 3600000;
  const from = Math.max(aStart, bStart);
  const to = Math.min(ae, be);
  return Math.max(0, Math.round((to - from) / 60000));
}

function adminDayTimelineOrdersPool(ymd) {
  ymd = ymd || adminDayTimelineSelectedYmd();
  if (typeof canAdminSeeOrder !== 'function' || typeof matchesOwnerFilter !== 'function') return [];
  return (state.orders || []).filter((o) => {
    if (!o) return false;
    if (!canAdminSeeOrder(o) || !matchesOwnerFilter(o)) return false;
    const at = o.vehicleAt || o.createdAt;
    if (adminDayTimelineOrderDayYmd(at) !== ymd) return false;
    return true;
  });
}

function adminDayTimelineActiveOrders(orders) {
  return (orders || []).filter((o) => !adminDayTimelineOrderIsCancelled(o));
}

function vehicleRowLabelParts(v) {
  const drv =
    typeof primaryDriverForVehicle === 'function' ? primaryDriverForVehicle(v) : null;
  const drvName = drv && drv.name ? drv.name : '—';
  let type = '';
  if (v.bodyType && typeof bodyTypeLabel === 'function') type = bodyTypeLabel(v.bodyType);
  else if (v.vehicleTypeId && typeof mapVtypeToBodyType === 'function') {
    type = bodyTypeLabel(mapVtypeToBodyType(v.vehicleTypeId)) || '';
  }
  return { plate: v.plate || '—', name: drvName, type };
}

function vehicleRowLabel(v) {
  const p = vehicleRowLabelParts(v);
  const bits = [p.name, p.plate];
  if (p.type) bits.push(p.type);
  return bits.join(' · ');
}

function vehicleRowLabelHtml(v) {
  const p = vehicleRowLabelParts(v);
  const type = p.type ? `<span class="day-tl-veh-type">${esc(p.type)}</span>` : '';
  return `<span class="day-tl-veh-plate">${esc(p.plate)}</span><span class="day-tl-veh-name">${esc(p.name)}</span>${type}`;
}
