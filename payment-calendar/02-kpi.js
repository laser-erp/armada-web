/* ============================ рендер: KPI / чипы ============================ */

function paycalKpiHtml(summary) {
  const s = summary || {};
  const rub = (k) => paycalRub(k);
  const card = (cls, label, value, hint) => `<div class="pc-kpi ${cls}"><div class="pc-kpi-label">${esc(label)}</div><div class="pc-kpi-value">${value}</div><p class="pc-kpi-hint">${hint}</p></div>`;
  return [
    card('kpi-accent', 'Ожидается', rub(s.expectedKop), `${s.openCount || 0} откр. · остаток к получению`),
    card('kpi-danger', 'Просрочено', rub(s.overdueKop), s.overdueCount ? `${s.overdueCount} строк(и) — срок прошёл` : 'просроченных нет'),
    card('kpi-ok', 'Оплачено за месяц', rub(s.paidMonthKop), `${s.paidMonthCount || 0} строк · ${esc(paycalMonthLabel(s.month))}`),
    card('kpi-blue', 'Всего открытых', rub(s.openKop), `${s.openCount || 0} строк · всего в календаре ${s.totalCount || 0}`),
    card('kpi-warn', 'Без срока', rub(s.noTermKop), `${s.noTermCount || 0} строк · срок не задан`), // 24.12: без срока — отдельно от «ожидается»
  ].join('');
}

function paycalMiniHtml(summary, todayIso) {
  const s = summary || {};
  const rub = (k) => paycalRub(k);
  const item = (cls, label, count, kop) => `<span class="pc-mini ${cls}">${esc(label)}: <b>${count || 0}</b> · <b>${rub(kop)}</b></span>`;
  const items = [
    item('m-blue', 'Сегодня', s.todayCount, s.todayKop),
    item('', 'Завтра', s.tomorrowCount, s.tomorrowKop),
    item('m-warn', 'Ждут получения', s.waitingReceiptCount, s.waitingReceiptKop),
    item('m-danger', 'Документы не отправлены', s.docsNotSentCount, s.docsNotSentKop),
    item('', 'Наличные', s.cashCount, s.cashKop),
  ];
  // подсветка «напоминаний»: просрочено/сегодня/завтра уже в KPI; здесь — компактная строка
  return items.join('');
}

function paycalChipsHtml(rows, active, todayIso) {
  const counts = paycalFilterCounts(rows, todayIso);
  return PC_FILTERS.map(([id, label]) => {
    const n = counts[id] || 0;
    if (id === 'partial' && !n) return '';
    return `<button type="button" class="pc-chip-btn${active === id ? ' on' : ''}" data-pc-chip="${id}">${esc(label)} <span class="cnt">${n}</span></button>`;
  }).join('');
}
