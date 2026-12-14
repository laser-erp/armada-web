/* Функции из admin-plans-scenarios.js (plansScenarioChainsUrl, plansScenarioStatusUrl, plansScenarioRunKey, plansScenarioFormatWhen …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-plans-scenarios.js. */

function plansScenarioChainsUrl() {
  const build = typeof APP_BUILD === 'string' ? APP_BUILD : '';
  return '/plans/scenario-chains.json' + (build ? '?v=' + encodeURIComponent(build) : '');
}

function plansScenarioStatusUrl() {
  return '/runs/status.json?t=' + Date.now();
}

function plansScenarioRunKey(run) {
  if (typeof globalThis.__adminRunsScenarioKey === 'function') {
    return globalThis.__adminRunsScenarioKey(run);
  }
  const sid = run && run.scenarioId ? String(run.scenarioId).trim() : '';
  if (sid) return sid;
  const t = String((run && (run.task || run.id)) || '').trim();
  const m = t.match(/^(.+)\.(?:run\d+|[rw]\d+)$/i);
  return m ? m[1] : t;
}

function plansScenarioFormatWhen(iso) {
  if (typeof globalThis.adminRunsFormatWhen === 'function') {
    return globalThis.adminRunsFormatWhen(iso);
  }
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const parts = new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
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

function plansScenarioUiFromRunStatus(status, statusNote, waitingDecision) {
  if (waitingDecision) {
    return { key: 'waiting', label: 'ждёт решения', icon: '⏸' };
  }
  if (status === 'ok') return { key: 'passed', label: 'пройден', icon: '✅' };
  if (status === 'fail') return { key: 'fail', label: 'красный', icon: '❌' };
  if (status === 'warn') return { key: 'fail', label: 'красный', icon: '⚠️' };
  if (status === 'running') return { key: 'running', label: 'в работе', icon: '⏳' };
  if (status === 'interrupted') return { key: 'fail', label: 'красный', icon: '⏹' };
  if (status === 'rechecked') return { key: 'passed', label: 'пройден', icon: '↪' };
  if (statusNote && /заблок|блокир/i.test(statusNote)) {
    return { key: 'waiting', label: 'ждёт решения', icon: '⏸' };
  }
  return { key: 'not_run', label: 'не запускался', icon: '○' };
}

function plansScenarioLatestRuns(runs) {
  const list = Array.isArray(runs) ? runs : [];
  const byKey = new Map();
  list.forEach((run) => {
    const key = String(plansScenarioRunKey(run) || '').trim().toLowerCase();
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, run);
      return;
    }
    const ta = String(run.startedAt || '');
    const tb = String(prev.startedAt || '');
    if (ta > tb || (ta === tb && (run.no || 0) > (prev.no || 0))) {
      byKey.set(key, run);
    }
  });
  return byKey;
}

function plansScenarioMatchRunStep(run, stepDef) {
  const codes = Array.isArray(stepDef.runStepCodes) ? stepDef.runStepCodes : [];
  const steps = Array.isArray(run.steps) ? run.steps : [];
  if (!codes.length) return null;
  const norm = (c) => String(c || '').trim().toUpperCase();
  const want = new Set(codes.map(norm));
  for (const s of steps) {
    const sc = norm(s.code);
    if (want.has(sc)) return s;
    for (const w of want) {
      if (sc && (sc.startsWith(w) || w.startsWith(sc))) return s;
    }
  }
  return null;
}

function plansScenarioResolveStep(stepDef, latestByTask) {
  const waiting = !!stepDef.waitingDecision;
  const tasks = Array.isArray(stepDef.runTasks) ? stepDef.runTasks : [];
  let bestRun = null;
  let bestStep = null;
  tasks.forEach((tid) => {
    const run = latestByTask.get(String(tid).trim().toLowerCase());
    if (!run) return;
    const matched = plansScenarioMatchRunStep(run, stepDef);
    if (!bestRun) {
      bestRun = run;
      bestStep = matched;
      return;
    }
    const ta = String(run.startedAt || '');
    const tb = String(bestRun.startedAt || '');
    if (ta > tb) {
      bestRun = run;
      bestStep = matched;
    }
  });
  if (!bestRun) {
    const ui = plansScenarioUiFromRunStatus(null, null, waiting);
    return {
      ui,
      run: null,
      runStep: null,
      when: '—',
      runLabel: '',
    };
  }
  const st = bestStep ? bestStep.status : bestRun.status;
  const note = bestStep ? bestStep.statusNote : bestRun.statusNote;
  const ui = plansScenarioUiFromRunStatus(st, note, waiting && st !== 'ok');
  const when = plansScenarioFormatWhen(bestRun.endedAt || bestRun.startedAt);
  const runLabel = bestRun.no != null ? `прогон №${bestRun.no}` : (bestRun.id || '');
  return { ui, run: bestRun, runStep: bestStep, when, runLabel };
}

function plansScenarioResolveChain(chain, latestByTask) {
  const steps = Array.isArray(chain.steps) ? chain.steps : [];
  const resolved = steps.map((s) => ({
    def: s,
    status: plansScenarioResolveStep(s, latestByTask),
  }));
  const rank = { fail: 4, waiting: 3, running: 2, not_run: 1, passed: 0 };
  let chainUi = { key: 'not_run', label: 'не запускался', icon: '○' };
  let chainWhen = '—';
  let chainRunLabel = '';
  resolved.forEach(({ status }) => {
    const r = rank[status.ui.key] ?? 0;
    const cr = rank[chainUi.key] ?? 0;
    if (r > cr) {
      chainUi = status.ui;
      chainWhen = status.when;
      chainRunLabel = status.runLabel;
    } else if (r === cr && status.when > chainWhen) {
      chainWhen = status.when;
      chainRunLabel = status.runLabel || chainRunLabel;
    }
  });
  if (resolved.length && resolved.every((x) => x.status.ui.key === 'passed')) {
    chainUi = { key: 'passed', label: 'пройден', icon: '✅' };
    const last = resolved[resolved.length - 1].status;
    chainWhen = last.when;
    chainRunLabel = last.runLabel;
  }
  return { steps: resolved, chainUi, chainWhen, chainRunLabel };
}

function plansScenarioCountByParticipant(chains) {
  const out = {};
  (chains || []).forEach((ch) => {
    (ch.participants || []).forEach((p) => {
      out[p] = (out[p] || 0) + 1;
    });
  });
  return out;
}

function plansScenarioChecksHtml(checks) {
  const list = Array.isArray(checks) ? checks : [];
  if (!list.length) return '';
  return (
    '<span class="plans-sc-checks">' +
    list.map((c) => '<code class="plans-sc-check">' + esc(c) + '</code>').join(' ') +
    '</span>'
  );
}
