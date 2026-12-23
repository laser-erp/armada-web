/* ============================ «Аванс клиентов» в «Документы → Бух.доки» ============================ */

/** Короткая сводка остатка аванса (предоплаты) в панели «Бух.доки». Вызывается из renderAdminDocsBody. */
async function adminDocsAdvanceSummary() {
  const host = document.getElementById('adm-docs-panel-buh');
  if (!host || typeof paycalApiJson !== 'function') return;
  try {
    const d = await paycalApiJson('/payments/advances');
    const kop = d && typeof d.balanceKop === 'number' ? d.balanceKop : 0;
    let box = document.getElementById('adm-docs-advance');
    if (!box) {
      box = document.createElement('div');
      box.id = 'adm-docs-advance';
      box.className = 'pc-docs-ext';
      host.insertBefore(box, host.firstChild);
    }
    const rub = typeof paycalRub === 'function' ? paycalRub : (k) => ((Number(k) || 0) / 100).toLocaleString('ru-RU');
    box.innerHTML = `<div class="pc-card pc-docs-ext-card">
      <div class="pc-table-head"><h2>Аванс клиентов</h2><span class="pc-total">${rub(kop)} · предоплата, ещё не зачтённая за рейсы</span></div>
    </div>`;
  } catch (_) { /* блок необязателен — «Бух.доки» работают и без него */ }
}
