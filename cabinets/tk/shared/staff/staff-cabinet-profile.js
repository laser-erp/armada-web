/* «Забыли PIN?» для механика и медика (Евгений 15.11): кнопка «Профиль» — почта для восстановления PIN.
 * Бухгалтер работает в кабинете логиста — у него «Профиль логиста» с тем же блоком. */
function openStaffProfile(kind) {
  const body = document.getElementById(kind === 'medical' ? 'staff-medical-body' : 'staff-mechanic-body');
  if (!body) return;
  const tabsSel = kind === 'medical' ? '[data-staff-med-tab]' : '[data-staff-mech-tab]';
  document.querySelectorAll(tabsSel).forEach((x) => x.classList.remove('on'));
  const prof = document.getElementById(kind === 'medical' ? 'staff-medical-profile' : 'staff-mechanic-profile');
  if (prof) prof.classList.add('on');
  if (typeof staffCabinetSetChrome === 'function') staffCabinetSetChrome(kind, 'profile');
  if (typeof staffCabinetRenderKpi === 'function') staffCabinetRenderKpi(kind, 'profile');
  body.innerHTML = '<h2 class="form-section-title" style="margin:8px 0">Профиль</h2>';
  if (typeof mountRecoveryEmailBlock === 'function') mountRecoveryEmailBlock(body);
  else body.insertAdjacentHTML('beforeend', '<p class="hint">Блок почты не загружен — обновите страницу.</p>');
}

function wireStaffProfileButtons() {
  const m = document.getElementById('staff-mechanic-profile');
  if (m) m.onclick = () => openStaffProfile('mechanic');
  const d = document.getElementById('staff-medical-profile');
  if (d) d.onclick = () => openStaffProfile('medical');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wireStaffProfileButtons);
} else {
  wireStaffProfileButtons();
}
