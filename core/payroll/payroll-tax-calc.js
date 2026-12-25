/* Налоговые итоги Бухгалтерии: доходы за месяц, подтверждённые расходы и налог по системе компании.
   В базу прибыльных систем (ОСНО, УСН д−р, АУСН д−р) идут только расходы с первичкой;
   доходные системы (УСН/АУСН «доходы», НПД) расходы не учитывают — как и раньше. */
const PAYROLL_TAX_LABELS = { osno: 'ОСНО', usn_income: 'УСН доходы', usn_profit: 'УСН доходы-расходы', ausn_income: 'АУСН доходы', ausn_profit: 'АУСН доходы-расходы', npd: 'НПД' };
const PAYROLL_TAX_INCOME = { usn_income: 1, ausn_income: 1, npd: 1 };
const PAYROLL_TAX_PROFIT = { osno: 1, usn_profit: 1, ausn_profit: 1 };

function payrollTaxCompany() {
  const sid = typeof payrollAcctSpaceId === 'function' ? payrollAcctSpaceId() : '';
  const spaces = typeof state !== 'undefined' && state && Array.isArray(state.spaces) ? state.spaces : [];
  const companies = typeof state !== 'undefined' && state && Array.isArray(state.companies) ? state.companies : [];
  const sp = spaces.find((x) => x && x.id === sid);
  let co = sp && sp.ownCompanyId ? companies.find((c) => c && c.id === sp.ownCompanyId) : null;
  if (!co) co = companies.find((c) => c && c.spaceId === sid && Array.isArray(c.roles) && c.roles.includes('own'));
  return co || null;
}

function payrollTaxMonthKey(d) {
  const dt = d || new Date();
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
}

/** Чистый расчёт налога за месяц. expenses — уже отфильтрованные расходы (bank + sheet). */
function payrollTaxCalcFor(company, month, orders, expenses) {
  const sys = String(company && company.taxSystem || '').trim();
  const rate = company && company.taxRate != null ? Number(company.taxRate) : NaN;
  const label = PAYROLL_TAX_LABELS[sys] || '';
  const known = !!label && Number.isFinite(rate) && rate >= 0;
  const income = !!PAYROLL_TAX_INCOME[sys];
  const profit = !!PAYROLL_TAX_PROFIT[sys];
  let revenue = 0;
  (orders || []).forEach((o) => {
    if (!o || o.cancelledAt) return;
    if (String(o.closedAt || '').slice(0, 7) !== month) return;
    if (company && company.id) {
      const exec = o.executorType === 'partner' ? o.carrierCompanyId : o.ownCompanyId;
      if (exec && String(exec) !== String(company.id)) return;
    }
    let v = Number(o.priceForClient);
    if (!Number.isFinite(v)) v = 0;
    if (company && company.vatPayer === 'vat' && o.paymentForm === 'withVat') v = v / 1.22;
    revenue += v;
  });
  let confirmed = 0;
  let missing = 0;
  let missingCount = 0;
  (expenses || []).forEach((e) => {
    if (!e || e.counted === false || e.type === 'transfer' || e.type === 'advance') return;
    if (String(e.date || '').slice(0, 7) !== month) return;
    const amount = Number(e.amount) || 0;
    if (typeof payrollExpenseDocStatus === 'function' && payrollExpenseDocStatus(e) === 'confirmed') confirmed += amount;
    else { missing += amount; missingCount += 1; }
  });
  const base = known ? (income ? revenue : (profit ? Math.max(0, revenue - confirmed) : null)) : null;
  const tax = known && base != null ? Math.round((base * rate / 100) * 100) / 100 : null;
  return { known, system: sys, label, rate: Number.isFinite(rate) ? rate : null, income, profit, revenue, confirmed, missing, missingCount, base, tax };
}

function payrollTaxSummaryHtml() {
  const co = payrollTaxCompany();
  const month = payrollTaxMonthKey(new Date());
  const list = typeof payrollExpenseActualList === 'function' ? payrollExpenseActualList(typeof payrollFinCache !== 'undefined' ? payrollFinCache : null) : [];
  const orders = typeof state !== 'undefined' && state && Array.isArray(state.orders) ? state.orders : [];
  const calc = payrollTaxCalcFor(co, month, orders, list.map((x) => x.e));
  const money = (v) => (typeof payrollMoney === 'function' ? payrollMoney(v) : String(Number(v) || 0));
  const m = month.split('-').reverse().join('.');
  if (!co || !calc.label) return '<p class="pr-acct-note" data-pr-tax>Налог: система налогообложения не задана — выберите её и ставку в карточке компании.</p>';
  if (!calc.known) return `<p class="pr-acct-note" data-pr-tax>Налог (${esc(calc.label)}): не задана ставка — укажите её в карточке компании.</p>`;
  const baseLine = calc.income
    ? `доходы ${esc(money(calc.revenue))}; расходы на этой системе не учитываются, но первичка доступна.`
    : `доходы ${esc(money(calc.revenue))} − подтверждённые расходы ${esc(money(calc.confirmed))}; без первички ${calc.missingCount} на ${esc(money(calc.missing))} — налог не уменьшают.`;
  return `<div class="pr-tax-box" data-pr-tax><b>Итоги по налогу за ${esc(m)} — ${esc(calc.label)}, ${esc(String(calc.rate))}%</b>
    <span>Налог: <b>${esc(money(calc.tax))}</b> · база ${esc(money(calc.base))}</span><span>${baseLine}</span></div>`;
}
