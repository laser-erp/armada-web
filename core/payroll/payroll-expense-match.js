/* Бейджи «чек»/«р/с»/«подтверждён» и связи расхода с чеком/выпиской (Евгений 27.12.2026). */
function payrollExpenseMatchHasReceipt(e) {
  return !!(e && (e.receiptIntakeId || e.receiptStatus === 'confirmed'));
}
function payrollExpenseMatchHasBank(e) {
  return !!(e && (e.bankTxId || e.tochkaId || e.source === 'tochka'));
}
function payrollExpenseMatchStyles() {
  if (document.getElementById('pr-exp-match-style')) return;
  const st = document.createElement('style');
  st.id = 'pr-exp-match-style';
  st.textContent = '.pr-fin-badges{display:inline-block;line-height:1.5}.pr-fin-badge{display:inline-block;font-size:10px;padding:1px 6px;border-radius:999px;margin:0 4px 2px 0;border:1px solid transparent;white-space:nowrap}' +
    '.pr-fin-badge-receipt{background:#eef4ff;color:#1d4ed8;border-color:#cddcff}.pr-fin-badge-bank{background:#eef7f1;color:#147a3d;border-color:#cce7d6}' +
    '.pr-fin-badge-ok{background:#e8f7ee;color:#0e7a43;border-color:#bfe5cd;font-weight:700}.pr-fin-badge-cash{background:#fff6e6;color:#8a5a00;border-color:#f0dcb5}' +
    '.pr-exp-links{margin:6px 0 4px;padding:8px 10px;border:1px solid var(--border,#E4E2DD);border-radius:9px;background:var(--field,#F2F2F0);font-size:12px;line-height:1.5}' +
    '.pr-exp-links .pr-link-row+.pr-link-row{margin-top:4px}';
  document.head.appendChild(st);
}
function payrollExpenseMatchDay(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}
function payrollExpenseSourceTags(e) {
  if (!e) return '';
  payrollExpenseMatchStyles();
  const hasReceipt = payrollExpenseMatchHasReceipt(e);
  const hasBank = payrollExpenseMatchHasBank(e);
  const tags = [];
  if (hasReceipt) tags.push('<span class="pr-fin-badge pr-fin-badge-receipt">чек</span>');
  if (hasBank) tags.push('<span class="pr-fin-badge pr-fin-badge-bank">р/с</span>');
  if (e.paymentConfirmed || e.paymentStatus === 'receipt+bank' || (hasReceipt && hasBank)) {
    tags.push('<span class="pr-fin-badge pr-fin-badge-ok">подтверждён</span>');
  }
  if (e.paymentMethod === 'cash' && !hasBank) tags.push('<span class="pr-fin-badge pr-fin-badge-cash">наличные / подотчёт</span>');
  return tags.length ? `<span class="pr-fin-badges">${tags.join('')}</span>` : '';
}
function payrollExpenseMatchInfoHtml(e) {
  if (!e) return '';
  payrollExpenseMatchStyles();
  const rows = [];
  if (payrollExpenseMatchHasReceipt(e)) {
    const date = payrollExpenseMatchDay(e.receiptDate || e.docDate || e.date);
    const sum = e.receiptAmountKop != null ? e.receiptAmountKop / 100 : e.amount;
    const file = e.docFile
      ? `<a href="${esc(e.docFile)}" download="${esc(e.receiptFileName || e.docFileName || 'чек')}">файл чека</a>`
      : (e.receiptFileId ? '<span class="hint">файл — в приёме документов</span>' : '');
    rows.push(`<div class="pr-link-row"><b>Чек:</b> от ${esc(date)}${sum != null ? ', ' + esc(payrollFinMoney(sum)) : ''}${file ? ' · ' + file : ''}</div>`);
  }
  if (payrollExpenseMatchHasBank(e)) {
    const tx = String(e.bankTxId || e.tochkaId || '');
    const date = payrollExpenseMatchDay(e.bankTxDate || e.date);
    const name = e.bankTxName || e.supplier || '';
    const purpose = String(e.bankTxPurpose || e.purpose || '').slice(0, 160);
    rows.push(`<div class="pr-link-row"><b>Выписка Точки:</b>${date ? ' от ' + esc(date) : ''}${name ? ' · ' + esc(name) : ''}${purpose ? ' · ' + esc(purpose) : ''}${tx ? `<br><span class="hint">операция ${esc(tx)}</span>` : ''}</div>`);
  }
  return rows.length ? `<div class="pr-exp-links" data-pr-exp-links>${rows.join('')}</div>` : '';
}
/** Открывает «Бухгалтерия → Расходы» и карточку нужного расхода (из сообщения приёма документов). */
function payrollOpenExpenseCard(expenseId) {
  const id = String(expenseId || '').trim();
  if (!id) return false;
  try {
    if (typeof payrollExpDocsState !== 'undefined') payrollExpDocsState.openKey = 'id:' + id;
    if (typeof payrollFinCache !== 'undefined') payrollFinCache = null;
    if (typeof payrollAcctTab !== 'undefined') payrollAcctTab = 'expenses';
    if (typeof openCabinetSettings === 'function') { openCabinetSettings('payroll'); return true; }
  } catch (_) { /* без перехода — остаётся сообщение */ }
  return false;
}

document.addEventListener('click', (e) => {
  const el = e && e.target && e.target.closest ? e.target.closest('[data-di-expense-jump]') : null;
  if (!el) return;
  const id = el.dataset.diExpenseJump || '';
  if (!id || typeof payrollOpenExpenseCard !== 'function') return;
  if (typeof docIntakeCloseDraft === 'function') docIntakeCloseDraft();
  payrollOpenExpenseCard(id);
});
