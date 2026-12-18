/* Кабинет водителя: «Мои смены и ЗП» за полмесяца (Евгений 18.11, макет https://claude.ai/artifact/2mmLpCgeudWq7Cj9zxq5CX,
 * экран 3). Только если кабинету включён модуль «ЗП и выплаты» (payroll). Расчёт — core/payroll/ (те же цифры, что у руководителя:
 * сервер отдаёт водителю его запись с payScheme/payPayments и его смены/заявки). Водитель свою запись не меняет. */
let driverPayrollKey=null;
function driverPayrollOn(){
  return typeof payrollForDriver==='function'&&(typeof cabinetModuleEnabledForUi!=='function'||cabinetModuleEnabledForUi('payroll'));
}
function driverPayrollCardHtml(rec){
  if(!rec||!driverPayrollOn()) return '';
  const key=driverPayrollKey||payrollPeriodOf(new Date()).key;
  const r=payrollForDriver(rec,key);
  const L=typeof payrollLedgerOf==='function'?payrollLedgerOf(rec):null;
  const m=(v)=>typeof payrollMoney==='function'?payrollMoney(v):`${Math.round(v)} ₽`;
  const p=r.parts, row=(t,v)=>v?`<div class="drv-profile-row"><span>${esc(t)}</span><b>${esc(m(v))}</b></div>`:'';
  const pays=(r.payments||[]).map(x=>`<div class="drv-profile-row"><span>${esc(String(x.paidAt||'').split('-').reverse().join('.'))} · ${esc((typeof PAYROLL_METHOD_LABEL==='object'&&PAYROLL_METHOD_LABEL[x.method])||x.method||'')}</span><b>${esc(m(x.amount))}</b></div>`).join('');
  const bal=L&&L.opening?`<div class="drv-section-label">Мой баланс</div>
  <div class="drv-earn"><div style="width:100%"><span class="lbl" style="display:block">Остаток на сегодня</span><b style="font-size:1.5rem">${esc(m(L.balance))}</b></div></div>
  <div class="drv-profile-stats"><div class="m"><span>Входящий</span><b>${esc(m(L.opening.amount))}</b></div><div class="m"><span>Начислено</span><b>${esc(m(L.accrued))}</b></div><div class="m"><span>Выплачено</span><b>${esc(m(L.paid))}</b></div></div>`:'';
  return `${bal}<div class="drv-section-label">Мои смены и ЗП</div>
  <div class="drv-earn" id="drv-payroll-card">
    <div style="display:flex;align-items:center;gap:6px;width:100%">
      <button type="button" class="secondary" data-drv-pr-step="-1" aria-label="Прошлый период" style="width:44px;min-height:40px;padding:0">‹</button>
      <span style="flex:1;text-align:center"><span class="lbl" style="display:block">Период</span><b>${esc(r.period.label)}</b></span>
      <button type="button" class="secondary" data-drv-pr-step="1" aria-label="Следующий период" style="width:44px;min-height:40px;padding:0">›</button>
    </div>
  </div>
  <div class="drv-profile-stats">
    <div class="m"><span>Смен</span><b>${r.shifts}</b></div>
    <div class="m"><span>Часов</span><b>${r.hours}</b></div>
    <div class="m"><span>Начислено</span><b>${esc(m(r.accrued))}</b></div>
    <div class="m"><span>Выплачено</span><b>${esc(m(r.paid))}</b></div>
  </div>
  <div class="drv-profile-row" style="margin-top:6px"><span><b>К выплате</b></span><b class="accent" style="font-size:1.15rem">${esc(m(r.due))}</b></div>
  <div class="drv-profile-rows">
    ${row('Оклад (полмесяца)',p.salary)}${row(`За смены (${r.shifts})`,p.shift)}${row(`За часы (${r.hours})`,p.hour)}${row(`За км (${r.km})`,p.km)}${row(`% от заказов (${r.orders})`,p.percent)}${row('Доплаты в заявках',p.bonus)}
    ${r.accrued?'':'<div class="hint" style="margin:6px 0">За этот период закрытых смен и заказов нет.</div>'}
    ${pays?`<div class="hint" style="margin:8px 0 2px">Выплаты</div>${pays}`:''}
  </div>`;
}
function wireDriverPayrollCard(){
  document.querySelectorAll('[data-drv-pr-step]').forEach(b=>b.onclick=()=>{
    const cur=driverPayrollKey||payrollPeriodOf(new Date()).key;
    driverPayrollKey=payrollPeriodStep(cur, Number(b.dataset.drvPrStep)).key;
    if(typeof showCabinet==='function') showCabinet();
  });
}
