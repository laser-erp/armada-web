/* ============================ клиентский аванс (предоплата) в платёжном календаре ============================ */

let _pcAdvanceBalanceKop = null;

/** Карточка KPI «Аванс клиентов» (обновляется без полной перерисовки). */
function paycalAdvanceKpiHtml() {
  const v = _pcAdvanceBalanceKop;
  const value = v == null ? '…' : paycalRub(v);
  const hint = v == null ? 'загружается' : v > 0 ? 'предоплата, ещё не зачтённая за рейсы' : 'предоплаты нет';
  return `<div class="pc-kpi-label">Аванс клиентов</div><div class="pc-kpi-value">${value}</div><p class="pc-kpi-hint">${hint}</p>`;
}

/** Отдельно догружаем остаток аванса из /payments/advances (не блокирует основной список). */
async function paycalLoadAdvance() {
  if (typeof paycalApiJson !== 'function') return;
  try {
    const d = await paycalApiJson('/payments/advances');
    _pcAdvanceBalanceKop = (d && typeof d.balanceKop === 'number') ? d.balanceKop : 0;
  } catch (_) {
    _pcAdvanceBalanceKop = 0;
  }
  const el = document.getElementById('paycal-advance-kpi');
  if (el) el.innerHTML = paycalAdvanceKpiHtml();
}
