/* Первичка по расходам: виды документов, статус и выборка расходов из финансового журнала.
   Суммы и даты — как в банке/учёте; документ подтверждает расход для налога. */
const PAYROLL_EXPENSE_DOC_TYPES = [['', 'Нет документа'], ['act', 'Акт'], ['upd', 'УПД'], ['check', 'Чек'], ['waybill', 'Путевой лист'], ['other', 'Иное']];

function payrollExpenseDocTypeLabel(v) {
  const hit = PAYROLL_EXPENSE_DOC_TYPES.find((x) => x[0] === String(v || ''));
  return hit ? hit[1] : 'Иное';
}

function payrollExpenseDocStatus(e) {
  const type = String(e && e.docType || '');
  const number = String(e && e.docNumber || '').trim();
  const date = String(e && e.docDate || '').trim();
  const typeOk = PAYROLL_EXPENSE_DOC_TYPES.some((x) => x[0] && x[0] === type);
  return typeOk && number && /^\d{4}-\d{2}-\d{2}/.test(date) ? 'confirmed' : 'missing';
}

function payrollExpenseDocText(e) {
  if (payrollExpenseDocStatus(e) !== 'confirmed') return 'нет документа';
  const d = String(e.docDate || '').slice(0, 10).split('-').reverse().join('.');
  return `${payrollExpenseDocTypeLabel(e.docType)} №${String(e.docNumber || '').trim()} от ${d}`;
}

/** Расходы, которые участвуют в налоге: bank expenses (кроме переводов/авансов) + sheetExpenses. */
function payrollExpenseActualList(L) {
  const out = [];
  const bank = Array.isArray(L && L.expenses) ? L.expenses : [];
  const sheet = Array.isArray(L && L.sheetExpenses) ? L.sheetExpenses : [];
  bank.forEach((e, index) => {
    if (!e || e.counted === false || e.type === 'transfer' || e.type === 'advance') return;
    out.push({ e, section: 'expenses', index, key: 'expenses:' + (e.id || index) });
  });
  sheet.forEach((e, index) => {
    if (!e || e.counted === false) return;
    out.push({ e, section: 'sheetExpenses', index, key: 'sheetExpenses:' + (e.id || index) });
  });
  return out;
}

function payrollExpenseDocSummary(list) {
  let confirmedSum = 0;
  let missingSum = 0;
  let missingCount = 0;
  (list || []).forEach((x) => {
    const e = x && x.e ? x.e : x;
    const amount = Number(e && e.amount) || 0;
    if (payrollExpenseDocStatus(e) === 'confirmed') confirmedSum += amount;
    else { missingSum += amount; missingCount += 1; }
  });
  return { count: (list || []).length, confirmedSum, missingSum, missingCount };
}
