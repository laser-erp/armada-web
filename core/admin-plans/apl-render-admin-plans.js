/* Функции из admin-plans.js (renderAdminPlans, openAdminPlans) — перенесено без изменений, фаза 7.4. Грузится ДО admin-plans.js. */

function renderAdminPlans() {
  paintAdminPlansNav();
  loadAdminPlanContent(adminPlansActiveId);
  const back = $('plans-back');
  if (back) back.onclick = () => { show('admin'); renderAdmin(); };
}

function openAdminPlans() {
  if (!isSuperAdmin()) {
    alert('Доступно только супер админу');
    return;
  }
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b => {
    b.classList.toggle('on', b.dataset.nav === 'plans');
  });
  if (adminPlansActiveId !== 'scenarios') adminPlansActiveId = 'scenarios';
  renderAdminPlans();
  show('admin-plans-screen');
}
