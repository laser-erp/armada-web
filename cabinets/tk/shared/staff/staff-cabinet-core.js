/* Общая часть кабинета ТК (фаза 7.2, 02.11): ядро кабинетов сотрудников (механик, медик) — кабинет и открытые смены.
 * Перенесено без изменений из cabinets/tk/roles/mechanic/blocks/compliance/staff-cabinet-core.js. */
/* АРМАДА — общее для кабинетов механика и медика (фаза 3 E.1) */
function afterStaffComplianceRender() {
  const mech = document.getElementById('staff-mechanic');
  const med = document.getElementById('staff-medical');
  if (mech && mech.classList.contains('show') && typeof renderStaffMechanic === 'function') {
    renderStaffMechanic();
    return;
  }
  if (med && med.classList.contains('show') && typeof renderStaffMedical === 'function') {
    renderStaffMedical();
    return;
  }
  if (typeof renderAdmin === 'function') renderAdmin();
}

function staffCabinetSpaceId() {
  return (currentAdmin && currentAdmin.spaceId) || (typeof currentSpaceId === 'function' ? currentSpaceId() : null);
}

function staffOpenShiftsInSpace() {
  const sid = staffCabinetSpaceId();
  return (state.shifts || []).filter((s) => s && !s.endedAt && (!sid || s.spaceId === sid));
}

function wireStaffCabinetUi() {
  document.querySelectorAll('[data-staff-mech-tab]').forEach((b) => {
    b.onclick = () => {
      staffMechanicTab = b.dataset.staffMechTab || 'eto';
      document.querySelectorAll('[data-staff-mech-tab]').forEach((x) => x.classList.toggle('on', x === b));
      renderStaffMechanic();
    };
  });
  document.querySelectorAll('[data-staff-med-tab]').forEach((b) => {
    b.onclick = () => {
      staffMedicalTab = b.dataset.staffMedTab || 'shifts';
      document.querySelectorAll('[data-staff-med-tab]').forEach((x) => x.classList.toggle('on', x === b));
      renderStaffMedical();
    };
  });
  const loM = $('staff-mechanic-logout');
  if (loM && typeof logoutAdmin === 'function') {
    loM.onclick = async () => {
      if (typeof armadaClearLocalOrdersCache === 'function') armadaClearLocalOrdersCache('admin-logout');
      await logoutAdmin();
    };
  }
  const loMed = $('staff-medical-logout');
  if (loMed && typeof logoutAdmin === 'function') {
    loMed.onclick = async () => {
      if (typeof armadaClearLocalOrdersCache === 'function') armadaClearLocalOrdersCache('admin-logout');
      await logoutAdmin();
    };
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wireStaffCabinetUi);
} else {
  wireStaffCabinetUi();
}
