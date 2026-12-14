/* Функции из admin-runs.js (renderAdminRuns, openAdminRuns) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

async function renderAdminRuns(showLoading) {
  const form = $('runs-form');
  if (!form) return;
  if (showLoading) {
    form.innerHTML = '<p class="cat-panel-hint">Загрузка…</p>';
  }
  try {
    const data = await fetchAdminRunsStatus();
    if (!data) {
      renderAdminRunsList({ runs: [] });
      return;
    }
    renderAdminRunsList(data);
  } catch (e) {
    const msg = e && e.message ? e.message : 'неизвестная ошибка';
    form.innerHTML = `<div class="empty">Не удалось загрузить данные прогонов</div>
      <p class="meta">${esc(msg)}</p>
      <button type="button" class="secondary" id="runs-refresh">Обновить</button>`;
    const refreshBtn = $('runs-refresh');
    if (refreshBtn) {
      refreshBtn.onclick = () => {
        if (typeof renderAdminRuns === 'function') renderAdminRuns(true);
      };
    }
  }
}

function openAdminRuns() {
  if (typeof isSuperAdmin !== 'function' || !isSuperAdmin()) {
    alert('Доступно только суперадмину');
    return;
  }
  stopAdminRunsPoll();
  renderAdminRuns(true);
  startAdminRunsPoll();
  show('admin-runs-screen');
  const back = $('runs-back');
  if (back) {
    back.onclick = () => {
      stopAdminRunsPoll();
      show('admin');
      if (typeof renderAdmin === 'function') renderAdmin();
    };
  }
}
