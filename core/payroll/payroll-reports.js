/* «Бухгалтерия → Отчёты»: отчёт за месяц и акт сверки с клиентом. */
function payrollReportsMonthKop(){
  const now=new Date();
  const ym=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  let incomeKop=0;
  for(const o of (state.orders||[])){
    if(!o||!(o.closedAt||o.status==='closed')) continue;
    const ca=String(o.closedAt||'').slice(0,7);
    if(ca&&ca!==ym) continue;
    incomeKop+=Math.round((Number(o.priceForClient)||0)*100);
  }
  return {ym, incomeKop};
}

function renderPayrollReports(body){
  const sid=payrollAcctSpaceId();
  if(!payrollAdvCache&&!payrollAdvLoading&&typeof payrollAdvLoad==='function') payrollAdvLoad(sid,()=>renderPayrollReports(body));
  const m=payrollReportsMonthKop();
  let zpKop=0;
  try{
    if(typeof payrollForSpace==='function'&&typeof payrollPeriodOf==='function'){
      const t=payrollForSpace(sid,payrollPeriodOf(new Date()).key);
      zpKop=Math.round((Number(t&&t.accrued)||0)*100);
    }
  }catch(_){}
  const advKop=(payrollAdvCache&&Array.isArray(payrollAdvCache.advances)?payrollAdvCache.advances:[]).reduce((s,r)=>s+Math.max(0,payrollAdvRest(r)),0);
  const clients=(typeof payrollAdvClients==='function')?payrollAdvClients():[];
  const actRows=clients.map(c=>`<div class="pr-acct-row"><div class="who"><b>${esc(c.name)}</b><small>остаток ${esc(payrollAdvMoney(c.balanceKop))}</small></div><button type="button" class="secondary" data-rep-act="${esc(c.key)}">Акт сверки</button></div>`).join('');
  body.innerHTML=`<div class="pr-acct-cards">
    <div class="pr-acct-card"><small>Доходы за месяц</small><b>${esc(payrollMoney(m.incomeKop/100))}</b><span>по закрытым заказам</span></div>
    <div class="pr-acct-card"><small>ЗП водителям за период</small><b>${esc(payrollMoney(zpKop/100))}</b><span>начислено</span></div>
    <div class="pr-acct-card"><small>Авансы клиентов</small><b>${esc(payrollMoney(advKop/100))}</b><span>остаток</span></div>
  </div>
  <h3 style="font-size:14px;margin:12px 0 4px">Акт сверки с клиентом</h3>
  ${actRows||'<p class="pr-acct-note">Клиентов с авансом нет.</p>'}
  <p class="pr-acct-note">Отчёт собирается из закрытых заказов, авансов, оплат по счетам и расчётов водителей.</p>`;
  body.querySelectorAll('[data-rep-act]').forEach(b=>b.onclick=()=>{
    const c=clients.find(x=>x.key===b.dataset.repAct);
    if(c&&typeof payrollAdvanceOpenAct==='function') payrollAdvanceOpenAct(c);
  });
}
