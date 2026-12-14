/* Функции из admin-runs.js (adminRunsScenarioKey, adminRunsHideDuringRecheck, adminRunsIsLatestScenarioRun, adminRunsFilterRun …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

function adminRunsScenarioKey(run) {
  const sid = run && run.scenarioId ? String(run.scenarioId).trim() : '';
  if (sid) return sid;
  const t = String((run && (run.task || run.id)) || '').trim();
  const m = t.match(/^(.+)\.(?:run\d+|[rw]\d+)$/i);
  return m ? m[1] : t;
}

function adminRunsHideDuringRecheck(run, allRuns) {
  if (!run || run.status !== 'rechecked') return false;
  const key = adminRunsScenarioKey(run);
  return (Array.isArray(allRuns) ? allRuns : []).some(
    (r) => adminRunsScenarioKey(r) === key && r.status === 'running',
  );
}

function adminRunsIsLatestScenarioRun(run, allRuns) {
  const key = adminRunsScenarioKey(run);
  const group = (Array.isArray(allRuns) ? allRuns : []).filter(
    (r) => adminRunsScenarioKey(r) === key,
  );
  if (!group.length) return true;
  let latest = group[0];
  group.forEach((r) => {
    const ta = String(r.startedAt || '');
    const tb = String(latest.startedAt || '');
    if (ta > tb) latest = r;
    else if (ta === tb && (r.no || 0) > (latest.no || 0)) latest = r;
  });
  return latest === run || (latest.id && latest.id === run.id);
}

function adminRunsFilterRun(run, filterId, allRuns) {
  const rid = String((run && (run.id || run.task)) || '').trim();
  if (adminRunsForceVisibleRunId && rid === adminRunsForceVisibleRunId) return true;
  if (adminRunsHideDuringRecheck(run, allRuns)) return false;
  if (!filterId || filterId === 'all') return true;
  if (filterId === 'inWork') return run.status === 'running';
  if (filterId === 'errors') {
    return run.status === 'fail' || run.status === 'warn';
  }
  if (filterId === 'done') return run.status === 'ok';
  if (filterId === 'interrupted') return run.status === 'interrupted';
  return true;
}

function adminRunsLoadFilter() {
  try {
    const v = localStorage.getItem(ADMIN_RUNS_FILTER_KEY);
    if (v === 'inWork' || v === 'errors' || v === 'done' || v === 'interrupted' || v === 'all') return v;
  } catch (_) {
    /* ignore */
  }
  return 'all';
}

function adminRunsSaveFilter(filterId) {
  try {
    localStorage.setItem(ADMIN_RUNS_FILTER_KEY, filterId);
  } catch (_) {
    /* ignore */
  }
}

function adminRunsSummaryFieldsHtml(run) {
  const f = adminRunsSummaryFields(run);
  const rows = [];
  if (f.happened) rows.push(`<p class="admin-runs-kv"><span class="admin-runs-kv-label">Что произошло:</span> ${esc(f.happened)}</p>`);
  if (f.why) rows.push(`<p class="admin-runs-kv"><span class="admin-runs-kv-label">Зачем:</span> ${esc(f.why)}</p>`);
  if (f.when) rows.push(`<p class="admin-runs-kv"><span class="admin-runs-kv-label">Когда:</span> ${esc(f.when)}</p>`);
  if (f.who) rows.push(`<p class="admin-runs-kv"><span class="admin-runs-kv-label">Кто:</span> ${esc(f.who)}</p>`);
  if (!rows.length) return '';
  return `<div class="admin-runs-kv-block">${rows.join('')}</div>`;
}

function adminRunsBuildCopyText(run) {
  const no = run.no != null ? run.no : '—';
  const title = (run.title || run.task || run.id || 'Задача').trim();
  const code = (run.taskCode || run.task || '').trim();
  const codePart = code ? ` (${code})` : '';
  const start = adminRunsFormatWhen(run.startedAt);
  const end = run.endedAt ? adminRunsFormatWhen(run.endedAt) : '…';
  const prog = adminRunsProgress(run.steps);
  const desc = (run.description || '').trim();
  const sum = adminRunsSummaryFields(run);
  const lines = [
    `Прогон №${no} — ${title}${codePart}`,
    `${start} → ${end}`,
  ];
  if (sum.happened) lines.push(`Что произошло: ${sum.happened}`);
  if (sum.why) lines.push(`Зачем: ${sum.why}`);
  if (sum.when) lines.push(`Когда: ${sum.when}`);
  if (sum.who) lines.push(`Кто: ${sum.who}`);
  if (desc) lines.push(desc);
  lines.push('Шаги:');
  const steps = Array.isArray(run.steps) ? run.steps : [];
  steps.forEach((s, i) => {
    const icon = adminRunsStepIcon(s.status);
    const label = (s.title || `Шаг ${i + 1}`).trim();
    lines.push(`${icon} ${i + 1}. ${label}`);
  });
  lines.push(`Итог: ${prog.done} из ${prog.total}`);
  const wrong = Array.isArray(run.whatsWrong) ? run.whatsWrong : [];
  if (wrong.length) {
    lines.push('Что не так:');
    wrong.forEach((w) => {
      const code = (w.code || '').trim();
      const title = (w.title || '').trim();
      const head = code ? `${code}${title ? ` — ${title}` : ''}` : title || 'Замечание';
      const text = (w.text || '').trim();
      lines.push(`- ${head}${text ? `: ${text}` : ''}`);
    });
  }
  return lines.join('\n');
}

async function adminRunsCopyText(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {
    /* fallback */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

function adminRunsShowCopiedToast() {
  let el = document.getElementById('admin-runs-copied-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'admin-runs-copied-toast';
    el.className = 'admin-runs-copied-toast';
    el.textContent = 'Скопировано';
    document.body.appendChild(el);
  }
  el.classList.add('show');
  clearTimeout(el._hideTimer);
  el._hideTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function adminRunsCopyRun(run) {
  const text = adminRunsBuildCopyText(run);
  return adminRunsCopyText(text).then((ok) => {
    if (ok) adminRunsShowCopiedToast();
    return ok;
  });
}

function adminRunsClearLongPress() {
  if (adminRunsLongPressTimer) {
    clearTimeout(adminRunsLongPressTimer);
    adminRunsLongPressTimer = null;
  }
  adminRunsLongPressTarget = null;
  adminRunsLongPressStart = null;
}
