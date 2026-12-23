/* Функции из waybill-doc.js (waybillDayKey, nextWaybillNumber, ensureWaybillForShift, finalizeWaybillOnShiftClose …) — перенесено без изменений, фаза 7.4. Грузится ДО waybill-doc.js. */
function waybillDayKey(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function nextWaybillNumber(spaceId, dayKey) {
  const list = typeof listWaybillsForSpace === 'function' ? listWaybillsForSpace(spaceId) : [];
  const parts = String(dayKey || waybillDayKey(new Date())).split('-');
  const label = parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : '';
  let max = 0;
  const rx = new RegExp('^ПЛ-' + label.replace(/\./g, '\\.') + '-(\\d+)$');
  list.forEach((w) => {
    const m = String(w.number || '').match(rx);
    if (m) max = Math.max(max, +m[1]);
  });
  return 'ПЛ-' + label + '-' + (max + 1);
}

function ensureWaybillForShift(shift) {
  if (!shift || !shift.id) return null;
  // ПЛ создаётся при открытии смены (как в боте): водитель идёт с ним к медику и механику.
  if (!shift.startedAt && !shift.waybill) return null;
  const wb = shift.waybill && typeof shift.waybill === 'object' ? { ...shift.waybill } : {};
  const sid = shift.spaceId || shift.ownCompanyId;
  const day = waybillDayKey(shift.startedAt || new Date().toISOString());
  if (!wb.number) wb.number = nextWaybillNumber(sid, day);
  wb.periodStart = wb.periodStart || shift.startedAt || new Date().toISOString();
  wb.periodEnd = wb.periodEnd || shift.endedAt || null;
  wb.issuedAt = wb.issuedAt || (shift.lineAdmission && shift.lineAdmission.admittedAt) || new Date().toISOString();
  const kinds = typeof waybillKinds === 'function' ? waybillKinds(shift, wb) : { transportKind: wb.transportKind || shift.transportKind || 'cargo', messageKind: wb.messageKind || shift.messageKind || '' };
  wb.transportKind = kinds.transportKind;
  wb.messageKind = kinds.messageKind;
  let co = typeof currentOwnCompany === 'function' ? currentOwnCompany() : null;
  // водитель/частник (нет currentAdmin): своя фирма кабинета по space — без создания карточки
  if (!co && sid && typeof state !== 'undefined' && typeof companyHasRole === 'function') {
    co = (state.companies || []).find((c) => c && c.spaceId === sid && companyHasRole(c, 'own')) || null;
  }
  const sp = sid && typeof findSpaceById === 'function' ? findSpaceById(sid) : null;
  // issuer фиксируется один раз: уже записанные значения не меняются, пустые добираются из реквизитов фирмы
  if (typeof resolveParty === 'function') {
    const p = resolveParty(co && co.id, co && co.name, sid);
    const fresh = {
      name: p.name || (co && co.name) || (sp && sp.name) || '—',
      inn: p.inn || (co && co.inn) || '',
      kpp: p.kpp || (co && co.kpp) || '',
      ogrn: p.ogrn || (co && co.ogrn) || '',
      address: p.address || (co && co.address) || '',
      phone: (co && co.phone) || '',
    };
    const prevIssuer = wb.issuer && typeof wb.issuer === 'object' ? wb.issuer : {};
    const merged = {};
    Object.keys(fresh).forEach((k) => {
      const prevVal = prevIssuer[k];
      merged[k] = prevVal && prevVal !== '—' ? prevVal : fresh[k];
    });
    wb.issuer = merged;
  }
  const drv = shift.driverName || '—';
  const rec = typeof findDriverRecord === 'function' ? findDriverRecord(shift.driverName, shift.ownCompanyId) : null;
  const lic = waybillDriverLicense(shift, rec);
  wb.driver = { name: drv, license: lic.license || '—', licenseIssuedAt: lic.licenseIssuedAt, snils: String((rec && rec.snils) || '').trim() };
  if (!wb.form) {
    const sc = rec && rec.payScheme && typeof rec.payScheme === 'object' ? rec.payScheme : null;
    // повременная (час/смена/оклад) → 4-П; сдельная (%/км/рейс) → 4-С
    wb.form = sc && (sc.hourOn || sc.shiftOn || sc.salaryOn) ? '4P' : '4C';
  }
  const vi = waybillVehicleInfo(shift);
  wb.vehicle = {
    plate: normalizeRuPlate(shift.vehiclePlate || '—'),
    model: vi.model,
    bodyType: vi.bodyType,
    hasTrailer: vi.hasTrailer,
    trailerPlate: vi.trailerPlate,
  };
  wb.preTripMedical = shift.preTripMedical || null;
  wb.preTripTech = shift.preTripTech || null;
  wb.etoSnapshot = (shift.preTripTech && shift.preTripTech.etoSnapshot) || (typeof shiftEtoSnapshot === 'function' ? shiftEtoSnapshot(shift) : null);
  wb.etoDefectFixes = shift.etoDefectFixes || null;
  wb.odometerOut = shift.preTripTech && shift.preTripTech.odometer != null
    ? +shift.preTripTech.odometer
    : (shift.lineReleaseOdometer != null ? +shift.lineReleaseOdometer : shift.odometer);
  wb.odometerIn = shift.parkingOdometer != null ? +shift.parkingOdometer : (shift.endedAt ? shift.lastOdometerPoint : null);
  wb.lineReleasedAt = (shift.preTripTech && shift.preTripTech.at) || (shift.lineAdmission && shift.lineAdmission.admittedAt) || null;
  wb.lineReturnedAt = shift.endedAt || null;
  wb.postTripMedical = shift.postTripMedical || null;
  wb.postTripTech = shift.postTripTech || null;
  const wasNumber = shift.waybill && shift.waybill.number;
  shift.waybill = wb;
  if (!wasNumber && wb.number && typeof recordFleetCrewFromWaybill === 'function') {
    recordFleetCrewFromWaybill(shift);
  }
  return wb;
}

function finalizeWaybillOnShiftClose(shift) {
  if (!shift) return;
  ensureWaybillForShift(shift);
  if (shift.waybill) {
    shift.waybill.periodEnd = shift.endedAt || new Date().toISOString();
    shift.waybill.odometerIn = shift.parkingOdometer != null ? +shift.parkingOdometer : shift.waybill.odometerIn;
    shift.waybill.lineReturnedAt = shift.endedAt || shift.waybill.lineReturnedAt;
  }
}

function listWaybillsForSpace(spaceId) {
  const sid = String(spaceId || '').trim();
  const out = [];
  (typeof state !== 'undefined' && state.shifts ? state.shifts : []).forEach((s) => {
    if (!s || !s.waybill || !s.waybill.number) return;
    if (sid && s.spaceId !== sid && s.ownCompanyId !== sid) return;
    out.push({
      shiftId: s.id,
      number: s.waybill.number,
      driverName: s.driverName,
      vehiclePlate: s.vehiclePlate,
      issuedAt: s.waybill.issuedAt,
      periodStart: s.waybill.periodStart,
      periodEnd: s.waybill.periodEnd,
      endedAt: s.endedAt,
      waybill: s.waybill,
    });
  });
  return out.sort((a, b) => new Date(b.issuedAt || 0) - new Date(a.issuedAt || 0));
}

/* waybillPrintStyles / buildWaybillHtml → waybill-doc-print-390.js (16.11: печать по составу сведений приказа № 390) */

function openWaybillPrint(shift) {
  if (!shift) return;
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Путевой лист</title></head><body>'
    + buildWaybillHtml(shift) + '</body></html>';
  if (typeof openPrintDocumentHtml === 'function') openPrintDocumentHtml(html);
}
