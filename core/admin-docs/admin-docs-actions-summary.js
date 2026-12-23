/* ============================ «Требует действия» в «Документы → Бух.доки» (вариант A, правая панель) ============================ */

/** Сводка «что требует действия»: к оплате сегодня, просрочено, ждут получения (из платёжного календаря). */
async function adminDocsActionsSummary() {
  const host = document.getElementById('adm-docs-panel-buh');
  if (!host || typeof paycalApiJson !== 'function') return;
  try {
    const cal = await paycalApiJson('/payments/calendar').catch(() => null);
    const s = (cal && cal.summary) || {};
    const rub = typeof paycalRub === 'function' ? paycalRub : (k) => ((Number(k) || 0) / 100).toLocaleString('ru-RU');
    const rows = [
      ['К оплате сегодня', s.todayCount, s.todayKop],
      ['Просрочено', s.overdueCount, s.overdueKop],
      ['Ждут получения', s.waitingReceiptCount, s.waitingReceiptKop],
      ['Документы не отправлены', s.docsNotSentCount, s.docsNotSentKop],
    ].filter((r) => Number(r[2]) > 0)
      .map((r) => `<div class="task"><span><b>${esc(r[0])}</b><br><span class="small">${r[1] || 0} шт.</span></span><b>${rub(r[2])}</b></div>`)
      .join('');
    let box = document.getElementById('adm-docs-actions');
    if (!box) {
      box = document.createElement('div');
      box.id = 'adm-docs-actions';
      box.className = 'pc-docs-ext';
      host.appendChild(box);
    }
    box.innerHTML = `<div class="pc-card pc-docs-ext-card">
      <div class="pc-table-head"><h2>Требует действия</h2><span class="pc-total">по платёжному календарю</span></div>
      ${rows ? `<div class="tasks">${rows}</div>` : `<p class="hint">Всё разобрано</p>`}
    </div>`;
  } catch (_) { /* блок необязателен — «Бух.доки» работают и без него */ }
}
