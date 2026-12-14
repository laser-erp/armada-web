/* Функции из shift-line-admission.js (shiftLineAdmissionRefresh, shiftAdmissionStatusPills, staffRoleFromUser, userCanMarkShiftCompliance …) — перенесено без изменений, фаза 7.4. Грузится ДО shift-line-admission.js. */

function shiftLineAdmissionRefresh(shift) {
  if (!shift) return;
  if (shiftLineAdmitted(shift)) {
    shift.lineAdmission = {
      admittedAt: shift.lineAdmission && shift.lineAdmission.admittedAt
        ? shift.lineAdmission.admittedAt
        : new Date().toISOString(),
      etoOk: true,
      medicalOk: true,
      techOk: true,
    };
    if (typeof ensureWaybillForShift === 'function') ensureWaybillForShift(shift);
  } else if (shift.lineAdmission) {
    shift.lineAdmission = {
      ...shift.lineAdmission,
      admittedAt: null,
      etoOk: typeof isEtoDone === 'function' ? isEtoDone(shift) : false,
      medicalOk: shiftPreTripMedicalOk(shift),
      techOk: shiftPreTripTechOk(shift),
    };
  }
}

function shiftAdmissionStatusPills(shift) {
  const eto = typeof isEtoDone === 'function' && isEtoDone(shift);
  const med = shiftPreTripMedicalOk(shift);
  const tech = shiftPreTripTechOk(shift);
  const adm = shiftLineAdmitted(shift);
  return { eto, med, tech, admitted: adm };
}

function staffRoleFromUser(user) {
  if (user && (user.staffRole === 'mechanic' || user.staffRole === 'medical' || user.staffRole === 'logist')) {
    return user.staffRole;
  }
  if (typeof currentAdminStaffRole === 'function') return currentAdminStaffRole();
  return 'logist';
}

function userCanMarkShiftCompliance(user) {
  if (!user) return false;
  if (user.role === 'driver') return false;
  if (user.role === 'admin') {
    const sr = staffRoleFromUser(user);
    return sr === 'logist' || sr === 'mechanic' || sr === 'medical';
  }
  if (typeof isOwnerDriverUser === 'function' && isOwnerDriverUser(user)) return true;
  if (typeof isOwnerDriverCabinetActive === 'function' && isOwnerDriverCabinetActive()) return true;
  return false;
}

function userCanMarkShiftTech(user) {
  if (typeof userCanMarkShiftTechAsOwnerDriver === 'function' && userCanMarkShiftTechAsOwnerDriver()) return true;
  const u = user || {};
  if (u.role !== 'admin') return false;
  const sr = staffRoleFromUser(u);
  return sr === 'logist' || sr === 'mechanic';
}

function userCanMarkShiftMedical(user) {
  if (typeof userCanMarkShiftTechAsOwnerDriver === 'function' && userCanMarkShiftTechAsOwnerDriver()) return true;
  const u = user || {};
  if (u.role !== 'admin') return false;
  const sr = staffRoleFromUser(u);
  return sr === 'logist' || sr === 'mechanic' || sr === 'medical';
}

function userCanMarkShiftTechAsOwnerDriver() {
  return (typeof isOwnerDriverCabinetActive === 'function' && isOwnerDriverCabinetActive());
}

function shiftComplianceOwnerWarningHtml() {
  return `<p class="hint shift-compliance-warn">Вы отмечаете медосмотр и техконтроль как перевозчик. По закону отметки должны делать уполномоченные лица (медработник, механик). Убедитесь, что у вас есть право и квалификация.</p>`;
}
/** Не используется с 27.10 (частичный PATCH без версии). Оставлена: check-functions-moved запрещает удаление без разрешения. Свежая смена с сервера + только отметки допуска. */
async function shiftComplianceOnFreshServerCopy(shift){
  try{
    const res=await fetchArmadaApi('/state', { headers: armadaApiJsonHeaders() }, 30000);
    const body=await res.json().catch(()=>null);
    const p=body&&(body.payload||body);
    const fresh=p&&(p.shifts||[]).find(x=>x&&x.id===shift.id);
    if(!fresh) return null;
    const out={ ...fresh };
    SHIFT_COMPLIANCE_KEYS.forEach(k=>{ if(shift[k]!==undefined) out[k]=shift[k]; });
    return out;
  }catch(_){ return null; }
}/** Отметки допуска логиста → PATCH /shifts (таблица смен: её читает водитель) + общая запись. 26.10: медосмотр не сохранялся, техконтроль шёл только в app_state — водитель не получал допуск. */
/** Отметки одной смены — по очереди (26.10: медосмотр и техконтроль ушли параллельно со старой версией → 409). */
function persistShiftComplianceMark(shift){
  if(!shift||!shift.id) return Promise.resolve();
  const prev=shiftCompliancePushById.get(shift.id)||Promise.resolve();
  const run=prev.catch(()=>{}).then(()=>persistShiftComplianceMarkNow(shift));
  shiftCompliancePushById.set(shift.id, run);
  return run;
}
async function persistShiftComplianceMarkNow(shift){
  if(!shift) return;
  bumpDataEpoch('shift-compliance');
  if(typeof patchShiftPayload==='function'&&typeof API_BASE==='string'&&API_BASE){
    try{
      if(typeof ensureArmadaApiToken==='function') await ensureArmadaApiToken({});
      // Только id/spaceId + поля допуска, без версии: сервер накладывает их на актуальную смену
      // (upsertShiftEntity: {...existing, ...shift}) — ЕТО/одометр водителя не затираются, 409 не бывает
      // (26.10: водитель пишет смену в это же время — версия уходила вперёд, 409 ×3).
      const body={ id:shift.id, spaceId:shift.spaceId };
      if(shift.driverId) body.driverId=shift.driverId;
      SHIFT_COMPLIANCE_KEYS.forEach(k=>{ if(shift[k]!==undefined) body[k]=shift[k]; });
      const { res, data }=await patchShiftPayload(body, null);
      if(res.ok){ if(data&&data.rev!=null) shift._entityRev=Number(data.rev); }
      else console.warn('shift compliance push', res.status, data&&data.error);
    }catch(err){ console.warn('shift compliance push', err); }
  }
  persist();
}
