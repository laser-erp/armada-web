/* Функции medic-compliance (openStaffMedicalMarkDialogLegacy, openStaffMedicalMarkDialog, renderStaffMedical) — перенесено без изменений (разделение >200 строк). */
function openStaffMedicalMarkDialogLegacy(shiftId) {
  const s = (state.shifts || []).find((x) => x.id === shiftId);
  if (!s) return;
  const m = s.preTripMedical || {};
  const examiner = prompt('ФИО медработника (кто провёл осмотр):', m.examinerName || (currentAdmin && currentAdmin.name) || '');
  if (examiner === null) return;
  const org = prompt('Организация / медпункт:', m.organization || '');
  if (org === null) return;
  const admitted = confirm('Результат: ДОПУЩЕН к рейсу?\n«Отмена» — НЕ допущен.');
  const remote = admitted ? confirm('Осмотр дистанционно (медизделия)?') : false;
  const user = shiftComplianceCurrentUser();
  if (typeof applyPreTripMedicalMark === 'function') {
    applyPreTripMedicalMark(
      s,
      {
        examinerName: examiner,
        organization: org || '',
        remote,
        admitted,
        result: admitted ? 'admitted' : 'not_admitted',
      },
      user,
    );
  }
  if (typeof persistShiftComplianceMark === 'function') persistShiftComplianceMark(s);
  renderStaffMedical();
}

function openStaffMedicalMarkDialog(shiftId) {
  if (typeof openPreTripMedicalDialog === 'function') {
    openPreTripMedicalDialog(shiftId, { onDone: () => renderStaffMedical() });
    return;
  }
  openStaffMedicalMarkDialogLegacy(shiftId);
}

function renderStaffMedical() {
  if (!currentAdmin) return;
  const view = staffMedicalTab === 'med-journal' ? 'med-journal' : 'shifts';
  if (typeof staffCabinetSetChrome === 'function') staffCabinetSetChrome('medical', view);
  if (typeof staffCabinetRenderKpi === 'function') staffCabinetRenderKpi('medical', view);
  const userEl = $('staff-medical-user');
  if (userEl) {
    const sp = typeof findSpaceById === 'function' ? findSpaceById(currentAdmin.spaceId) : null;
    userEl.textContent = `${currentAdmin.name}${sp && sp.name ? ' · ' + sp.name : ''}`;
  }
  const body = $('staff-medical-body');
  if (!body) return;
  if (staffMedicalTab === 'med-journal' && typeof renderPreTripMedicalJournalHtml === 'function') {
    body.innerHTML = renderPreTripMedicalJournalHtml(staffCabinetSpaceId());
    if (typeof wireAdminJournalsPanel === 'function') wireAdminJournalsPanel();
    return;
  }
  body.innerHTML = renderStaffMedicalShifts();
  body.querySelectorAll('[data-staff-med-mark]').forEach((btn) => {
    btn.onclick = () => openStaffMedicalMarkDialog(btn.dataset.staffMedMark);
  });
}
