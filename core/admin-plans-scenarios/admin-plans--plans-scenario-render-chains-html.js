/* Функции из admin-plans-scenarios.js (plansScenarioRenderChainsHtml, fetchAdminPlansScenariosCatalog, fetchAdminPlansScenariosStatus, bindPlansScenarioRunLinks …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-plans-scenarios.js. */

function plansScenarioRenderChainsHtml(catalog, statusPayload, filterParticipant) {
  const chains = Array.isArray(catalog && catalog.chains) ? catalog.chains : [];
  const runs = statusPayload && Array.isArray(statusPayload.runs) ? statusPayload.runs : [];
  const latestByTask = plansScenarioLatestRuns(runs);
  const updatedAt =
    statusPayload && statusPayload.updatedAt
      ? plansScenarioFormatWhen(statusPayload.updatedAt)
      : '—';

  const filtered = filterParticipant
    ? chains.filter((ch) => (ch.participants || []).includes(filterParticipant))
    : chains;

  let html =
    '<div class="plans-sc-meta">' +
    '<p class="hint">Цепочки сквозных сценариев. Статусы из «Хода прогонов» (обновлено ' +
    esc(updatedAt) +
    '). ✅ пройден · ❌ красный · ○ не запускался · ⏸ ждёт решения</p>' +
    '<p class="plans-sc-count hint">Всего цепочек: <strong>' +
    esc(String(chains.length)) +
    '</strong></p></div>';

  filtered.forEach((ch) => {
    const resolved = plansScenarioResolveChain(ch, latestByTask);
    const parts = (ch.participantLabels || ch.participants || []).map((p) => esc(p)).join(', ');
    html +=
      '<section class="plans-sc-chain" data-chain="' +
      esc(ch.code) +
      '">' +
      '<header class="plans-sc-chain-head">' +
      '<span class="plans-sc-chain-icon">' +
      resolved.chainUi.icon +
      '</span>' +
      '<div class="plans-sc-chain-titles">' +
      '<h2 class="plans-sc-chain-code">' +
      esc(ch.code) +
      '</h2>' +
      '<h3 class="plans-sc-chain-title">' +
      esc(ch.title) +
      '</h3>' +
      '<p class="plans-sc-chain-participants">' +
      esc(parts) +
      '</p>' +
      '<p class="plans-sc-chain-status">' +
      esc(resolved.chainUi.label) +
      (resolved.chainRunLabel ? ' · ' + esc(resolved.chainRunLabel) : '') +
      (resolved.chainWhen !== '—' ? ' · ' + esc(resolved.chainWhen) : '') +
      '</p>' +
      '</div></header>';
    if (ch.description) {
      html += '<p class="plans-sc-chain-desc">' + esc(ch.description) + '</p>';
    }
    html += '<ol class="plans-sc-steps">';
    resolved.steps.forEach(({ def, status }) => {
      const roles = (def.roles || [])
        .map((r) => {
          const labels = { customer: 'заказчик', shipper: 'ГО', logist: 'логист', carrier: 'перевозчик', driver: 'водитель', consignee: 'ГП' };
          return labels[r] || r;
        })
        .join(', ');
      html +=
        '<li class="plans-sc-step plans-sc-step--' +
        esc(status.ui.key) +
        '">' +
        '<span class="plans-sc-step-icon">' +
        status.ui.icon +
        '</span>' +
        '<div class="plans-sc-step-body">' +
        '<div class="plans-sc-step-line">' +
        '<strong class="plans-sc-step-code">' +
        esc(def.code) +
        '</strong> ' +
        esc(def.title) +
        '</div>' +
        (roles ? '<div class="plans-sc-step-roles hint">' + esc(roles) + '</div>' : '') +
        plansScenarioChecksHtml(def.checks) +
        '<div class="plans-sc-step-status hint">' +
        esc(status.ui.label) +
        (status.runLabel ? ' · ' + esc(status.runLabel) : '') +
        (status.when !== '—' ? ' · ' + esc(status.when) : '') +
        (status.run && status.run.id
          ? ' · <button type="button" class="plans-sc-goto-run" data-run-id="' +
            esc(status.run.id) +
            '">ход прогонов</button>'
          : '') +
        '</div></div></li>';
    });
    html += '</ol></section>';
  });

  return { html, chainCount: chains.length, summaryByParticipant: plansScenarioCountByParticipant(chains) };
}

async function fetchAdminPlansScenariosCatalog() {
  if (adminPlansScenariosCache) return adminPlansScenariosCache;
  const res = await fetch(plansScenarioChainsUrl(), { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  adminPlansScenariosCache = await res.json();
  return adminPlansScenariosCache;
}

async function fetchAdminPlansScenariosStatus() {
  const res = await fetch(plansScenarioStatusUrl(), { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

function bindPlansScenarioRunLinks(root) {
  if (!root) return;
  root.querySelectorAll('.plans-sc-goto-run').forEach((btn) => {
    btn.onclick = () => {
      const rid = btn.getAttribute('data-run-id');
      if (!rid || typeof openAdminRuns !== 'function') return;
      openAdminRuns();
      if (typeof adminRunsRevealPreviousRun === 'function') {
        setTimeout(() => adminRunsRevealPreviousRun(rid), 400);
      }
    };
  });
}

async function loadAdminPlansScenariosContent() {
  const body = $('plans-body');
  if (!body) return;
  body.innerHTML = '<p class="hint">Загрузка сценариев…</p>';
  try {
    const [catalog, statusPayload] = await Promise.all([
      fetchAdminPlansScenariosCatalog(),
      fetchAdminPlansScenariosStatus(),
    ]);
    const { html } = plansScenarioRenderChainsHtml(catalog, statusPayload, null);
    body.innerHTML = '<article class="plan-article plans-sc-root">' + html + '</article>';
    bindPlansScenarioRunLinks(body);
    body.scrollTop = 0;
    const scroll = $('plans-scroll');
    if (scroll) scroll.scrollTop = 0;
  } catch (err) {
    body.innerHTML =
      '<p class="hint">Не удалось загрузить сценарии. ' + esc(String(err && err.message || err)) + '</p>';
  }
}
