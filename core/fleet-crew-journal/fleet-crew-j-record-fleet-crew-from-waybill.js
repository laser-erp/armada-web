/* Функции из fleet-crew-journal.js (recordFleetCrewFromWaybill, fleetCrewBackfillSpace, fleetCrewJournalForSpace, fleetCrewFilterEntries …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-crew-journal.js. */

function recordFleetCrewFromWaybill(shift) {
  if (!shift || !shift.waybill || !shift.waybill.number) return;
  fleetCrewAppendSegment({
    spaceId: shift.spaceId,
    driverName: shift.driverName,
    driverId: shift.driverId,
    vehiclePlate: shift.vehiclePlate,
    reason: 'Путевой лист № ' + shift.waybill.number,
    sourceKind: 'waybill',
    sourceId: shift.waybill.number,
    fromAt: shift.waybill.issuedAt || shift.lineAdmission && shift.lineAdmission.admittedAt,
  });
}

function fleetCrewBackfillSpace(spaceId) {
  const sid = String(spaceId || '').trim();
  if (!sid) return;
  (state.shifts || []).forEach((s) => {
    if (!s || s.spaceId !== sid || !s.vehiclePlate || !s.driverName) return;
    recordFleetCrewFromShift(s, 'Импорт из смены');
    if (s.endedAt) recordFleetCrewShiftClosed(s);
    if (s.waybill && s.waybill.number) recordFleetCrewFromWaybill(s);
  });
  (state.orders || []).forEach((o) => {
    if (!o || o.spaceId !== sid || fleetCrewPlaceholderDriver(o.driverName) || fleetCrewPlaceholderPlate(o.vehiclePlate)) return;
    if (o.startOdometer != null || o.departAt) {
      fleetCrewAppendSegment({
        spaceId: sid,
        driverName: o.driverName,
        vehiclePlate: o.vehiclePlate,
        reason: 'Импорт из заказа №' + (o.sequentialNumber || o.id),
        sourceKind: 'order',
        sourceId: o.id,
        orderId: o.id,
        fromAt: o.departAt || o.vehicleAt || o.createdAt,
      });
    }
  });
}

function fleetCrewJournalForSpace(spaceId) {
  const sid = String(spaceId || '').trim();
  return ensureFleetCrewJournalStore()
    .filter((e) => e && (!sid || e.spaceId === sid))
    .sort((a, b) => Date.parse(b.fromAt || 0) - Date.parse(a.fromAt || 0));
}

function fleetCrewFilterEntries(entries, { driver, plate, fromDay, toDay }) {
  let list = entries.slice();
  const drv = String(driver || '').trim().toLowerCase();
  const pl = fleetCrewNormPlate(plate);
  if (drv) {
    list = list.filter((e) => String(e.driverName || '').toLowerCase().includes(drv));
  }
  if (pl) {
    list = list.filter((e) => fleetCrewNormPlate(e.vehiclePlate).includes(pl));
  }
  if (fromDay) {
    const t0 = Date.parse(fromDay + 'T00:00:00');
    list = list.filter((e) => Date.parse(e.toAt || e.fromAt || 0) >= t0);
  }
  if (toDay) {
    const t1 = Date.parse(toDay + 'T23:59:59');
    list = list.filter((e) => Date.parse(e.fromAt || 0) <= t1);
  }
  return list;
}

function fleetCrewWhoOnPlateAt(plate, atIso, spaceId) {
  const pl = fleetCrewNormPlate(plate);
  const at = atIso ? Date.parse(atIso) : Date.now();
  if (!pl || Number.isNaN(at)) return null;
  const entries = fleetCrewJournalForSpace(spaceId);
  for (const e of entries) {
    if (fleetCrewNormPlate(e.vehiclePlate) !== pl) continue;
    const start = Date.parse(e.fromAt || 0);
    const end = e.toAt ? Date.parse(e.toAt) : Infinity;
    if (start <= at && at <= end) return e;
  }
  return null;
}

function fleetCrewJournalDataRows(spaceId) {
  const sid = spaceId || (typeof adminDocsSpaceId === 'function' ? adminDocsSpaceId() : null);
  if (sid && !state._fleetCrewBackfillDone) {
    state._fleetCrewBackfillDone = state._fleetCrewBackfillDone || {};
    if (!state._fleetCrewBackfillDone[sid]) {
      fleetCrewBackfillSpace(sid);
      state._fleetCrewBackfillDone[sid] = true;
    }
  }
  return fleetCrewJournalForSpace(sid).map((e) => ({
    ...e,
    _at: e.fromAt,
    _driver: e.driverName,
    _plate: e.vehiclePlate,
  }));
}

function renderFleetCrewJournalHtml(spaceId) {
  if (typeof renderRegisteredAdminJournal === 'function') {
    return renderRegisteredAdminJournal('fleet-crew', spaceId);
  }
  return '';
}

function wireFleetCrewJournalPanel() {
  if (typeof wireAdminJournalsPanel === 'function') wireAdminJournalsPanel();
}

function renderOrderCrewChangeLogHtml(order) {
  const log = (order && order.crewChangeLog) || [];
  if (!log.length) return '';
  const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
  const rows = log.slice().reverse().map((x) => `<li>
    <span class="muted">${esc(fmt(x.at))}</span> · ${esc(x.by && x.by.name ? x.by.name : '—')}<br>
    ${esc(x.prevDriver || '—')} / ${esc(x.prevPlate || '—')} → <b>${esc(x.nextDriver || '—')}</b> / ${esc(x.nextPlate || '—')}<br>
    <span class="hint">Причина: ${esc(x.reason || '—')}</span>
  </li>`).join('');
  return `<section class="form-section admin-crew-change-log">
    <h2 class="form-section-title">Замены водителя и машины</h2>
    <ul class="crew-change-log-list">${rows}</ul>
  </section>`;
}
