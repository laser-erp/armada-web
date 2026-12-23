/* «Бухгалтерия → Авансы»: список клиентов с авансом, карточка клиента, поступления и разнесение аванса по заказам. */
let payrollAdvCache=null, payrollAdvSid='', payrollAdvLoading=false, payrollAdvError='', payrollAdvWaiters=[];
let payrollAdvClientKey='', payrollAdvAllocOpen=false, payrollAdvBusy=false;
let payrollAdvDebts=null, payrollAdvDebtsSid='', payrollAdvDebtsLoading=false, payrollAdvDebtsWaiters=[];

function payrollAdvNorm(s){ return String(s||'').toLowerCase().replace(/[«»"'`]/g,'').replace(/\s*\([^)]*\)\s*$/,'').replace(/\s+/g,' ').trim(); }
function payrollAdvMoney(kop){ return (typeof payrollMoney==='function'?payrollMoney((Number(kop)||0)/100):String(Math.round((Number(kop)||0)/100))); }
function payrollAdvRest(r){ const a=(r&&Array.isArray(r.allocations))?r.allocations:[]; return (Number(r&&r.amountKop)||0)-a.filter(x=>!(x&&x.cancelledAt)).reduce((s,x)=>s+(Number(x&&x.amountKop)||0),0); }
function payrollAdvMatch(o,c){
  if(!o||!c) return false;
  const cid=String(o.customerId||(o.customer&&o.customer.id)||'');
  if(c.clientId&&cid&&cid===c.clientId) return true;
  const on=payrollAdvNorm(o.customer||o.customerName||''), cn=payrollAdvNorm(c.name);
  return !!(on&&cn&&(on===cn||on.indexOf(cn)>=0||cn.indexOf(on)>=0));
}
function payrollAdvOrders(c, all){
  return (state.orders||[]).filter(o=>{
    if(!o||!payrollAdvMatch(o,c)) return false;
    return all?true:(!o.closedAt&&o.status!=='closed'&&!o.cancelledAt);
  });
}
function payrollAdvClients(){
  const map=new Map();
  for(const r of (payrollAdvCache&&Array.isArray(payrollAdvCache.advances)?payrollAdvCache.advances:[])){
    if(!r) continue;
    const key=String(r.clientId||r.clientName||'');
    if(!key) continue;
    if(!map.has(key)) map.set(key,{key, clientId:String(r.clientId||''), name:String(r.clientName||'Клиент'), amountKop:0, allocatedKop:0, records:[]});
    const c=map.get(key); c.amountKop+=Number(r.amountKop)||0; c.allocatedKop+=Math.max(0,(Number(r.amountKop)||0)-payrollAdvRest(r)); c.records.push(r);
    if(r.clientName) c.name=r.clientName;
  }
  return [...map.values()].map(c=>({...c, balanceKop:c.amountKop-c.allocatedKop})).sort((a,b)=>b.balanceKop-a.balanceKop);
}
function payrollAdvFindClient(key){ return payrollAdvClients().find(c=>c.key===key)||null; }

async function payrollAdvLoad(sid, cb){
  if(cb) payrollAdvWaiters.push(cb);
  if(!sid||payrollAdvLoading) return;
  if(payrollAdvSid===sid&&payrollAdvCache){ const w=payrollAdvWaiters; payrollAdvWaiters=[]; w.forEach(f=>{try{f();}catch(_){}}); return; }
  payrollAdvLoading=true; payrollAdvError='';
  if(payrollAdvSid!==sid){ payrollAdvCache=null; payrollAdvSid=sid; payrollAdvClientKey=''; }
  try{
    const r=await fetchArmadaApi(`/payments/advances?spaceId=${encodeURIComponent(sid)}`,{headers:armadaApiJsonHeaders()},30000);
    const d=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(d.message||d.error||('HTTP '+r.status));
    payrollAdvCache={advances:Array.isArray(d.advances)?d.advances:[], balanceKop:Number(d.balanceKop)||0};
  }catch(e){ payrollAdvCache=null; payrollAdvError=e&&e.message?e.message:'ошибка'; }
  payrollAdvLoading=false;
  const w=payrollAdvWaiters; payrollAdvWaiters=[]; w.forEach(f=>{try{f();}catch(_){}});
}
async function payrollAdvDebtsLoad(sid, cb){
  if(cb) payrollAdvDebtsWaiters.push(cb);
  if(!sid||payrollAdvDebtsLoading) return;
  if(payrollAdvDebtsSid===sid&&payrollAdvDebts){ const w=payrollAdvDebtsWaiters; payrollAdvDebtsWaiters=[]; w.forEach(f=>{try{f();}catch(_){}}); return; }
  payrollAdvDebtsLoading=true;
  if(payrollAdvDebtsSid!==sid) payrollAdvDebts=null;
  try{
    const r=await fetchArmadaApi(`/payments/debts?spaceId=${encodeURIComponent(sid)}`,{headers:armadaApiJsonHeaders()},30000);
    const d=await r.json().catch(()=>({}));
    payrollAdvDebts=r.ok&&Array.isArray(d.customers)?d.customers:[];
    payrollAdvDebtsSid=sid;
  }catch(_){ payrollAdvDebts=[]; payrollAdvDebtsSid=sid; }
  payrollAdvDebtsLoading=false;
  const w=payrollAdvDebtsWaiters; payrollAdvDebtsWaiters=[]; w.forEach(f=>{try{f();}catch(_){}});
}
function payrollAdvDebtCustomer(c){
  const list=Array.isArray(payrollAdvDebts)?payrollAdvDebts:[];
  const cid=String(c.clientId||'');
  const byId=cid?list.find(x=>String(x.customerId||'')===cid):null;
  if(byId) return byId;
  const cn=payrollAdvNorm(c.name);
  return cn?list.find(x=>payrollAdvNorm(x.customerName)===cn)||null:null;
}
function payrollAdvInvoicePosts(c){
  const cust=payrollAdvDebtCustomer(c); if(!cust) return [];
  const out=[];
  for(const inv of (cust.invoices||[])) for(const p of (inv.payments||[])){
    out.push({date:String(p.paidAt||'').slice(0,10), amount:(Number(p.amountKop)||0)/100, title:'Оплата счёта'+(inv.number?' №'+inv.number:'')});
  }
  return out;
}

function renderPayrollAdvances(body){
  const sid=payrollAcctSpaceId();
  if(payrollAdvSid!==sid){ payrollAdvCache=null; payrollAdvSid=''; payrollAdvClientKey=''; payrollAdvDebts=null; payrollAdvDebtsSid=''; }
  if(!payrollAdvCache&&!payrollAdvError){ if(!payrollAdvLoading) payrollAdvLoad(sid,()=>renderPayrollAdvances(body)); body.innerHTML='<p class="pr-acct-note">Загрузка авансов…</p>'; return; }
  if(payrollAdvError&&!payrollAdvCache){ body.innerHTML=`<p class="pr-acct-note">Не загрузились авансы: ${esc(payrollAdvError)}</p>`; return; }
  if(payrollAdvClientKey){ renderPayrollAdvanceCard(body); return; }
  const clients=payrollAdvClients();
  const total=clients.reduce((s,c)=>s+c.balanceKop,0);
  const rows=clients.length?clients.map(c=>{
    const open=payrollAdvOrders(c); const sub=[];
    if(c.allocatedKop) sub.push('зачтено '+payrollAdvMoney(c.allocatedKop));
    if(open.length) sub.push('не закрыто: '+open.length);
    return `<div class="pr-acct-row"><div class="who"><b>${esc(c.name)}</b><small>${esc(sub.join(' · ')||'поступлений пока нет')}</small></div><div class="sum"><b>${esc(payrollAdvMoney(c.balanceKop))}</b><small>остаток</small></div><button type="button" class="secondary" data-adv-open="${esc(c.key)}">Открыть</button></div>`;
  }).join(''):'<p class="pr-acct-note">Авансов клиентов нет.</p>';
  body.innerHTML=`<div class="pr-acct-cards"><div class="pr-acct-card"><small>Аванс всего</small><b>${esc(payrollAdvMoney(total))}</b><span>остаток по всем клиентам</span></div><div class="pr-acct-card"><small>Клиентов с авансом</small><b>${clients.length}</b><span>${esc(clients.map(c=>c.name).join(', ').slice(0,80))}</span></div></div>
    <p class="pr-acct-note">Нажмите «Открыть» — остаток аванса, поступления, что ещё не закрыто и разнесение по заказам.</p>${rows}`;
  body.querySelectorAll('[data-adv-open]').forEach(b=>b.onclick=()=>{ payrollAdvClientKey=b.dataset.advOpen; payrollAdvAllocOpen=false; renderPayrollAdvances(body); });
}

function renderPayrollAdvanceCard(body){
  const c=payrollAdvFindClient(payrollAdvClientKey);
  if(!c){ payrollAdvClientKey=''; renderPayrollAdvances(body); return; }
  const sid=payrollAcctSpaceId();
  if(payrollAdvDebtsSid!==sid&&!payrollAdvDebtsLoading) payrollAdvDebtsLoad(sid,()=>renderPayrollAdvances(body));
  const recs=c.records.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const rec=recs.find(r=>payrollAdvRest(r)>0)||recs[0]||null;
  const rest=rec?payrollAdvRest(rec):0;
  const orders=payrollAdvOrders(c);
  const autoRows=recs.flatMap(r=>(r.allocations||[]).filter(a=>a&&a.auto&&!a.cancelledAt).map(a=>({r,a}))).map(({r,a})=>`<div class="pr-acct-row"><div class="who"><b>Заказ №${esc(String(a.orderSeq!=null?a.orderSeq:'—'))}</b><small>списано с аванса автоматически</small></div><div class="sum"><b>-${esc(payrollAdvMoney(a.amountKop))}</b><button type="button" class="secondary" data-adv-autocancel="${esc(r.advanceId)}|${esc(a.orderId)}">Отменить</button></div></div>`).join('');
  const posts=recs.map(r=>`<div class="pr-acct-row"><div class="who"><b>${esc(String(r.date||'').split('-').reverse().join('.'))}${r.purpose?' · '+esc(r.purpose):''}</b><small>${esc(r.source==='bank'?'поступление в аванс':'аванс')}</small></div><div class="sum"><b>+${esc(payrollAdvMoney(r.amountKop))}</b><small>остаток ${esc(payrollAdvMoney(Math.max(0,payrollAdvRest(r))))}</small></div></div>`).join('');
  const invPosts=payrollAdvInvoicePosts(c).map(p=>`<div class="pr-acct-row"><div class="who"><b>${esc(String(p.date||'').split('-').reverse().join('.'))} · ${esc(p.title)}</b><small>оплата по счёту</small></div><div class="sum"><b>+${esc(payrollMoney(p.amount))}</b></div></div>`).join('');
  const cust=payrollAdvDebtCustomer(c);
  const debt=(cust&&Number(cust.debtKop))||0;
  const openRows=orders.length?orders.map(o=>`<div class="pr-acct-row"><div class="who"><b>Заказ №${esc(String(o.sequentialNumber||'—'))}</b><small>${esc(o.customer||'')}</small></div><div class="sum"><b>${esc(payrollMoney(Number(o.priceForClient)||0))}</b><small>цена</small></div></div>`).join(''):'<p class="pr-acct-note">Незакрытых заказов нет.</p>';
  const allocHtml=payrollAdvAllocOpen?`<div class="pr-acct-card" style="margin-top:8px"><small>Разнести аванс (остаток ${esc(payrollAdvMoney(rest))})</small>${orders.length?orders.map(o=>{ const price=Math.round((Number(o.priceForClient)||0)*100); const def=Math.max(0,Math.min(price||rest,rest)); return `<div class="pr-acct-row"><div class="who"><b>Заказ №${esc(String(o.sequentialNumber||'—'))}</b><small>${esc(o.customer||'')}</small></div><div class="sum"><input type="number" min="0" step="1" style="width:110px" data-adv-sum="${esc(o.id)}" value="${Math.round(def/100)}" /></div><button type="button" class="secondary" data-adv-do="${esc(o.id)}">Зачесть</button></div>`; }).join(''):'<p class="pr-acct-note">Нет заказов для зачёта.</p>'}<div class="error" id="adv-err"></div></div>`:'';
  body.innerHTML=`<div class="pr-acct-acts"><button type="button" class="secondary" data-adv-back="1">← Авансы</button></div>
    <h2 style="font-size:18px;margin:10px 0 2px">${esc(c.name)}</h2>
    <div class="pr-acct-card" style="margin:8px 0"><small>Аванс клиента</small><b>${esc(payrollAdvMoney(c.balanceKop))}</b><span>Поступило ${esc(payrollAdvMoney(c.amountKop))} · зачтено ${esc(payrollAdvMoney(c.allocatedKop))}</span></div>
    <div class="pr-acct-acts"><button type="button" class="primary" data-adv-alloc="1">Разнести аванс</button><button type="button" class="secondary" data-adv-act="1">Акт сверки</button></div>
    ${allocHtml}
    ${autoRows?`<h3 style="font-size:14px;margin:14px 0 4px">Авто-зачёты</h3>${autoRows}`:''}
    <h3 style="font-size:14px;margin:14px 0 4px">Поступления клиента</h3>${posts}${invPosts||(payrollAdvDebtsSid!==sid?'<p class="pr-acct-note">Оплаты по счетам загружаются…</p>':'')}
    <h3 style="font-size:14px;margin:14px 0 4px">Что ещё не закрыто</h3>${openRows}<div class="pr-acct-row"><div class="who"><b>Счета к оплате</b><small>по данным Армады</small></div><div class="sum"><b>${esc(payrollMoney(debt/100))}</b></div></div>
    <p class="pr-acct-note">Поступления — все деньги клиента: авансы и оплаты по счетам. Банковская выписка — в разделе «Банк».</p>`;
  body.querySelector('[data-adv-back]').onclick=()=>{ payrollAdvClientKey=''; payrollAdvAllocOpen=false; renderPayrollAdvances(body); };
  body.querySelector('[data-adv-alloc]').onclick=()=>{ payrollAdvAllocOpen=!payrollAdvAllocOpen; renderPayrollAdvances(body); };
  const actBtn=body.querySelector('[data-adv-act]'); if(actBtn) actBtn.onclick=()=>{ if(typeof payrollAdvanceOpenAct==='function') payrollAdvanceOpenAct(c); };
  body.querySelectorAll('[data-adv-do]').forEach(b=>b.onclick=async()=>{
    if(payrollAdvBusy||!rec) return;
    const oid=b.dataset.advDo; const o=orders.find(x=>String(x.id)===oid); if(!o) return;
    const inp=body.querySelector('[data-adv-sum="'+oid+'"]'); const kop=Math.round((Number(inp&&inp.value)||0)*100);
    const errEl=body.querySelector('#adv-err'); if(errEl) errEl.textContent='';
    if(kop<=0||kop>rest){ if(errEl) errEl.textContent='Сумма должна быть больше 0 и не больше остатка аванса.'; return; }
    payrollAdvBusy=true;
    try{
      const allocations=(rec.allocations||[]).concat([{orderId:o.id, orderSeq:o.sequentialNumber||null, amountKop:kop, at:(new Date()).toISOString().slice(0,10)}]);
      const headers=(typeof armadaApiJsonHeadersForWrite==='function')?armadaApiJsonHeadersForWrite():armadaApiJsonHeaders();
      const r=await fetchArmadaApi(`/payments/advances/${encodeURIComponent(rec.advanceId)}/allocations`,{method:'PATCH',headers,body:JSON.stringify({allocations})},30000);
      const d=await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(d.message||d.error||('HTTP '+r.status));
      payrollAdvCache=null; payrollAdvAllocOpen=false;
    }catch(e){ if(errEl) errEl.textContent=e&&e.message?e.message:'ошибка'; }
    payrollAdvBusy=false; renderPayrollAdvances(body);
  });
  body.querySelectorAll('[data-adv-autocancel]').forEach(b=>b.onclick=async()=>{
    const parts=String(b.dataset.advAutocancel||'').split('|'); const advanceId=parts[0], orderId=parts[1];
    if(!advanceId||!orderId||payrollAdvBusy) return;
    payrollAdvBusy=true;
    try{
      const headers=(typeof armadaApiJsonHeadersForWrite==='function')?armadaApiJsonHeadersForWrite():armadaApiJsonHeaders();
      const r=await fetchArmadaApi(`/payments/advances/${encodeURIComponent(advanceId)}/cancel-auto`,{method:'POST',headers,body:JSON.stringify({orderId})},30000);
      const d=await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.message||d.error||('HTTP '+r.status));
      payrollAdvCache=null;
    }catch(e){ const el=body.querySelector('#adv-err'); if(el) el.textContent=e&&e.message?e.message:'ошибка'; }
    payrollAdvBusy=false; renderPayrollAdvances(body);
  });
}
