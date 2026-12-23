/* «Бухгалтерия → Обзор»: деньги на счетах, к получению, зарплата к выплате, авансы клиентов. */
let payrollOvCache=null, payrollOvSid='', payrollOvLoading=false, payrollOvWaiters=[];

async function payrollOvLoad(sid, cb){
  if(cb) payrollOvWaiters.push(cb);
  if(!sid||payrollOvLoading) return;
  if(payrollOvSid===sid&&payrollOvCache){ const w=payrollOvWaiters; payrollOvWaiters=[]; w.forEach(f=>{try{f();}catch(_){}}); return; }
  payrollOvLoading=true;
  const out={bank:null, debtKop:0};
  try{
    const [b,d]=await Promise.all([
      fetchArmadaApi(`/finance/tochka/status?spaceId=${encodeURIComponent(sid)}`,{headers:armadaApiJsonHeaders()},30000).then(r=>r.json().catch(()=>({}))).catch(()=>null),
      fetchArmadaApi(`/payments/debts?spaceId=${encodeURIComponent(sid)}`,{headers:armadaApiJsonHeaders()},30000).then(r=>r.json().catch(()=>({}))).catch(()=>null)
    ]);
    if(b&&b.connected){
      const bal=(b.balances||[]).find(x=>x.type==='ClosingAvailable')||((b.balances||[])[0]);
      out.bank={connected:true, amount:Number(bal&&bal.amount)||0, account:String((b.account||{}).accountId||'')};
    }
    if(d&&Array.isArray(d.customers)) out.debtKop=d.customers.reduce((s,x)=>s+(Number(x.debtKop)||0),0);
  }catch(_){}
  payrollOvCache=out; payrollOvSid=sid; payrollOvLoading=false;
  const w=payrollOvWaiters; payrollOvWaiters=[]; w.forEach(f=>{try{f();}catch(_){}});
}

function payrollOvPayrollDue(sid){
  let sum=0;
  try{
    if(typeof payrollForSpace==='function'&&typeof payrollPeriodOf==='function'){
      const t=payrollForSpace(sid,payrollPeriodOf(new Date()).key);
      for(const row of (t&&t.rows)||[]){
        const d=row.driver;
        const L=(typeof payrollLedgerOf==='function')?payrollLedgerOf(d):null;
        const v=L?Number(L.balance):Number(row.r&&row.r.due);
        if(isFinite(v)) sum+=v;
      }
    }
  }catch(_){}
  return sum;
}

function renderPayrollOverview(body){
  const sid=payrollAcctSpaceId();
  if(payrollOvSid!==sid||!payrollOvCache){ if(!payrollOvLoading) payrollOvLoad(sid,()=>renderPayrollOverview(body)); body.innerHTML='<p class="pr-acct-note">Загрузка обзора…</p>'; return; }
  if(!payrollAdvCache&&!payrollAdvLoading&&typeof payrollAdvLoad==='function') payrollAdvLoad(sid,()=>renderPayrollOverview(body));
  const ov=payrollOvCache||{};
  const advTotal=(payrollAdvCache&&Array.isArray(payrollAdvCache.advances)?payrollAdvCache.advances:[]).reduce((s,r)=>s+Math.max(0,payrollAdvRest(r)),0);
  const bank=(ov.bank&&ov.bank.connected)?payrollMoney(ov.bank.amount):'—';
  const debt=payrollMoney((Number(ov.debtKop)||0)/100);
  const zp=payrollMoney(payrollOvPayrollDue(sid));
  body.innerHTML=`<div class="pr-acct-cards">
    <div class="pr-acct-card"><small>Деньги на счетах</small><b>${esc(bank)}</b><span>Банк «Точка»${ov.bank&&ov.bank.account?' · '+esc(ov.bank.account):''}</span></div>
    <div class="pr-acct-card"><small>К получению</small><b>${esc(debt)}</b><span>долги клиентов</span></div>
    <div class="pr-acct-card"><small>Зарплата к выплате</small><b>${esc(zp)}</b><span>по водителям</span></div>
    <div class="pr-acct-card"><small>Авансы клиентов</small><b>${esc(payrollMoney(advTotal/100))}</b><span>предоплаты, ещё не зачтённые</span></div>
  </div><p class="pr-acct-note">Сводка собирается из банка, заказов, платёжного календаря, авансов клиентов и расчётов водителей.</p>`;
}
