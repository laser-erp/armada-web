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
    const examiner = ok || med.result === 'not_admitted'
      ? `<p class="eto-shift-note">${esc(med.examinerName || '—')}${med.at ? ' · ' + esc(fmt(med.at)) : ''}${med.remote ? ' · дистанционно' : ''}</p>`
      : '';
    return `<article class="eto-shift-row ${st}">
      <div class="eto-shift-main">
        <h3 class="eto-shift-title">${esc(s.driverName || 'Водитель')}</h3>
        <p class="eto-shift-meta">Смена с ${esc(fmt(s.startedAt))}</p>
        ${examiner}
      </div>
      <div class="eto-shift-side">
        <span class="eto-shift-pill ${st}">${esc(label)}</span>
        <button type="button" class="primary" data-staff-med-mark="${esc(s.id)}">Медосмотр</button>
      </div>
    </article>`;
  }).join('');
  return `<div class="eto-shift-list">${rows}</div>`;
}

/* ---------- Модалка предрейсового медосмотра (единый стиль, maket med-02) ---------- */
function _preMedEsc(v) {
  return typeof esc === 'function' ? esc(String(v == null ? '' : v)) : String(v == null ? '' : v);
}
function _preMedInitials(name) {
  const p = String(name || '').trim().split(/\s+/).filter(Boolean);
  const s = ((p[0] || '?')[0] || '') + ((p[1] || '')[0] || '');
  return s ? s.toUpperCase() : '—';
}
function closePreTripMedicalDialog() {
  const el = document.getElementById('staff-medical-mark-overlay');
  if (el) el.hidden = true;
}
function ensurePreTripMedicalOverlay() {
  let el = document.getElementById('staff-medical-mark-overlay');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'staff-medical-mark-overlay';
  el.className = 'staff-modal-overlay';
  el.hidden = true;
  el.innerHTML = `<div class="staff-modal" role="dialog" aria-modal="true" aria-labelledby="staff-med-modal-title">
    <header class="staff-modal-head">
      <span class="staff-modal-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></svg></span>
      <div class="staff-modal-headtext">
        <h2 id="staff-med-modal-title">Предрейсовый медосмотр</h2>
        <p>Отметьте результат осмотра и данные медработника — запись уйдёт в журнал</p>
      </div>
      <button type="button" class="staff-modal-close" id="staff-med-modal-close" aria-label="Закрыть">×</button>
    </header>
    <div class="staff-modal-body" id="staff-med-modal-body"></div>
    <footer class="staff-modal-foot">
      <button type="button" class="staff-btn outline" id="staff-med-modal-cancel">Отмена</button>
      <button type="button" class="staff-btn primary" id="staff-med-modal-submit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>Отметить медосмотр</button>
    </footer>
  </div>`;
  document.body.appendChild(el);
  el.querySelector('#staff-med-modal-close').onclick = () => closePreTripMedicalDialog();
  el.querySelector('#staff-med-modal-cancel').onclick = () => closePreTripMedicalDialog();
  el.addEventListener('click', (ev) => { if (ev.target === el) closePreTripMedicalDialog(); });
  return el;
}

function _preTripMedicalModalBodyHtml(s) {
  const m = s.preTripMedical || {};
  const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
  const ok = typeof shiftPreTripMedicalOk === 'function' && shiftPreTripMedicalOk(s);
  const bad = !ok && m.result === 'not_admitted';
  const stCls = ok ? 'ok' : (bad ? 'bad' : 'wait');
  const stLabel = ok ? 'Допущен' : (bad ? 'Не допущен' : 'Нет отметки');
  const avaCls = ok ? 'ok' : (bad ? 'bad' : 'wait');
  const adm = ok || !bad;
  const now = fmt(new Date().toISOString());
  const plate = s.vehiclePlate ? `<span class="staff-plate">${_preMedEsc(s.vehiclePlate)}</span>` : '';
  const meta = `Смена с ${_preMedEsc(fmt(s.startedAt))}${s.vehiclePlate ? ' · ' + _preMedEsc(s.vehiclePlate) : ''}`;
  return `<div class="staff-modal-shift">
      <span class="staff-modal-ava ${avaCls}" aria-hidden="true">${_preMedEsc(_preMedInitials(s.driverName))}</span>
      <div class="staff-modal-shift-main">
        <div class="staff-modal-shift-name"><b>${_preMedEsc(s.driverName || 'Водитель')}</b>${plate}</div>
        <div class="staff-modal-shift-meta">${meta}</div>
      </div>
      <span class="staff-chip ${stCls}">${_preMedEsc(stLabel)}</span>
    </div>
    <div class="staff-modal-cap"><span>Данные осмотра</span><span class="staff-modal-when">${_preMedEsc(now)}</span></div>
    <label class="staff-fld" for="staff-med-examiner"><span>ФИО медработника <i class="req">*</i></span>
      <input id="staff-med-examiner" type="text" autocomplete="name" value="${_preMedEsc(m.examinerName || (currentAdmin && currentAdmin.name) || '')}" placeholder="Иванова Мария Петровна" /></label>
    <label class="staff-fld" for="staff-med-org"><span>Организация / медпункт <i class="req">*</i></span>
      <input id="staff-med-org" type="text" autocomplete="organization" value="${_preMedEsc(m.organization || '')}" placeholder="ООО «Армада», медпункт «Складская»" /></label>
    <div class="staff-fld"><span>Результат осмотра <i class="req">*</i></span>
      <div class="staff-radio-row" role="radiogroup" aria-label="Результат осмотра">
        <label class="staff-radio ok"><input type="radio" name="staff-med-result" value="admitted"${adm ? ' checked' : ''} />
          <span class="staff-radio-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
          <span class="staff-radio-tx"><b>Допущен</b><i>К рейсу допущен, отметка в журнале</i></span></label>
        <label class="staff-radio bad"><input type="radio" name="staff-med-result" value="not_admitted"${!adm ? ' checked' : ''} />
          <span class="staff-radio-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg></span>
          <span class="staff-radio-tx"><b>Не допущен</b><i>К рейсу не допущен, выпуск запрещён</i></span></label>
      </div>
    </div>
    <label class="staff-check"><input type="checkbox" id="staff-med-remote"${m.remote ? ' checked' : ''} />
      <span><b>Осмотр дистанционно (медизделия)</b><i>Отметьте, если осмотр проведён дистанционно с применением медизделий.</i></span></label>
    <p class="staff-modal-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>Запись попадёт в журнал медосмотров, водитель увидит допуск в приложении.</p>
    <p class="staff-modal-err" id="staff-med-modal-err" role="alert" hidden></p>`;
}

function openPreTripMedicalDialog(shiftId, opts) {
  opts = opts || {};
  const s = (state.shifts || []).find((x) => x.id === shiftId)
    || (typeof findShiftById === 'function' ? findShiftById(shiftId) : null);
  if (!s) return;
  const overlay = ensurePreTripMedicalOverlay();
  const body = overlay.querySelector('#staff-med-modal-body');
  if (body) body.innerHTML = _preTripMedicalModalBodyHtml(s);
  const err = overlay.querySelector('#staff-med-modal-err');
  const submit = overlay.querySelector('#staff-med-modal-submit');
  const cancel = overlay.querySelector('#staff-med-modal-cancel');
  const closeFn = () => closePreTripMedicalDialog();
  cancel.onclick = closeFn;
  overlay.querySelector('#staff-med-modal-close').onclick = closeFn;
  submit.onclick = () => {
    const examinerEl = overlay.querySelector('#staff-med-examiner');
    const orgEl = overlay.querySelector('#staff-med-org');
    const resEl = overlay.querySelector('input[name="staff-med-result"]:checked');
    const remoteEl = overlay.querySelector('#staff-med-remote');
    const examiner = String((examinerEl && examinerEl.value) || '').trim();
    const org = String((orgEl && orgEl.value) || '').trim();
    if (!examiner) {
      if (err) { err.textContent = 'Укажите ФИО медработника — кто провёл осмотр.'; err.hidden = false; }
      if (examinerEl) examinerEl.focus();
      return;
    }
    if (err) { err.hidden = true; err.textContent = ''; }
    const admitted = !resEl || resEl.value !== 'not_admitted';
    const remote = !!(remoteEl && remoteEl.checked);
    const user = typeof shiftComplianceCurrentUser === 'function'
      ? shiftComplianceCurrentUser()
      : { role: 'admin', name: examiner };
    if (typeof applyPreTripMedicalMark === 'function') {
      applyPreTripMedicalMark(s, {
        examinerName: examiner,
        organization: org,
        remote,
        admitted,
        result: admitted ? 'admitted' : 'not_admitted',
      }, user);
    }
    if (typeof persistShiftComplianceMark === 'function') persistShiftComplianceMark(s);
    closePreTripMedicalDialog();
    if (typeof opts.onDone === 'function') opts.onDone(s);
    else if (typeof afterStaffComplianceRender === 'function') afterStaffComplianceRender();
    else if (typeof renderAdmin === 'function') renderAdmin();
  };
  overlay.hidden = false;
  setTimeout(() => {
    const el = overlay.querySelector('#staff-med-examiner');
    if (el && !el.value) el.focus();
  }, 30);
}

/* Прежняя цепочка prompt/confirm — запасной путь, если модалка недоступна. */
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
// фаза 7.1: вход (core/session/admin-auth.js) сообщает — кабинет рисует себя
if(typeof armadaCoreOn==='function') armadaCoreOn('admin:opened:medical', () => {
  renderStaffMedical();
  if (typeof scheduleStaffCabinetFirstRenderRetry === 'function') scheduleStaffCabinetFirstRenderRetry();
});
