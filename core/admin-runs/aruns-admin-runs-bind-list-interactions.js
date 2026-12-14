/* Функции из admin-runs.js (adminRunsBindListInteractions, stopAdminRunsPoll, startAdminRunsPoll, fetchAdminRunsStatus …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

function adminRunsBindListInteractions(form) {
  if (!form) return;
  form.querySelectorAll('.admin-runs-show-prev').forEach((btn) => {
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      adminRunsRevealPreviousRun(btn.getAttribute('data-prev-run-id'));
    };
  });
  form.querySelectorAll('.admin-runs-card').forEach((card) => {
    const run = adminRunsParseRunFromCard(card);
    if (run) adminRunsBindLongPress(card, run);
    const btn = card.querySelector('.admin-runs-copy-btn');
    if (btn && run) {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        adminRunsCopyRun(run);
      };
    }
  });
}

function stopAdminRunsPoll() {
  if (adminRunsPollTimer) {
    clearInterval(adminRunsPollTimer);
    adminRunsPollTimer = null;
  }
}

function startAdminRunsPoll() {
  stopAdminRunsPoll();
  adminRunsPollTimer = setInterval(() => {
    if (typeof renderAdminRuns === 'function') renderAdminRuns(false);
  }, 30000);
}

async function fetchAdminRunsStatus() {
  const url = `/runs/status.json?t=${Date.now()}`;
  const res = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`код ${res.status}`);
  return res.json();
}

function adminRunsCollapseInterruptedDefault() {
  try {
    const v = localStorage.getItem(ADMIN_RUNS_COLLAPSE_INTERRUPTED_KEY);
    if (v === '0') return false;
  } catch (_) {
    /* ignore */
  }
  return true;
}

function adminRunsDataIsStale(updatedAtIso) {
  if (!updatedAtIso) return true;
  try {
    const d = new Date(updatedAtIso);
    if (Number.isNaN(d.getTime())) return true;
    return Date.now() - d.getTime() > ADMIN_RUNS_STALE_MS;
  } catch (_) {
    return true;
  }
}

function adminRunsFormatDateShort(isoOrDate) {
  const s = String(isoOrDate || '').trim();
  if (!s) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const p = s.split('-');
    return `${p[2]}.${p[1]}.${p[0]}`;
  }
  return adminRunsFormatWhen(s);
}

function adminRunsTaskIsDone(status) {
  const s = String(status || '').toLowerCase();
  return /готов|закрыт|сделан|выполнен|done|ok на/.test(s);
}

function adminRunsTaskIsInWork(status) {
  if (!String(status || '').trim()) return true;
  return !adminRunsTaskIsDone(status);
}

function adminRunsChecklistStepIcon(state) {
  if (state === 'done') return '✓';
  if (state === 'active') return '▶';
  return '○';
}

function adminRunsFormatRelativeRu(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const sec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (sec < 0) return 'только что';
    if (sec < 45) return 'только что';
    if (sec < 90) return '1 мин назад';
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} мин назад`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} ч назад`;
    const day = Math.floor(hr / 24);
    if (day < 7) return `${day} дн назад`;
    return adminRunsFormatDateShort(iso);
  } catch (_) {
    return '';
  }
}

function adminRunsTaskChecklistProgressHtml(prog) {
  const total = prog && prog.total != null ? Number(prog.total) : 0;
  if (!total) return '';
  const done = prog && prog.done != null ? Number(prog.done) : 0;
  const label = (prog && prog.progressText) || `${done} из ${total}`;
  const barPct = Math.min(100, Math.round((done / total) * 100));
  return `<div class="admin-runs-progress-wrap admin-runs-task-progress">
    <div class="hint admin-runs-progress-label">${esc(String(label))}</div>
    <div class="admin-runs-progress" role="progressbar" aria-valuenow="${esc(String(barPct))}" aria-valuemin="0" aria-valuemax="100">
      <div class="admin-runs-progress-bar" style="width:${esc(String(barPct))}%"></div>
    </div>
  </div>`;
}

function adminRunsTaskChecklistStepsHtml(steps) {
  const list = Array.isArray(steps) ? steps : [];
  if (!list.length) return '';
  const rows = list
    .map((s) => {
      const st = (s.state || 'pending').trim();
      const text = (s.text || '').trim();
      return `<li class="admin-runs-step admin-runs-task-step admin-runs-task-step--${esc(st)}">
        <span class="admin-runs-step-icon" aria-hidden="true">${adminRunsChecklistStepIcon(st)}</span>
        <span class="admin-runs-step-title">${esc(text)}</span>
      </li>`;
    })
    .join('');
  return `<ol class="admin-runs-steps admin-runs-task-steps">${rows}</ol>`;
}

function adminRunsCursorAgentStatusLabel(status, data, agent) {
  const st = String(status || '').toUpperCase();
  const stale = !!(data && data.agentsLiveStale);
  const atIso = (data && (data.agentsLiveAt || data.agentsLiveCheckedAt)) || '';
  const atWhen = adminRunsFormatWhen(atIso);
  if (stale && (st === 'RUNNING' || st === 'CREATING')) {
    return atWhen ? `работал на ${atWhen}` : 'работал ранее';
  }
  if (st === 'RUNNING' || st === 'CREATING') return 'работает';
  if (st === 'FINISHED') return 'закончил';
  if (st === 'ERROR' || st === 'FAILED') return 'ошибка';
  return st ? st.toLowerCase() : '—';
}

function adminRunsCursorAgentsUpdatedHintHtml(data) {
  const atIso = (data && (data.agentsLiveAt || data.agentsLiveCheckedAt)) || '';
  const rel = adminRunsFormatRelativeRu(atIso);
  if (!rel) return '';
  const stale = !!(data && data.agentsLiveStale);
  const staleNote = (data && data.agentsLiveStaleNote) || '';
  if (stale) {
    const when = staleNote.replace(/^данные на\s*/i, '').trim() || adminRunsFormatWhen(atIso);
    return `<p class="hint admin-runs-agents-stale" role="status">данные на ${esc(when)}</p>`;
  }
  return `<p class="hint admin-runs-agents-updated">обновлено ${esc(rel)}</p>`;
}

function adminRunsNowIsFresh(iso) {
  if (!iso) return false;
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return false;
    return Date.now() - d.getTime() <= ADMIN_RUNS_NOW_FRESH_MS;
  } catch (_) {
    return false;
  }
}

function adminRunsTaskProgressShort(task) {
  const p = task && task.checklistProgress;
  if (!p || p.total == null) return '';
  const total = Number(p.total) || 0;
  if (!total) return '';
  const done = p.done != null ? Number(p.done) : 0;
  return `${done} из ${total}`;
}
