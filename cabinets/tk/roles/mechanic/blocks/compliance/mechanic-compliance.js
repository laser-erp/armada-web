/* АРМАДА — кабинет механика (фаза 3 E.1) */
let staffMechanicTab = 'eto';

function renderStaffMechanic() {
  if (!currentAdmin) return;
  const view = staffMechanicTab === 'tech-journal' ? 'tech-journal' : (staffMechanicTab === 'profile' ? 'profile' : 'eto');
  if (typeof staffCabinetSetChrome === 'function') staffCabinetSetChrome('mechanic', view);
  if (typeof staffCabinetRenderKpi === 'function') staffCabinetRenderKpi('mechanic', view);
  const userEl = $('staff-mechanic-user');
  if (userEl) {
    const sp = typeof findSpaceById === 'function' ? findSpaceById(currentAdmin.spaceId) : null;
    userEl.textContent = `${currentAdmin.name}${sp && sp.name ? ' · ' + sp.name : ''}`;
  }
  const body = $('staff-mechanic-body');
  if (!body) return;
  if (staffMechanicTab === 'tech-journal' && typeof renderTechControlJournalHtml === 'function') {
    body.innerHTML = renderTechControlJournalHtml(staffCabinetSpaceId());
    if (typeof wireAdminJournalsPanel === 'function') wireAdminJournalsPanel();
    return;
  }
  if (typeof renderAdminEtoBoard === 'function') {
    body.innerHTML = `<div id="staff-mech-eto-list" class="eto-shift-list-wrap">${renderAdminEtoBoard()}</div>`;
    if (typeof wireAdminShiftAdmissionBoard === 'function') wireAdminShiftAdmissionBoard();
    body.querySelectorAll('[data-shift-tech]').forEach((btn) => {
      btn.onclick = () => {
        if (typeof openShiftTechReviewDialog === 'function') openShiftTechReviewDialog(btn.dataset.shiftTech);
      };
    });
    body.querySelectorAll('[data-shift-med]').forEach((btn) => {
      btn.onclick = () => {
        if (typeof openShiftMedicalMarkDialog === 'function') openShiftMedicalMarkDialog(btn.dataset.shiftMed);
      };
    });
  } else {
    body.innerHTML = '<p class="hint">Загрузка…</p>';
  }
}
// фаза 7.1: вход (core/session/admin-auth.js) сообщает — кабинет рисует себя
if(typeof armadaCoreOn==='function') armadaCoreOn('admin:opened:mechanic', () => {
  renderStaffMechanic();
  if (typeof scheduleStaffCabinetFirstRenderRetry === 'function') scheduleStaffCabinetFirstRenderRetry();
});
