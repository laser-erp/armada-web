/* Функции из compliance-journals.js (ensureTechControlJournalStore, ensurePreTripMedicalJournalStore, complianceJournalEntryKey, complianceVehicleMakeModel …) — перенесено без изменений, фаза 7.4. Грузится ДО compliance-journals.js. */

function ensureTechControlJournalStore() {
  if (!state.techControlJournal) state.techControlJournal = [];
  if (!Array.isArray(state.techControlJournal)) state.techControlJournal = [];
  return state.techControlJournal;
}

function ensurePreTripMedicalJournalStore() {
  if (!state.preTripMedicalJournal) state.preTripMedicalJournal = [];
  if (!Array.isArray(state.preTripMedicalJournal)) state.preTripMedicalJournal = [];
  return state.preTripMedicalJournal;
}

function complianceJournalEntryKey(shiftId, phase, at) {
  return String(shiftId || '') + ':' + String(phase || '') + ':' + String(at || '');
}

function complianceVehicleMakeModel(shift) {
  const m = shift.vehicleModel || shift.vehicleName || '';
  if (m) return String(m).trim();
  const sid = shift.spaceId || shift.ownCompanyId;
  const pl = shift.vehiclePlate;
  if (pl && typeof fleetVehiclesForCompany === 'function' && sid) {
    const v = fleetVehiclesForCompany(sid).find((x) => x.plate === pl);
    if (v && (v.model || v.name)) return String(v.model || v.name).trim();
  }
  return '—';
}

function complianceEtoRefText(shift) {
  if (!shift || !shift.id) return '—';
  const done = typeof isEtoDone === 'function' && isEtoDone(shift);
  const when = shift.completedAt || shift.startedAt;
  const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
  return `Смена ${shift.id.slice(0, 8)}… · ЕТО ${done ? 'завершено' : 'не завершено'}${when ? ' · ' + fmt(when) : ''}`;
}

function complianceTechRemarks(shift, tech) {
  const parts = [];
  if (tech && tech.denyReason) parts.push(tech.denyReason);
  if (typeof shiftEtoOpenDefects === 'function') {
    const open = shiftEtoOpenDefects(shift);
    if (open.length) parts.push('Неисправности ЕТО: ' + open.map((d) => d.label || d.key).join(', '));
  }
  if (tech && tech.etoSnapshot && tech.etoSnapshot.defects && tech.etoSnapshot.defects.length) {
    parts.push('Замечания по ЕТО при проверке');
  }
  return parts.length ? parts.join('. ') : '—';
}

function upsertTechControlJournalEntry(entry) {
  if (!entry || !entry.spaceId || !entry.shiftId) return null;
  const list = ensureTechControlJournalStore();
  const key = complianceJournalEntryKey(entry.shiftId, entry.phase, entry.at);
  const idx = list.findIndex((x) => x && x.spaceId === entry.spaceId && complianceJournalEntryKey(x.shiftId, x.phase, x.at) === key);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...entry };
    return list[idx];
  }
  entry.id = entry.id || (typeof uuid === 'function' ? uuid() : 'tcj-' + Date.now());
  list.push(entry);
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('tech-control-journal');
  return entry;
}

function upsertMedicalJournalEntry(entry) {
  if (!entry || !entry.spaceId || !entry.shiftId) return null;
  const list = ensurePreTripMedicalJournalStore();
  const key = complianceJournalEntryKey(entry.shiftId, entry.phase, entry.at);
  const idx = list.findIndex((x) => x && x.spaceId === entry.spaceId && complianceJournalEntryKey(x.shiftId, x.phase, x.at) === key);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...entry };
    return list[idx];
  }
  entry.id = entry.id || (typeof uuid === 'function' ? uuid() : 'pmj-' + Date.now());
  list.push(entry);
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('medical-journal');
  return entry;
}

function recordTechControlJournalFromShift(shift, phase) {
  if (!shift || !shift.id) return null;
  const sid = shift.spaceId || shift.ownCompanyId;
  if (!sid) return null;
  const ph = phase === 'post_trip' ? 'post_trip' : 'pre_trip';
  const tech = ph === 'post_trip' ? shift.postTripTech : shift.preTripTech;
  if (!tech || !tech.at) return null;
  const passed = ph === 'post_trip'
    ? (tech.releaseAllowed === true || String(tech.result || '').toLowerCase() === 'ok')
    : !(tech.releaseAllowed === false || String(tech.result || '').toLowerCase() === 'release_denied');
  const odo = tech.odometer != null ? +tech.odometer : (ph === 'pre_trip' && shift.lineReleaseOdometer != null ? +shift.lineReleaseOdometer : null);
  return upsertTechControlJournalEntry({
    spaceId: sid,
    shiftId: shift.id,
    phase: ph,
    phaseLabel: ph === 'post_trip' ? 'Послерейсовый' : 'Предрейсовый',
    at: tech.at,
    vehicleMakeModel: complianceVehicleMakeModel(shift),
    vehiclePlate: typeof normalizeRuPlate === 'function' ? normalizeRuPlate(shift.vehiclePlate || '') : String(shift.vehiclePlate || '—'),
    driverName: String(shift.driverName || '—').trim(),
    odometer: odo != null && !Number.isNaN(odo) ? odo : null,
    passed,
    resultLabel: passed ? 'пройден' : 'не пройден',
    responsibleName: String(tech.responsibleName || (tech.markedBy && tech.markedBy.name) || '—').trim(),
    remarks: complianceTechRemarks(shift, tech),
    etoRef: complianceEtoRefText(shift),
    waybillNumber: shift.waybill && shift.waybill.number ? shift.waybill.number : null,
    markedBy: tech.markedBy || null,
  });
}

function recordMedicalJournalFromShift(shift, phase) {
  if (!shift || !shift.id) return null;
  const sid = shift.spaceId || shift.ownCompanyId;
  if (!sid) return null;
  const ph = phase === 'post_trip' ? 'post_trip' : 'pre_trip';
  const med = ph === 'post_trip' ? shift.postTripMedical : shift.preTripMedical;
  if (!med || !med.at) return null;
  const admitted = String(med.result || '').toLowerCase() === 'admitted';
  return upsertMedicalJournalEntry({
    spaceId: sid,
    shiftId: shift.id,
    phase: ph,
    phaseLabel: ph === 'post_trip' ? 'Послерейсовый' : 'Предрейсовый',
    at: med.at,
    driverName: String(shift.driverName || '—').trim(),
    examinerName: String(med.examinerName || '—').trim(),
    organization: String(med.organization || '—').trim(),
    remote: !!med.remote,
    result: admitted ? 'допущен' : String(med.result || '—'),
    markedBy: med.markedBy || null,
  });
}

function complianceJournalsBackfillSpace(spaceId) {
  const sid = String(spaceId || '').trim();
  if (!sid) return;
  (state.shifts || []).forEach((s) => {
    if (!s || s.spaceId !== sid && s.ownCompanyId !== sid) return;
    if (s.preTripMedical && s.preTripMedical.at) recordMedicalJournalFromShift(s, 'pre_trip');
    if (s.preTripTech && s.preTripTech.at) recordTechControlJournalFromShift(s, 'pre_trip');
    if (s.postTripMedical && s.postTripMedical.at) recordMedicalJournalFromShift(s, 'post_trip');
    if (s.postTripTech && s.postTripTech.at) recordTechControlJournalFromShift(s, 'post_trip');
  });
}

function techControlJournalForSpace(spaceId) {
  const sid = String(spaceId || '').trim();
  return ensureTechControlJournalStore()
    .filter((e) => e && (!sid || e.spaceId === sid))
    .sort((a, b) => Date.parse(b.at || 0) - Date.parse(a.at || 0));
}

function preTripMedicalJournalForSpace(spaceId) {
  const sid = String(spaceId || '').trim();
  return ensurePreTripMedicalJournalStore()
    .filter((e) => e && (!sid || e.spaceId === sid))
    .sort((a, b) => Date.parse(b.at || 0) - Date.parse(a.at || 0));
}

function complianceJournalFilterEntries(entries, { plate, driver, fromDay, toDay, phase }) {
  let list = entries.slice();
  const pl = String(plate || '').trim().toUpperCase();
  const drv = String(driver || '').trim().toLowerCase();
  if (pl) list = list.filter((e) => String(e.vehiclePlate || e.driverName || '').toUpperCase().includes(pl) || String(e.vehiclePlate || '').includes(pl));
  if (drv) list = list.filter((e) => String(e.driverName || '').toLowerCase().includes(drv) || String(e.responsibleName || '').toLowerCase().includes(drv) || String(e.examinerName || '').toLowerCase().includes(drv));
  if (phase) list = list.filter((e) => e.phase === phase);
  if (fromDay) {
    const t0 = Date.parse(fromDay + 'T00:00:00');
    list = list.filter((e) => Date.parse(e.at || 0) >= t0);
  }
  if (toDay) {
    const t1 = Date.parse(toDay + 'T23:59:59');
    list = list.filter((e) => Date.parse(e.at || 0) <= t1);
  }
  return list;
}

function complianceJournalEnsureBackfill(spaceId) {
  const sid = String(spaceId || '').trim();
  if (!sid) return;
  // БАГИ №161: раньше — один раз за сессию; отметки медика/механика из их кабинетов, пришедшие позже,
  // не попадали в журнал логиста до перезагрузки. Запись по ключу (смена, этап, время) — без дублей.
  complianceJournalsBackfillSpace(sid);
}

function techControlJournalDataRows(spaceId) {
  complianceJournalEnsureBackfill(spaceId);
  return techControlJournalForSpace(spaceId).map((e) => ({
    ...e,
    _at: e.at,
    _driver: e.driverName,
    _plate: e.vehiclePlate,
  }));
}
