/* Функции из admin-runs.js (adminRunsTasksWorkingNowHtml, adminRunsCursorAgentsSectionHtml, adminRunsCursorAgentsBlockHtml, adminRunsTaskBranchOnlyBadgeHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

function adminRunsTasksWorkingNowHtml(tasks) {
  const list = (Array.isArray(tasks) ? tasks : []).filter(
    (t) => t && t.now && !adminRunsTaskIsDone(t.status),
  );
  if (!list.length) {
    return '<p class="hint admin-runs-empty-section">Сейчас никто не отчитывается по строке «Сейчас» в ТЗ.</p>';
  }
  list.sort((a, b) => String(b.nowAt || '').localeCompare(String(a.nowAt || '')));
  const rows = list
    .map((t) => {
      const title = (t.title || t.id || 'Задача').trim();
      const nowText = String(t.now || '').trim();
      const fresh = adminRunsNowIsFresh(t.nowAt);
      const rel = adminRunsFormatRelativeRu(t.nowAt);
      const msk = (t.nowMsk || '').trim();
      const when = msk || adminRunsFormatWhen(t.nowAt);
      const timeLine = fresh
        ? (rel ? `обновлено ${rel}` : 'обновлено недавно')
        : `давно не отчитывался (${when})`;
      const prog = adminRunsTaskProgressShort(t);
      const progHtml = prog
        ? `<span class="admin-runs-meta-chip admin-runs-now-progress">${esc(prog)}</span>`
        : '';
      const url = (t.agentUrl || '').trim();
      const chat = url
        ? `<a class="admin-runs-agent-chat" href="${esc(url)}" target="_blank" rel="noopener noreferrer">чат агента</a>`
        : '';
      const rowCls = fresh ? 'admin-runs-now-row' : 'admin-runs-now-row admin-runs-now-row--stale';
      return `<article class="${rowCls}">
        <div class="admin-runs-now-title">${esc(title)}</div>
        <p class="admin-runs-now-text">Сейчас: ${esc(nowText)}</p>
        <div class="admin-runs-now-meta">
          <span class="hint admin-runs-now-time">${esc(timeLine)}</span>
          ${progHtml}
          ${chat}
        </div>
      </article>`;
    })
    .join('');
  return `<div class="admin-runs-now-list">${rows}</div>`;
}

function adminRunsCursorAgentsSectionHtml(data) {
  if (!data || !data.agentsLiveLive) return '';
  return `<section class="admin-runs-section" aria-labelledby="admin-runs-cursor-agents-heading">
      <h2 class="admin-runs-section-title" id="admin-runs-cursor-agents-heading">Агенты Cursor</h2>
      <p class="cat-panel-hint">Дополнительно — из списка работающих помощников (если он свежий).</p>
      ${adminRunsCursorAgentsBlockHtml(data)}
    </section>`;
}

function adminRunsCursorAgentsBlockHtml(data) {
  const agents = data && Array.isArray(data.agentsLive) ? data.agentsLive : [];
  if (!agents.length) {
    return '<p class="hint admin-runs-empty-section">Агенты Cursor: список пуст.</p>';
  }
  const updatedHint = adminRunsCursorAgentsUpdatedHintHtml(data);
  const stale = !!(data && data.agentsLiveStale);
  const rows = agents
    .map((a) => {
      const name = (a.name || a.id || 'Агент').trim();
      const status = adminRunsCursorAgentStatusLabel(a.status, data, a);
      const branch = (a.branch || '—').trim();
      const rel = adminRunsFormatRelativeRu(a.createdAt);
      const ago = rel ? `${rel}` : '—';
      const url = (a.url || '').trim();
      const chat = url
        ? `<a class="admin-runs-agent-chat" href="${esc(url)}" target="_blank" rel="noopener noreferrer">открыть чат</a>`
        : '<span class="hint">нет ссылки</span>';
      const st = String(a.status || '').toUpperCase();
      const showMsg = !stale && (st === 'RUNNING' || st === 'CREATING');
      const lastMsg = showMsg && a.lastMessage ? String(a.lastMessage).trim() : '';
      const msgHtml = lastMsg
        ? `<p class="hint admin-runs-agent-lastmsg">${esc(lastMsg)}</p>`
        : '';
      return `<article class="admin-runs-agent-row">
        <div class="admin-runs-agent-title">${esc(name)}</div>
        <div class="admin-runs-agent-meta">
          <span class="admin-runs-pill admin-runs-pill--agent">${esc(status)}</span>
          <span class="admin-runs-meta-chip">${esc(branch)}</span>
          <span class="hint">начат ${esc(ago)}</span>
          ${chat}
        </div>
        ${msgHtml}
      </article>`;
    })
    .join('');
  return `${updatedHint}<div class="admin-runs-agents-list">${rows}</div>`;
}

function adminRunsTaskBranchOnlyBadgeHtml(task) {
  if (!task || !task.inBranchOnly) return '';
  const src = task.checklistSource && typeof task.checklistSource === 'object' ? task.checklistSource : null;
  const branch = ((src && src.branch) || '').trim();
  const atIso = (src && src.at) || task.checklistUpdatedAt || '';
  const rel = adminRunsFormatRelativeRu(atIso);
  const branchLabel = branch || 'ветка';
  const timeHint = rel ? ` · ${rel}` : '';
  return `<span class="admin-runs-pill admin-runs-pill--branch-only" title="Чек-лист из ветки агента, ещё не в cursor/develop на staging">в ветке ${esc(branchLabel)}, ещё не на staging${esc(timeHint)}</span>`;
}

function adminRunsTaskChecklistBlockHtml(task) {
  const steps = Array.isArray(task.checklistSteps) ? task.checklistSteps : [];
  if (!steps.length) return '';
  const prog = task.checklistProgress || {};
  const progressHtml = adminRunsTaskChecklistProgressHtml(prog);
  const stepsHtml = adminRunsTaskChecklistStepsHtml(steps);
  const src = task.checklistSource && typeof task.checklistSource === 'object' ? task.checklistSource : null;
  const updatedIso =
    task.inBranchOnly && src && src.at ? src.at : task.checklistUpdatedAt;
  const rel = adminRunsFormatRelativeRu(updatedIso);
  const updatedHtml = rel
    ? `<p class="hint admin-runs-checklist-updated">обновлено ${esc(rel)}</p>`
    : '';
  const inWork = adminRunsTaskIsInWork(task.status);
  const openAttr = inWork ? ' open' : '';
  const summaryLabel = (prog.progressText && String(prog.progressText).trim()) || 'Шаги';
  return `${progressHtml}
    <details class="admin-runs-task-checklist"${openAttr}>
      <summary class="admin-runs-task-checklist-summary">Чек-лист: ${esc(summaryLabel)}</summary>
      <div class="admin-runs-task-checklist-body">
        ${stepsHtml}
        ${updatedHtml}
      </div>
    </details>`;
}

function adminRunsLoadTasksFilter() {
  try {
    const v = localStorage.getItem(ADMIN_RUNS_TASKS_FILTER_KEY);
    if (v === 'inWork' || v === 'done') return v;
  } catch (_) {
    /* ignore */
  }
  return 'inWork';
}

function adminRunsSaveTasksFilter(filterId) {
  try {
    localStorage.setItem(ADMIN_RUNS_TASKS_FILTER_KEY, filterId);
  } catch (_) {
    /* ignore */
  }
}

function adminRunsTasksFilterHtml(tasks, activeFilter) {
  const list = Array.isArray(tasks) ? tasks : [];
  let inWork = 0;
  let done = 0;
  list.forEach((t) => {
    if (adminRunsTaskIsDone(t.status)) done += 1;
    else inWork += 1;
  });
  const tabs = [
    { id: 'inWork', label: 'В работе', n: inWork },
    { id: 'done', label: 'Готово', n: done },
  ];
  const btns = tabs
    .map((t) => {
      const on = t.id === activeFilter ? ' admin-runs-filter-btn--active' : '';
      return `<button type="button" class="admin-runs-filter-btn${on}" data-tasks-filter="${esc(t.id)}">${esc(t.label)} (${esc(String(t.n))})</button>`;
    })
    .join('');
  return `<div class="admin-runs-filters" role="tablist" aria-label="Фильтр задач">${btns}</div>`;
}
