/* АРМАДА — кабинет медработника (фаза 3 E.1) */
let staffMedicalTab = 'shifts';

function renderStaffMedicalShifts() {
  const shifts = staffOpenShiftsInSpace();
  if (!shifts.length) {
    return '<p class="hint">Нет открытых смен в этом кабинете.</p>';
  }
  const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
  const rows = shifts.map((s) => {
    const med = s.preTripMedical || {};
    const ok = typeof shiftPreTripMedicalOk === 'function' && shiftPreTripMedicalOk(s);
    const st = ok ? 'ok' : (med.result === 'not_admitted' ? 'bad' : 'wait');
    const label = ok ? 'Допущен' : (med.result === 'not_admitted' ? 'Не допущен' : 'Нет отметки');
    return `<article class="eto-shift-row ${st}">
      <div class="eto-shift-main">
        <h3 class="eto-shift-title">${esc(s.driverName || 'Водитель')}</h3>
        <p class="eto-shift-meta">Смена с ${esc(fmt(s.startedAt))}</p>
      </div>
      <div class="eto-shift-side">
        <span class="eto-shift-pill ${st}">${esc(label)}</span>
        <button type="button" class="primary" data-staff-med-mark="${esc(s.id)}">Медосмотр</button>
      </div>
    </article>`;
  }).join('');
  return `<div class="eto-shift-list">${rows}</div>`;
}

function openStaffMedicalMarkDialog(shiftId) {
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

function renderStaffMedical() {
  if (!currentAdmin) return;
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
// фаза 7.1: вход (core/session/admin-auth.js) сообщает — кабинет рисует себя
if(typeof armadaCoreOn==='function') armadaCoreOn('admin:opened:medical', () => renderStaffMedical());
