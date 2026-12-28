/* Функции из shift-line-admission.js (shiftComplianceMarkedBy, shiftPreTripMedicalOk, shiftPreTripTechOk, shiftModuleOn …) — перенесено без изменений, фаза 7.4. Грузится ДО shift-line-admission.js. */
function shiftComplianceMarkedBy(user) {
  if (!user || typeof user !== 'object') {
    return { role: 'admin', name: '—', adminId: null };
  }
  if (user.role === 'driver') {
    return { role: 'driver', name: user.driverName || 'Водитель', adminId: null, driverId: user.driverId || null };
  }
  return {
    role: user.role || 'admin',
    name: user.name || user.adminName || user.driverName || 'Логист',
    adminId: user.adminId || user.id || null,
  };
}

function shiftPreTripMedicalOk(shift) {
  const m = shift && shift.preTripMedical;
  if (!m || typeof m !== 'object') return false;
  return String(m.result || '').toLowerCase() === 'admitted' && !!m.at;
}

function shiftPreTripTechOk(shift) {
  const t = shift && shift.preTripTech;
  if (!t || typeof t !== 'object') return false;
  if (t.releaseAllowed === false || String(t.result || '').toLowerCase() === 'release_denied') return false;
  if (t.releaseAllowed !== true && String(t.result || '').toLowerCase() !== 'release_allowed') return false;
  if (typeof shiftEtoOpenDefects === 'function' && shiftEtoOpenDefects(shift).length) return false;
  return !!t.at && t.odometer != null && !Number.isNaN(+t.odometer);
}

/** Модуль кабинета смены включён? (Евгений 28.10: медосмотр и техконтроль механиком — модули; без модуля — не требуются).
 *  Без файла модулей (старые сборки/тесты) — как раньше: требуются.
 *  28.12.2026: если space смены не найден в локальном state (старый/неполный кэш /v) — модуль считаем
 *  выключенным, а не включённым: иначе водителю показывается ложное «Нужен допуск» при выключенных модулях. */
function shiftModuleOn(shift, moduleId) {
  if (typeof spaceModuleEnabled !== 'function' || typeof findSpaceById !== 'function') return true;
  const sid = shift && (shift.spaceId || (typeof shiftSpaceId === 'function' ? shiftSpaceId(shift) : null));
  const sp = sid ? findSpaceById(sid) : null;
  if (!sp) {
    // неизвестный кабинет: opt-in модули (медосмотр/техконтроль) считаем выключенными,
    // остальные — как раньше (включены); так водитель не блокируется ложным допуском.
    return typeof SPACE_MODULE_OPT_IN === 'undefined' ? true : !SPACE_MODULE_OPT_IN.includes(moduleId);
  }
  return spaceModuleEnabled(sp, moduleId);
}

function shiftLineAdmitted(shift) {
  if (!shift || shift.endedAt) return false;
  if (typeof isEtoDone === 'function' && !isEtoDone(shift)) return false;
  const medOk = !shiftModuleOn(shift, 'medical') || shiftPreTripMedicalOk(shift);
  const techOk = !shiftModuleOn(shift, 'mechanic') || shiftPreTripTechOk(shift);
  return medOk && techOk;
}

function shiftLineAdmissionMissing(shift) {
  const miss = [];
  if (!shift) {
    miss.push('откройте смену');
    return miss;
  }
  if (typeof isEtoDone === 'function' && !isEtoDone(shift)) miss.push('завершите ЕТО');
  if (shiftModuleOn(shift, 'medical') && !shiftPreTripMedicalOk(shift)) miss.push('нужна отметка предрейсового медосмотра (допуск)');
  if (shiftModuleOn(shift, 'mechanic') && !shiftPreTripTechOk(shift)) {
    const t = shift.preTripTech;
    if (t && t.releaseAllowed === false) miss.push('техконтроль: выпуск не разрешён' + (t.denyReason ? ' (' + t.denyReason + ')' : ''));
    else if (typeof shiftEtoOpenDefects === 'function' && shiftEtoOpenDefects(shift).length) {
      miss.push('техконтроль: устраните неисправности ЕТО и отметьте «исправлено»');
    } else miss.push('нужна отметка предрейсового техконтроля (проверка ЕТО)');
  }
  return miss;
}

function shiftLineAdmissionBlockMessage(shift) {
  const miss = shiftLineAdmissionMissing(shift);
  if (!miss.length) return null;
  if (miss.length === 1) return 'Сначала ' + miss[0] + '.';
  return 'До выезда не хватает: ' + miss.join('; ') + '.';
}

function shiftPostTripRequired(shift) {
  const kind = String(shift && (shift.transportKind || shift.waybillKind) || '').toLowerCase();
  if (kind === 'passenger' || kind === 'passengers' || kind === 'dangerous') {
    return { medical: true, technical: true };
  }
  if (shift && shift.waybill && shift.waybill.passengerOrDangerous) {
    return { medical: true, technical: true };
  }
  return { medical: false, technical: false };
}

function shiftPostTripMedicalOk(shift) {
  const req = shiftPostTripRequired(shift);
  if (!req.medical) return true;
  const m = shift && shift.postTripMedical;
  return !!(m && m.at && String(m.result || '').toLowerCase() === 'admitted');
}

function shiftPostTripTechOk(shift) {
  const req = shiftPostTripRequired(shift);
  if (!req.technical) return true;
  const t = shift && shift.postTripTech;
  return !!(t && t.at && (t.releaseAllowed === true || String(t.result || '').toLowerCase() === 'ok'));
}

function shiftPostTripBlockMessage(shift) {
  const req = shiftPostTripRequired(shift);
  if (!req.medical && !req.technical) return null;
  const parts = [];
  if (req.medical && !shiftPostTripMedicalOk(shift)) parts.push('послерейсовый медосмотр');
  if (req.technical && !shiftPostTripTechOk(shift)) parts.push('послерейсовый техконтроль');
  if (!parts.length) return null;
  return 'Перед закрытием смены нужны отметки: ' + parts.join(', ') + ' (вносит логист).';
}

function canDriverDepartAfterAdmission(shift) {
  return shiftLineAdmitted(shift) && !shiftPostTripBlockMessage(shift);
}

function normalizeRuPlate(plate) {
  const p = String(plate || '').trim().toUpperCase().replace(/\s+/g, ' ');
  return p;
}

function applyPreTripMedicalMark(shift, form, byUser) {
  if (!shift) return shift;
  const at = form.at || new Date().toISOString();
  const admitted = form.admitted !== false && String(form.result || '').toLowerCase() !== 'not_admitted';
  shift.preTripMedical = {
    at,
    result: admitted ? 'admitted' : 'not_admitted',
    examinerName: String(form.examinerName || form.fio || '').trim(),
    organization: String(form.organization || '').trim(),
    remote: !!form.remote,
    markedBy: shiftComplianceMarkedBy(byUser),
  };
  shiftLineAdmissionRefresh(shift);
  if (typeof recordMedicalJournalFromShift === 'function') recordMedicalJournalFromShift(shift, 'pre_trip');
  return shift;
}

function applyPreTripTechMark(shift, form, byUser) {
  if (!shift) return shift;
  if (byUser && byUser.role === 'driver') {
    const ownerOk = (typeof isOwnerDriverCabinetActive === 'function' && isOwnerDriverCabinetActive())
      || (typeof isOwnerDriverUser === 'function' && isOwnerDriverUser(byUser));
    if (!ownerOk) return shift;
  }
  const odo = form.odometer != null ? +form.odometer : (shift.odometer != null ? +shift.odometer : null);
  const at = form.at || new Date().toISOString();
  const releaseAllowed = form.releaseAllowed !== false && form.releaseAllowed !== 'deny';
  if (releaseAllowed && typeof canTechReleaseAllowedNow === 'function' && !canTechReleaseAllowedNow(shift)) {
    return shift;
  }
  const denyReason = releaseAllowed ? '' : String(form.denyReason || form.reason || '').trim();
  if (!releaseAllowed && !denyReason) return shift;
  shift.preTripTech = {
    at,
    releaseAllowed,
    result: releaseAllowed ? 'release_allowed' : 'release_denied',
    denyReason: releaseAllowed ? '' : denyReason,
    responsibleName: String(form.responsibleName || form.fio || '').trim(),
    odometer: releaseAllowed ? odo : (shift.preTripTech && shift.preTripTech.odometer),
    etoSnapshot: typeof shiftEtoSnapshot === 'function' ? shiftEtoSnapshot(shift) : null,
    etoReviewedAt: at,
    markedBy: shiftComplianceMarkedBy(byUser),
  };
  if (releaseAllowed && odo != null && !Number.isNaN(odo)) {
    shift.lineReleaseOdometer = odo;
  }
  shiftLineAdmissionRefresh(shift);
  if (typeof recordTechControlJournalFromShift === 'function') recordTechControlJournalFromShift(shift, 'pre_trip');
  return shift;
}

function applyPostTripMedicalMark(shift, form, byUser) {
  if (!shift) return shift;
  shift.postTripMedical = {
    at: form.at || new Date().toISOString(),
    result: 'admitted',
    examinerName: String(form.examinerName || '').trim(),
    organization: String(form.organization || '').trim(),
    remote: !!form.remote,
    markedBy: shiftComplianceMarkedBy(byUser),
  };
  if (typeof recordMedicalJournalFromShift === 'function') recordMedicalJournalFromShift(shift, 'post_trip');
  return shift;
}

function applyPostTripTechMark(shift, form, byUser) {
  if (!shift) return shift;
  shift.postTripTech = {
    at: form.at || new Date().toISOString(),
    releaseAllowed: true,
    result: 'ok',
    responsibleName: String(form.responsibleName || '').trim(),
    markedBy: shiftComplianceMarkedBy(byUser),
  };
  if (typeof recordTechControlJournalFromShift === 'function') recordTechControlJournalFromShift(shift, 'post_trip');
  return shift;
}
