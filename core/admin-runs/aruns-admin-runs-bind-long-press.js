/* Функции из admin-runs.js (adminRunsBindLongPress, adminRunsRecheckPrevHtml, adminRunsLinkHtml, adminRunsWhatsWrongHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-runs.js. */

function adminRunsBindLongPress(cardEl, run) {
  if (!cardEl || cardEl._runsLpBound) return;
  cardEl._runsLpBound = true;
  const start = (clientX, clientY) => {
    adminRunsClearLongPress();
    adminRunsLongPressTarget = run;
    adminRunsLongPressStart = { x: clientX, y: clientY };
    adminRunsLongPressTimer = setTimeout(() => {
      adminRunsCopyRun(run);
      adminRunsClearLongPress();
    }, ADMIN_RUNS_LONG_PRESS_MS);
  };
  const move = (clientX, clientY) => {
    if (!adminRunsLongPressStart) return;
    const dx = clientX - adminRunsLongPressStart.x;
    const dy = clientY - adminRunsLongPressStart.y;
    if (Math.hypot(dx, dy) > ADMIN_RUNS_LONG_PRESS_MOVE_PX) adminRunsClearLongPress();
  };
  cardEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('.admin-runs-copy-btn')) return;
    start(e.clientX, e.clientY);
  });
  cardEl.addEventListener('pointermove', (e) => move(e.clientX, e.clientY));
  cardEl.addEventListener('pointerup', () => adminRunsClearLongPress());
  cardEl.addEventListener('pointercancel', () => adminRunsClearLongPress());
  cardEl.addEventListener('pointerleave', () => adminRunsClearLongPress());
}

function adminRunsRecheckPrevHtml(run) {
  if (!run || !run.recheckInProgress) return '';
  const no = run.recheckPreviousRunNo;
  const prevId = (run.recheckPreviousRunId || '').trim();
  if (no == null && !prevId) return '';
  const label = no != null ? `прогон №${no}` : 'предыдущий запуск';
  return `<p class="hint admin-runs-recheck-prev">Перепроверка после ошибки: <button type="button" class="linkish admin-runs-show-prev" data-prev-run-id="${esc(prevId)}">${esc(label)}</button></p>`;
}

function adminRunsLinkHtml(run) {
  const commit = (run.commit || '').trim();
  if (commit) {
    const url = `https://github.com/laser-erp/armada-perevozki/commit/${encodeURIComponent(commit)}`;
    return `<a href="${esc(url)}" target="_blank" rel="noopener" class="admin-runs-commit">${esc(commit.slice(0, 12))}</a>`;
  }
  const report = (run.report || '').trim();
  if (report && report.startsWith('http')) {
    return `<a href="${esc(report)}" target="_blank" rel="noopener">Ссылка на отчёт</a>`;
  }
  return '';
}

function adminRunsWhatsWrongHtml(items) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return '';
  const rows = list
    .map((w) => {
      const code = (w.code || '').trim();
      const title = (w.title || '').trim();
      const text = (w.text || '').trim();
      const head = code
        ? `<span class="admin-runs-wrong-code">${esc(code)}</span>${title ? ` ${esc(title)}` : ''}`
        : esc(title || 'Замечание');
      return `<li class="admin-runs-wrong-item">
        <div class="admin-runs-wrong-head">${head}</div>
        ${text ? `<p class="admin-runs-wrong-text">${esc(text)}</p>` : ''}
      </li>`;
    })
    .join('');
  return `<section class="admin-runs-wrong" aria-label="Что не так">
    <h4 class="admin-runs-wrong-title">Что не так</h4>
    <ul class="admin-runs-wrong-list">${rows}</ul>
  </section>`;
}

function adminRunsStepsHtml(steps, runStatus) {
  const list = Array.isArray(steps) ? steps : [];
  if (!list.length) {
    return '<p class="hint admin-runs-steps-empty">Шаги пока не зафиксированы</p>';
  }
  return `<ol class="admin-runs-steps">${list
    .map((s, i) => {
      const note = (s.note || '').trim();
      const when = s.at ? adminRunsFormatWhen(s.at) : '';
      const queue = adminRunsStepQueueHint(s.status, runStatus, i, list);
      const expected = Array.isArray(s.expectedArtifacts) ? s.expectedArtifacts : [];
      const waiting = Array.isArray(s.waitingArtifacts) ? s.waitingArtifacts : [];
      const artHint = expected.length
        ? `артефакты: ${expected.join(', ')}`
        : '';
      const waitHint = waiting.length ? `ожидает: ${waiting.join(', ')}` : '';
      const metaParts = [when, queue, waitHint, artHint, note].filter(Boolean);
      const meta = metaParts.join(' · ');
      const num = i + 1;
      const code = (s.code || '').trim();
      const title = (s.title || 'Шаг').trim();
      const titleHtml = code
        ? `<span class="admin-runs-step-code">${esc(code)}</span> ${esc(title)}`
        : esc(title);
      return `<li class="admin-runs-step admin-runs-step--${esc(s.status || 'pending')}">
        <span class="admin-runs-step-icon" aria-hidden="true">${adminRunsStepIcon(s.status)}</span>
        <span class="admin-runs-step-body">
          <span class="admin-runs-step-title">${num}. ${titleHtml}</span>
          ${meta ? `<span class="hint admin-runs-step-meta">${esc(meta)}</span>` : ''}
        </span>
      </li>`;
    })
    .join('')}</ol>`;
}

function adminRunsCardHtml(run) {
  const no = run.no != null ? run.no : '—';
  const desc = (run.description || '').trim();
  const prog = adminRunsProgress(run.steps);
  const barPct = prog.total ? Math.max(prog.pct, run.status === 'running' ? 8 : 0) : 0;
  const openAttr =
    run.status === 'running' ||
    (run.status === 'interrupted' && !adminRunsCollapseInterruptedDefault())
      ? ' open'
      : '';
  const link = adminRunsLinkHtml(run);
  const lastEv = (run.lastEvent || '').trim();
  const idx = run._listIndex != null ? run._listIndex : 0;
  const isRechecked = run.status === 'rechecked';
  const showWrong = (run.status === 'fail' || run.status === 'warn') && !isRechecked;
  const wrongHtml = showWrong ? adminRunsWhatsWrongHtml(run.whatsWrong) : '';
  const statusNote = (run.statusNote || '').trim();
  const kvHtml = isRechecked ? '' : adminRunsSummaryFieldsHtml(run);
  const recheckedClass = isRechecked ? ' admin-runs-card--rechecked' : '';
  const recheckPrevHtml = adminRunsRecheckPrevHtml(run);
  const runDomId = (run.id || run.task || '').trim();

  return `<details class="admin-runs-card${recheckedClass}" data-run-index="${esc(String(idx))}" data-run-id="${esc(runDomId)}"${openAttr}>
    <summary class="admin-runs-summary">
      <button type="button" class="admin-runs-copy-btn" title="Копировать" aria-label="Копировать прогон">⎘</button>
      <div class="admin-runs-summary-main">
        <span class="admin-runs-run-icon" aria-hidden="true">${adminRunsRunIcon(run.status)}</span>
        <div>
          <div class="admin-runs-card-title">Прогон №${esc(String(no))} · ${adminRunsDisplayTitle(run)}</div>
          ${desc && !isRechecked ? `<div class="hint admin-runs-card-desc">${esc(desc)}</div>` : ''}
          ${recheckPrevHtml}
          ${kvHtml}
          ${isRechecked ? '' : `<div class="admin-runs-summary-steps">${adminRunsStepsHtml(run.steps, run.status)}</div>`}
          ${wrongHtml}
        </div>
      </div>
      <div class="admin-runs-summary-meta">
        <span class="admin-runs-pill admin-runs-pill--${esc(run.status || 'running')}">${esc(adminRunsStatusLabel(run.status, statusNote, run))}</span>
        <span class="hint">${esc(adminRunsFormatWhen(run.startedAt))}${run.endedAt ? ` → ${esc(adminRunsFormatWhen(run.endedAt))}` : ''}</span>
      </div>
    </summary>
    <div class="admin-runs-card-body">
      ${
        prog.total
          ? `<div class="admin-runs-progress-wrap">
        <div class="hint admin-runs-progress-label">${esc(String(prog.done))} из ${esc(String(prog.total))}</div>
        <div class="admin-runs-progress" role="progressbar" aria-valuenow="${esc(String(barPct))}" aria-valuemin="0" aria-valuemax="100">
          <div class="admin-runs-progress-bar" style="width:${esc(String(barPct))}%"></div>
        </div>
      </div>`
          : ''
      }
      ${lastEv ? `<p class="hint admin-runs-last-event">Последнее событие: ${esc(lastEv)}</p>` : ''}
      ${link ? `<p class="hint">Коммит: ${link}</p>` : ''}
    </div>
  </details>`;
}

function adminRunsParseRunFromCard(cardEl) {
  if (!cardEl) return null;
  const idx = parseInt(cardEl.getAttribute('data-run-index') || '', 10);
  if (Number.isNaN(idx) || idx < 0 || idx >= adminRunsLastRuns.length) return null;
  return adminRunsLastRuns[idx];
}

function adminRunsRevealPreviousRun(prevRunId) {
  const id = (prevRunId || '').trim();
  if (!id) return;
  adminRunsForceVisibleRunId = id;
  adminRunsSaveFilter('all');
  const form = $('runs-form');
  const data = { runs: adminRunsFullRuns };
  renderAdminRunsList(data);
  const card = form && form.querySelector(`.admin-runs-card[data-run-id="${CSS.escape(id)}"]`);
  if (card) {
    card.open = true;
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    card.classList.add('admin-runs-card--highlight');
    setTimeout(() => card.classList.remove('admin-runs-card--highlight'), 2400);
  }
}
