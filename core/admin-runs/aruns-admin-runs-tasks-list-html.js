/* Функции из admin-runs.js (adminRunsTasksListHtml, adminRunsBugsListHtml, adminRunsFilterToolbarHtml, renderAdminRunsList) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

function adminRunsTasksListHtml(tasks, activeFilter) {
  const list = (Array.isArray(tasks) ? tasks : []).filter((t) => {
    if (activeFilter === 'done') return adminRunsTaskIsDone(t.status);
    return adminRunsTaskIsInWork(t.status);
  });
  if (!list.length) {
    return '<p class="hint admin-runs-empty-section">По этому фильтру задач нет.</p>';
  }
  const rows = list
    .map((t) => {
      const title = (t.title || t.id || 'Задача').trim();
      const status = (t.status || '—').trim();
      const executor = (t.executor || '').trim();
      const date = adminRunsFormatDateShort(t.date);
      const execHtml = executor
        ? `<span class="admin-runs-meta-chip">${esc(executor)}</span>`
        : '';
      const deployHtml = adminRunsDeployLabelHtml(t);
      const branchOnlyHtml = adminRunsTaskBranchOnlyBadgeHtml(t);
      const agentUrl = (t.agentUrl || '').trim();
      const agentChatHtml = agentUrl
        ? `<a class="admin-runs-task-agent-chat" href="${esc(agentUrl)}" target="_blank" rel="noopener noreferrer">чат агента</a>`
        : '';
      const checklistHtml = adminRunsTaskChecklistBlockHtml(t);
      return `<article class="admin-runs-doc-row">
        <div class="admin-runs-doc-title">${esc(title)}</div>
        <div class="admin-runs-doc-meta">
          <span class="admin-runs-pill admin-runs-pill--doc">${esc(status)}</span>
          ${branchOnlyHtml}
          ${deployHtml}
          ${execHtml}
          <span class="hint admin-runs-doc-date">${esc(date)}</span>
          ${agentChatHtml}
        </div>
        ${checklistHtml}
      </article>`;
    })
    .join('');
  return `<div class="admin-runs-doc-list">${rows}</div>`;
}

function adminRunsBugsListHtml(bugs, openCount) {
  const list = Array.isArray(bugs) ? bugs : [];
  const head = `<p class="admin-runs-bugs-open">Открытых багов: <strong>${esc(String(openCount != null ? openCount : 0))}</strong></p>`;
  if (!list.length) {
    return `${head}<p class="hint admin-runs-empty-section">Записей об ошибках пока нет.</p>`;
  }
  const rows = list
    .map((b) => {
      const title = (b.title || b.id || 'Баг').trim();
      const status = (b.status || '—').trim();
      const date = adminRunsFormatDateShort(b.date);
      const link = (b.link || '').trim();
      const titleHtml = link
        ? `<a href="${esc(link)}" target="_blank" rel="noopener" class="admin-runs-doc-link">${esc(title)}</a>`
        : esc(title);
      const deployHtml = adminRunsDeployLabelHtml(b);
      return `<article class="admin-runs-doc-row">
        <div class="admin-runs-doc-title">${titleHtml}</div>
        <div class="admin-runs-doc-meta">
          <span class="admin-runs-pill admin-runs-pill--doc">${esc(status)}</span>
          ${deployHtml}
          <span class="hint admin-runs-doc-date">${esc(date)}</span>
        </div>
      </article>`;
    })
    .join('');
  return `${head}<div class="admin-runs-doc-list">${rows}</div>`;
}

function adminRunsFilterToolbarHtml(counts, activeFilter) {
  const tabs = [
    { id: 'all', label: 'Все', n: counts.all },
    { id: 'inWork', label: 'В работе', n: counts.inWork },
    { id: 'errors', label: 'С ошибками', n: counts.errors },
    { id: 'done', label: 'Завершённые', n: counts.done },
    { id: 'interrupted', label: 'Прерванные', n: counts.interrupted },
  ];
  const btns = tabs
    .map((t) => {
      const on = t.id === activeFilter ? ' admin-runs-filter-btn--active' : '';
      return `<button type="button" class="admin-runs-filter-btn${on}" data-runs-filter="${esc(t.id)}">${esc(t.label)} (${esc(String(t.n))})</button>`;
    })
    .join('');
  return `<div class="admin-runs-filters" role="tablist" aria-label="Фильтр прогонов">${btns}</div>`;
}

function renderAdminRunsList(data) {
  const form = $('runs-form');
  if (!form) return;
  const scrollY = window.scrollY;
  const rawRuns = data && Array.isArray(data.runs) ? data.runs : [];
  const tasks = data && Array.isArray(data.tasks) ? data.tasks : [];
  const bugs = data && Array.isArray(data.bugs) ? data.bugs : [];
  const bugsOpen =
    data && data.bugsOpenCount != null ? data.bugsOpenCount : bugs.filter((b) => {
      const s = String(b.status || '').toLowerCase();
      if (s.includes('исправлен') || s.includes('не баг')) return false;
      return s.includes('открыт') || s.includes('в работе');
    }).length;
  adminRunsFullRuns = rawRuns;
  const sortedRuns = adminRunsSortRuns(rawRuns);
  const allRuns = adminRunsLimitRunsForDisplay(sortedRuns);
  const activeFilter = adminRunsLoadFilter();
  const tasksFilter = adminRunsLoadTasksFilter();
  const counts = adminRunsFilterCounts(rawRuns);
  const runs = allRuns.filter((r) => adminRunsFilterRun(r, activeFilter, allRuns));
  const updatedIso = data && data.updatedAt ? data.updatedAt : '';
  const updated = updatedIso ? adminRunsFormatWhen(updatedIso) : '—';
  const stale = adminRunsDataIsStale(updatedIso);
  const staleBanner = stale
    ? '<div class="admin-runs-stale-banner" role="status">Данные устарели</div>'
    : '';
  const stagingBanner = adminRunsStagingDeployBannerHtml(data && data.stagingDeploy);
  const autoLoop = (data && data.autoLoopLastLine) ? String(data.autoLoopLastLine).trim() : '';
  runs.forEach((run, i) => {
    run._listIndex = i;
  });
  adminRunsLastRuns = runs;
  const rows = runs.length
    ? runs.map((run) => adminRunsCardHtml(run)).join('')
    : '<div class="empty">По этому фильтру прогонов нет. Выберите «Все» или обновите список.</div>';
  form.innerHTML = `
    <div class="admin-runs-updated-block">
      ${staleBanner}
      ${stagingBanner}
      <p class="admin-runs-updated-large" id="runs-updated-at">Обновлено: ${esc(updated)}</p>
      <div class="row admin-runs-toolbar-row">
        <button type="button" class="secondary" id="runs-refresh">Обновить</button>
        <span class="hint">Автообновление каждые 30 с · прогоны на сервере ~раз в минуту</span>
      </div>
    </div>
    <section class="admin-runs-section" aria-labelledby="admin-runs-working-now-heading">
      <h2 class="admin-runs-section-title" id="admin-runs-working-now-heading">Сейчас работают</h2>
      <p class="cat-panel-hint">По строке «Сейчас» в заданиях (обновление раз в 1–2 мин).</p>
      ${adminRunsTasksWorkingNowHtml(tasks)}
    </section>
    <section class="admin-runs-section" aria-labelledby="admin-runs-tasks-heading">
      <h2 class="admin-runs-section-title" id="admin-runs-tasks-heading">Задачи</h2>
      <p class="cat-panel-hint">Из заданий — по строке «Статус».</p>
      ${adminRunsTasksFilterHtml(tasks, tasksFilter)}
      ${adminRunsTasksListHtml(tasks, tasksFilter)}
    </section>
    <section class="admin-runs-section" aria-labelledby="admin-runs-runs-heading">
      <h2 class="admin-runs-section-title" id="admin-runs-runs-heading">Прогоны и сценарии</h2>
      <p class="hint admin-runs-longpress-hint">Долгое нажатие на прогон — копировать</p>
      ${adminRunsFilterToolbarHtml(counts, activeFilter)}
      ${autoLoop ? `<p class="hint admin-runs-autoloop">Автоцикл: ${esc(autoLoop)}</p>` : ''}
      <div class="admin-runs-list">${rows}</div>
    </section>
    <section class="admin-runs-section" aria-labelledby="admin-runs-bugs-heading">
      <h2 class="admin-runs-section-title" id="admin-runs-bugs-heading">Баги</h2>
      ${adminRunsBugsListHtml(bugs, bugsOpen)}
    </section>
    ${adminRunsCursorAgentsSectionHtml(data)}`;
  adminRunsBindListInteractions(form);
  window.scrollTo(0, scrollY);
  form.querySelectorAll('[data-runs-filter]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-runs-filter') || 'all';
      adminRunsSaveFilter(id);
      renderAdminRunsList(data);
    };
  });
  form.querySelectorAll('[data-tasks-filter]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-tasks-filter') || 'inWork';
      adminRunsSaveTasksFilter(id);
      renderAdminRunsList(data);
    };
  });
  const refreshBtn = $('runs-refresh');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      if (typeof renderAdminRuns === 'function') renderAdminRuns(true);
    };
  }
}
