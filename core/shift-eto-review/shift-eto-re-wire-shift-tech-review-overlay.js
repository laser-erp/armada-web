/* Функции из shift-eto-review.js (wireShiftTechReviewOverlay, openShiftTechReviewDialog) — перенесено без изменений, фаза 7.4. Грузится ДО shift-eto-review.js. */

function wireShiftTechReviewOverlay(shiftId) {
  const overlay = ensureShiftTechReviewOverlay();
  const shift = (typeof findShiftById === 'function' ? findShiftById(shiftId) : null)
    || (state.shifts || []).find((s) => s.id === shiftId);
  if (!shift) return;
  const user = typeof shiftComplianceCurrentUser === 'function'
    ? shiftComplianceCurrentUser()
    : {
      role: 'admin',
      name: (globalThis.ADMIN || null) || (state.admin && state.admin.name) || 'Логист',
      adminId: state.admin && state.admin.id,
    };

  overlay.querySelectorAll('[data-eto-fix]').forEach((btn) => {
    btn.onclick = () => {
      applyEtoDefectFixed(shift, btn.dataset.etoFix, user);
      if (typeof persistShiftComplianceMark === 'function') persistShiftComplianceMark(shift);
      openShiftTechReviewDialog(shiftId);
      if (typeof afterStaffComplianceRender === 'function') afterStaffComplianceRender();
      else if (typeof renderAdmin === 'function') renderAdmin();
    };
  });

  const allowBtn = overlay.querySelector('#shift-tech-allow');
  const denyBtn = overlay.querySelector('#shift-tech-deny');
  if (allowBtn) {
    allowBtn.onclick = () => {
      if (!canTechReleaseAllowedNow(shift)) return;
      const resp = (overlay.querySelector('#shift-tech-resp') || {}).value || '';
      const odoRaw = (overlay.querySelector('#shift-tech-odo') || {}).value || '';
      const odo = +String(odoRaw).replace(/\s/g, '');
      if (Number.isNaN(odo)) { alert('Укажите одометр числом'); return; }
      applyPreTripTechMark(shift, { responsibleName: resp, odometer: odo, releaseAllowed: true }, user);
      if (typeof persistShiftComplianceMark === 'function') persistShiftComplianceMark(shift);
      overlay.hidden = true;
      if (typeof afterStaffComplianceRender === 'function') afterStaffComplianceRender();
      else if (typeof renderAdmin === 'function') renderAdmin();
    };
  }
  if (denyBtn) {
    denyBtn.onclick = () => {
      /* Замечания/причина из поля модалки; если поле пустое — прежний prompt (рабочий fallback). */
      const reasonField = overlay.querySelector('#shift-tech-deny-reason');
      const typedReason = reasonField ? String(reasonField.value || '').trim() : '';
      const reason = typedReason || prompt('Причина запрета выпуска:', (shift.preTripTech && shift.preTripTech.denyReason) || '');
      if (reason === null) return;
      if (!String(reason).trim()) { alert('Укажите причину'); return; }
      const resp = (overlay.querySelector('#shift-tech-resp') || {}).value || '';
      applyPreTripTechMark(shift, { responsibleName: resp, releaseAllowed: false, denyReason: reason }, user);
      if (typeof persistShiftComplianceMark === 'function') persistShiftComplianceMark(shift);
      overlay.hidden = true;
      if (typeof afterStaffComplianceRender === 'function') afterStaffComplianceRender();
      else if (typeof renderAdmin === 'function') renderAdmin();
    };
  }
}

function openShiftTechReviewDialog(shiftId) {
  const user = typeof shiftComplianceCurrentUser === 'function' ? shiftComplianceCurrentUser() : { role: 'admin' };
  if (typeof userCanMarkShiftTech === 'function' && !userCanMarkShiftTech(user)) {
    alert('Техконтроль может провести только логист или механик');
    return;
  }
  const shift = (typeof findShiftById === 'function' ? findShiftById(shiftId) : null)
    || (state.shifts || []).find((s) => s.id === shiftId);
  if (!shift) return;
  if (typeof isEtoDone === 'function' && !isEtoDone(shift)) {
    alert('Сначала водитель должен завершить ЕТО');
    return;
  }
  const overlay = ensureShiftTechReviewOverlay();
  const body = overlay.querySelector('#shift-tech-review-body');
  if (body) body.innerHTML = shiftTechReviewBodyHtml(shift);
  overlay.dataset.shiftId = shiftId;
  overlay.hidden = false;
  wireShiftTechReviewOverlay(shiftId);
}
