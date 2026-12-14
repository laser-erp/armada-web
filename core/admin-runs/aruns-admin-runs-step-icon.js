/* Функции из admin-runs.js (adminRunsStepIcon, adminRunsRunIcon, adminRunsStatusLabel, adminRunsDeployPillClass …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

function adminRunsStepIcon(status) {
  if (status === 'ok') return '✅';
  if (status === 'fail') return '❌';
  if (status === 'warn') return '⚠️';
  if (status === 'running') return '⏳';
  return '○';
}

function adminRunsRunIcon(status) {
  if (status === 'ok') return '✅';
  if (status === 'fail') return '❌';
  if (status === 'warn') return '⚠️';
  if (status === 'interrupted') return '⏹';
  if (status === 'rechecked') return '↪';
  return '⏳';
}

function adminRunsStatusLabel(status, statusNote, run) {
  if (status === 'running' && run && run.recheckInProgress) {
    return 'Перепроверка';
  }
  if (status === 'rechecked') {
    const n = run && run.recheckedByRunNo != null ? run.recheckedByRunNo : null;
    if (n != null) return `Перепроверен (прогон №${n})`;
    const note = (statusNote || '').trim();
    return note || 'Перепроверен';
  }
  if (status === 'ok') return 'Готово';
  if (status === 'fail') return 'Ошибка';
  if (status === 'warn') {
    const note = (statusNote || '').trim();
    if (note) return note;
    return 'Замечания';
  }
  if (status === 'running') return 'В работе';
  if (status === 'interrupted') {
    const note = (statusNote || '').trim();
    return note || 'Прервано';
  }
  return 'Ожидание';
}

function adminRunsDeployPillClass(label) {
  const lb = String(label || 'unknown').toLowerCase();
  if (lb === 'staging') return 'admin-runs-pill--deploy-staging';
  if (lb === 'develop') return 'admin-runs-pill--deploy-develop';
  if (lb === 'main') return 'admin-runs-pill--deploy-main';
  if (lb === 'branch') return 'admin-runs-pill--deploy-branch';
  return 'admin-runs-pill--deploy-unknown';
}

function adminRunsDeployLabelHtml(item) {
  if (!item || !item.deployLabel) return '';
  const text = (item.deployLabelText || item.deployLabel || '').trim();
  if (!text) return '';
  const cls = adminRunsDeployPillClass(item.deployLabel);
  return `<span class="admin-runs-pill ${cls}" title="${esc(text)}">${esc(text)}</span>`;
}

function adminRunsStagingDeployBannerHtml(stagingDeploy) {
  const sd = stagingDeploy && typeof stagingDeploy === 'object' ? stagingDeploy : null;
  if (!sd || !sd.commit) return '';
  const build = (sd.build || '—').trim() || '—';
  const short = String(sd.commit).slice(0, 7);
  const when = adminRunsFormatWhen(sd.at);
  return `<p class="admin-runs-staging-now" role="status">На staging сейчас: сборка ${esc(build)}, коммит ${esc(short)}, выкачено ${esc(when)}</p>`;
}

function adminRunsFormatWhen(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const parts = new Intl.DateTimeFormat('ru-RU', {
      timeZone: ADMIN_RUNS_MSK,
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(d);
    const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
    return `${get('day')}.${get('month')} ${get('hour')}:${get('minute')} МСК`;
  } catch (_) {
    return '—';
  }
}

function adminRunsProgress(steps) {
  const list = Array.isArray(steps) ? steps : [];
  const total = list.length;
  if (!total) return { done: 0, total: 0, pct: 0 };
  let done = 0;
  list.forEach((s) => {
    if (s.status === 'ok') done += 1;
  });
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}

function adminRunsStepQueueHint(status, runStatus, stepIndex, steps) {
  if (status !== 'pending' || runStatus !== 'running') return '';
  const prev = steps.slice(0, stepIndex);
  const activeDone = prev.every((s) => s.status === 'ok');
  if (!activeDone) return 'в очереди';
  const hasRunning = steps.some((s) => s.status === 'running');
  if (!hasRunning && stepIndex > 0 && prev[prev.length - 1].status === 'ok') return 'в очереди';
  if (status === 'pending') return 'в очереди';
  return '';
}

function adminRunsDisplayTitle(run) {
  const title = (run.title || run.task || run.id || 'Задача').trim();
  const code = (run.taskCode || '').trim();
  if (!code) return esc(title);
  return `${esc(title)} <span class="admin-runs-task-code">${esc(code)}</span>`;
}

function adminRunsSummaryFields(run) {
  const s = run.summary && typeof run.summary === 'object' ? run.summary : {};
  const start = adminRunsFormatWhen(run.startedAt);
  const end = run.endedAt ? adminRunsFormatWhen(run.endedAt) : '…';
  const when = `${start}–${end}`;
  return {
    happened: (s.happened || '').trim(),
    why: (s.why || '').trim(),
    who: (s.who || '').trim(),
    when,
  };
}

function adminRunsRunHasQueuedSteps(run) {
  if (run.status !== 'running') return false;
  const steps = Array.isArray(run.steps) ? run.steps : [];
  if (!steps.length) return false;
  const hasRunning = steps.some((st) => st.status === 'running');
  const hasPending = steps.some((st) => st.status === 'pending');
  return hasPending && !hasRunning;
}

function adminRunsSortRank(run) {
  if (run.status === 'running') {
    return adminRunsRunHasQueuedSteps(run) ? 1 : 0;
  }
  if (run.status === 'fail') return 2;
  if (run.status === 'warn') return 3;
  if (run.status === 'ok') return 4;
  if (run.status === 'interrupted') return 6;
  if (run.status === 'rechecked') return 7;
  return 5;
}

function adminRunsSortRuns(runs) {
  return runs.slice().sort((a, b) => {
    const ra = adminRunsSortRank(a);
    const rb = adminRunsSortRank(b);
    if (ra !== rb) return ra - rb;
    const ta = String(a.startedAt || '');
    const tb = String(b.startedAt || '');
    if (tb !== ta) return tb.localeCompare(ta);
    const na = a.no != null ? a.no : 0;
    const nb = b.no != null ? b.no : 0;
    return nb - na;
  });
}

function adminRunsListPriorityStatus(status) {
  return status === 'fail' || status === 'warn' || status === 'running';
}

/** В списке всегда все fail/warn/running; остальные — не больше ADMIN_RUNS_LIST_LIMIT. */
function adminRunsLimitRunsForDisplay(sortedRuns, limit = ADMIN_RUNS_LIST_LIMIT) {
  const list = Array.isArray(sortedRuns) ? sortedRuns : [];
  let otherKept = 0;
  return list.filter((r) => {
    if (adminRunsListPriorityStatus(r.status)) return true;
    if (otherKept >= limit) return false;
    otherKept += 1;
    return true;
  });
}

function adminRunsFilterCounts(runs) {
  const list = Array.isArray(runs) ? runs : [];
  let inWork = 0;
  let errors = 0;
  let done = 0;
  let interrupted = 0;
  list.forEach((r) => {
    if (r.status === 'running') inWork += 1;
    if (r.status === 'fail' || r.status === 'warn') errors += 1;
    if (r.status === 'ok') done += 1;
    if (r.status === 'interrupted') interrupted += 1;
  });
  return { all: list.length, inWork, errors, done, interrupted };
}
