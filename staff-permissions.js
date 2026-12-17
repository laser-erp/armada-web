/* АРМАДА — права ролей в кабинете (Евгений 28.10: «роли — шаблоны»; №146 бухгалтер). Сервер проверяет те же права
 * (armada-api/src/auth/staff-permissions.mjs) — здесь только вид: лишние кнопки роли не показываем. */

const STAFF_ROLE_TEMPLATES = {
  logist: ['orders.view', 'orders.edit', 'orders.assign', 'docs.view', 'billing.edit', 'companies.edit', 'fleet.edit', 'waybills', 'reports.view', 'exchange'],
  mechanic: ['shifts.eto', 'fleet.edit', 'waybills'],
  medical: ['shifts.medical'],
  accountant: ['orders.view', 'docs.view', 'billing.edit', 'companies.edit', 'reports.view'],
};

function currentStaffRoleId() {
  if (typeof currentAdmin === 'undefined' || !currentAdmin) return '';
  const r = String(currentAdmin.staffRole || 'logist').trim().toLowerCase();
  return STAFF_ROLE_TEMPLATES[r] ? r : 'logist';
}

/** Есть ли у текущего сотрудника право. Суперадмин — все. */
function currentStaffCan(perm) {
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  const r = currentStaffRoleId();
  if (!r) return false;
  return STAFF_ROLE_TEMPLATES[r].includes(perm);
}

/** Вид кабинета по роли: класс на body (CSS прячет кнопки без права) + пункты меню. */
function applyStaffRoleChrome() {
  if (typeof document === 'undefined' || !document.body) return;
  const r = currentStaffRoleId();
  document.body.classList.toggle('staff-role-accountant', r === 'accountant');
  const hideNoPerm = (sel, perm) => document.querySelectorAll(sel).forEach((el) => { if (!currentStaffCan(perm)) el.style.display = 'none'; });
  hideNoPerm('.admin-nav-item[data-nav="eto"]', 'shifts.eto');
  hideNoPerm('.admin-nav-item[data-nav="exchange"]', 'exchange');
  hideNoPerm('#admin-new', 'orders.edit');
  hideNoPerm('#admin-goto-exchange', 'exchange');
  hideNoPerm('#admin-goto-park', 'fleet.edit');
  hideNoPerm('#admin-as-driver', 'orders.edit');
  // Платёжный календарь (task-42): видят руководитель/логист/бухгалтер/супер; механику/медику пункт не показываем.
  const paycalNav = document.querySelector('.admin-nav-item[data-nav="payment-calendar"]');
  if (paycalNav) {
    const canPaycal = currentStaffCan('orders.view') || currentStaffCan('docs.view') || currentStaffCan('billing.edit');
    paycalNav.style.display = canPaycal ? '' : 'none';
  }
}

/** Бухгалтер: назначение и создание заявок скрыты (сервер всё равно ответит 403 — №146). */
(function staffRoleStyles() {
  if (typeof document === 'undefined' || document.getElementById('staff-role-styles')) return;
  const st = document.createElement('style');
  st.id = 'staff-role-styles';
  st.textContent = 'body.staff-role-accountant .kanban-assign-box,body.staff-role-accountant .ex-assign,'
    + 'body.staff-role-accountant #admin-new,body.staff-role-accountant .depart-assigned{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
})();
