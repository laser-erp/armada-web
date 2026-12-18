/* «Бухгалтерия»: лицевой счёт водителя = входящий остаток + начисления по закрытым заказам после переноса − выплаты.
 * Открытие и выплаты хранятся в записи водителя (d.payOpening / d.payPayments), как и текущие выплаты ЗП.
 * Расчёт остатка не хранится отдельным числом — он всегда собирается из журнала. */
function payrollOpeningOf(driver){
  const o=driver&&driver.payOpening;
  if(!o||typeof o!=='object') return null;
  const amount=Number(String(o.amount==null?'':o.amount).replace(/\s/g,'').replace(',','.'));
  if(!Number.isFinite(amount)) return null;
  const date=payrollDay(o.date)||'';
  return { amount:payrollR2(amount), date, note:String(o.note||'Перенос из бота, сверено').trim() };
}
/** Доля З/П, приходящаяся на один заказ: процент от базы + доплата. Для схем с окладом/сменой/часами/км — только процент и доплата. */
function payrollOrderAccrual(driver, o){
  if(!o||!o.closedAt||o.cancelledAt) return 0;
  const sc=payrollScheme(driver);
  const base=Number(payrollOrderBase(o, sc.percentBase))||0;
  const pct=(o.driverPercent!=null&&sc.legacy)?Number(o.driverPercent):sc.percent;
  const pay=base*(Number(pct)||0)/100+(Number(o.salaryBonus)||0);
  return payrollR2(pay);
}
/** Проводки лицевого счёта. afterOpening: только операции с даты входящего остатка. */
function payrollLedgerOf(driver){
  const d=driver||{};
  const opening=payrollOpeningOf(d);
  const rows=[];
  if(!opening) return { opening:null, rows:[], balance:0, accrued:0, paid:0 };
  if(opening){
    rows.push({ date:opening.date, kind:'opening', title:'Перенос из бота', basis:opening.note,
      amount:opening.amount, orderId:'' });
  }
  const from=opening?opening.date:'';
  const sameCo=(x)=>!d.companyId||!x.ownCompanyId||x.ownCompanyId===d.companyId;
  (state.orders||[]).forEach(o=>{
    if(!o||!o.closedAt||o.cancelledAt||!payrollIsDriversItem(o,d)||!sameCo(o)) return;
    const day=payrollDay(o.closedAt);
    if(from&&(!day||day<from)) return;
    const amount=payrollOrderAccrual(d,o);
    if(!amount) return;
    rows.push({ date:day, kind:'salary', title:'З/П за заказ', basis:(o.sequentialNumber?'№'+o.sequentialNumber+' · ':'')+(o.date||day),
      amount, orderId:o.id||'' });
  });
  (Array.isArray(d.payPayments)?d.payPayments:[]).forEach(p=>{
    if(!p) return;
    const day=payrollDay(p.paidAt);
    if(from&&(!day||day<from)) return;
    const amount=-Math.abs(Number(p.amount)||0);
    rows.push({ date:day||'', kind:'payout', title:'Выплата водителю', basis:(PAYROLL_METHOD_LABEL[p.method]||p.method||'')+(p.note?' · '+p.note:''),
      amount:payrollR2(amount), orderId:'' });
  });
  rows.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||((a.kind==='opening'?0:a.kind==='salary'?1:2)-(b.kind==='opening'?0:b.kind==='salary'?1:2)));
  let bal=opening?opening.amount:0;
  rows.forEach(r=>{ if(r.kind!=='opening') bal=payrollR2(bal+r.amount); r.balance=payrollR2(bal); });
  const accrued=payrollR2(rows.filter(r=>r.kind==='salary').reduce((a,r)=>a+r.amount,0));
  const paid=payrollR2(rows.filter(r=>r.kind==='payout').reduce((a,r)=>a+Math.abs(r.amount),0));
  return { opening, rows, balance:payrollR2(bal), accrued, paid };
}
