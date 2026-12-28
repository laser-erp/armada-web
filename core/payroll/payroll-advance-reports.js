/* «Бухгалтерия → Авансовые отчёты»: загрузка сводки, выдача аванса, привязка чеков,
   отмена и закрытие отчёта. Данные — GET/POST/PATCH /finance/advance-reports (finance_ledger). */
let payrollArCache=null, payrollArSid='', payrollArLoading=false, payrollArError='', payrollArWaiters=[];
let payrollArOpenKey='', payrollArBusy=false;
let payrollArForm={open:false, person:'', amount:'', date:'', comment:'', err:''};

function payrollArToday(){
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function payrollArPeople(){
  const sid=payrollAcctSpaceId(); const out=[];
  try{
    for(const a of (state.admins||[])){
      if(!a||!a.id||!a.name) continue;
      if(a.spaceId&&sid&&a.spaceId!==sid) continue;
      out.push({kind:'admin', id:String(a.id), name:String(a.name), role:payrollArRole('admin',a.id)});
    }
    for(const d of (state.drivers||[])){
      if(!d||!d.id||!d.name) continue;
      if(sid&&d.spaceId&&d.spaceId!==sid) continue;
      if(String(d.accountKind||'')==='owner_driver') continue;
      out.push({kind:'driver', id:String(d.id), name:String(d.name), role:'водитель'});
    }
  }catch(_){}
  return out.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
}
function payrollArApplyReport(d){
  if(d&&d.report&&typeof d.report==='object') payrollArCache=d.report;
  return payrollArCache;
}
function payrollArFlush(){ const w=payrollArWaiters; payrollArWaiters=[]; w.forEach(f=>{try{f();}catch(_){}}); }
async function payrollArLoad(sid,cb){
  if(cb) payrollArWaiters.push(cb);
  if(!sid||payrollArLoading) return;
  if(payrollArSid===sid&&payrollArCache){ payrollArFlush(); return; }
  payrollArLoading=true; payrollArError='';
  if(payrollArSid!==sid){ payrollArCache=null; payrollArSid=sid; payrollArOpenKey=''; payrollArForm={open:false, person:'', amount:'', date:'', comment:'', err:''}; }
  try{
    const r=await fetchArmadaApi(`/finance/advance-reports?spaceId=${encodeURIComponent(sid)}&date=${payrollArToday()}`,{headers:armadaApiJsonHeaders()},30000);
    const d=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(d.message||d.error||('HTTP '+r.status));
    payrollArCache=d;
  }catch(e){ payrollArCache=null; payrollArError=e&&e.message?e.message:'ошибка'; }
  payrollArLoading=false; payrollArFlush();
}
function payrollArFlash(msg){
  try{ if(typeof armadaNotice==='function'){ armadaNotice(msg); return; } }catch(_){}
  payrollArError=msg;
}
async function payrollArAction(method,payload){
  payrollArBusy=true;
  try{
    const r=await fetchArmadaApi('/finance/advance-reports',{method,headers:armadaApiJsonHeaders(),body:JSON.stringify({spaceId:payrollAcctSpaceId(),date:payrollArToday(),reportDate:payrollArToday(),...payload})},30000);
    const d=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(d.error==='receipt_required'?'Чек не подтверждён — привязывать можно только подтверждённые чеки':(d.message||d.error||('HTTP '+r.status)));
    payrollArApplyReport(d);
    return {ok:true, data:d};
  }catch(e){
    return {ok:false, error:e&&e.message?e.message:'ошибка'};
  }finally{ payrollArBusy=false; }
}
function payrollArBind(body,render){
  const q=(sel)=>body.querySelector(sel);
  const open=body.querySelector('[data-pr-ar-new]');
  if(open) open.onclick=()=>{ payrollArForm={open:true, person:'', amount:'', date:payrollArToday(), comment:'', err:''}; render(); };
  body.querySelectorAll('[data-pr-ar-open]').forEach(el=>{
    el.onclick=(ev)=>{ ev.stopPropagation(); const key=String(el.dataset.prArOpen||''); payrollArOpenKey=payrollArOpenKey===key?'':key; payrollArForm.open=false; render(); };
  });
  const modalClose=q('[data-pr-ar-modal-close]');
  if(modalClose) modalClose.onclick=()=>{ payrollArForm.open=false; render(); };
  const modal=q('[data-pr-ar-modal]');
  if(modal) modal.onclick=(ev)=>{ if(ev.target===modal){ payrollArForm.open=false; render(); } };
  const save=q('[data-pr-ar-save]');
  if(save) save.onclick=async()=>{
    if(payrollArBusy) return;
    const val=(id)=>(body.querySelector('#'+id)||{}).value||'';
    const personKey=val('pr-ar-person'); const amount=String(val('pr-ar-amount')).replace(',','.').replace(/\s+/g,'');
    const date=val('pr-ar-date'); const comment=val('pr-ar-comment');
    payrollArForm={open:true, person:personKey, amount, date, comment, err:''};
    if(!personKey){ payrollArForm.err='Выберите человека'; render(); return; }
    if(!(Number(amount)>0)){ payrollArForm.err='Укажите сумму аванса'; render(); return; }
    const [personKind, ...rest]=personKey.split(':'); const personId=rest.join(':');
    const person=payrollArPeople().find(p=>p.kind===personKind&&p.id===personId);
    if(!person){ payrollArForm.err='Человек не найден'; render(); return; }
    const res=await payrollArAction('POST',{personKind, personId, personName:person.name, amount, date, comment});
    if(!res.ok){ payrollArForm.err=res.error; render(); return; }
    payrollArForm={open:false, person:'', amount:'', date:'', comment:'', err:''}; render();
  };
  body.querySelectorAll('[data-pr-ar-cancel]').forEach(b=>{ b.onclick=async()=>{
    if(payrollArBusy) return;
    const ok=typeof armadaAsk==='function'?await armadaAsk('Отменить этот аванс?'):true;
    if(!ok) return;
    const res=await payrollArAction('PATCH',{action:'cancel', advanceId:b.dataset.prArCancel});
    if(!res.ok) payrollArFlash('Не получилось: '+res.error);
    render();
  };});
  body.querySelectorAll('[data-pr-ar-delete]').forEach(b=>{ b.onclick=async()=>{
    if(payrollArBusy) return;
    const ok=typeof armadaAsk==='function'?await armadaAsk('Удалить этот аванс?'):true;
    if(!ok) return;
    const res=await payrollArAction('PATCH',{action:'delete', advanceId:b.dataset.prArDelete});
    if(!res.ok) payrollArFlash('Не получилось: '+res.error);
    render();
  };});
  body.querySelectorAll('[data-pr-ar-link]').forEach(b=>{ b.onclick=async()=>{
    if(payrollArBusy) return;
    const person=(payrollArCache.people||[]).find(p=>p.key===payrollArOpenKey);
    if(!person) return;
    const res=await payrollArAction('PATCH',{action:'link', expenseId:b.dataset.prArLink, section:b.dataset.prArSection, personKind:person.personKind, personId:person.personId, personName:person.personName});
    if(!res.ok) payrollArFlash('Не получилось: '+res.error);
    render();
  };});
  body.querySelectorAll('[data-pr-ar-unlink]').forEach(b=>{ b.onclick=async()=>{
    if(payrollArBusy) return;
    const res=await payrollArAction('PATCH',{action:'unlink', expenseId:b.dataset.prArUnlink, section:b.dataset.prArSection});
    if(!res.ok) payrollArFlash('Не получилось: '+res.error);
    render();
  };});
  const closeBtn=q('[data-pr-ar-close]');
  if(closeBtn) closeBtn.onclick=async()=>{
    if(payrollArBusy) return;
    const person=(payrollArCache.people||[]).find(p=>p.key===closeBtn.dataset.prArClose);
    if(!person) return;
    const rest=Number(person.status==='reimburse'?person.reimburse:person.remainder)||0;
    const msg=rest>0?`Остаток ${payrollArMoney(rest)} ₽ — всё равно закрыть отчёт?`:'Закрыть авансовый отчёт?';
    const ok=typeof armadaAsk==='function'?await armadaAsk(msg):true;
    if(!ok) return;
    const res=await payrollArAction('PATCH',{action:'close', personKind:person.personKind, personId:person.personId});
    if(!res.ok) payrollArFlash('Не получилось: '+res.error);
    render();
  };
  const retry=q('[data-pr-ar-retry]');
  if(retry) retry.onclick=()=>{ payrollArError=''; payrollArCache=null; render(); };
}
function renderPayrollAdvanceReports(body){
  payrollArStyles();
  const sid=payrollAcctSpaceId();
  const render=()=>renderPayrollAdvanceReports(body);
  if(payrollArError&&!payrollArCache){ body.innerHTML=`<p class="pr-acct-note">Не загрузились авансовые отчёты: ${esc(payrollArError)}</p><button type="button" class="secondary" data-pr-ar-retry="1">Повторить</button>`; payrollArBind(body,render); return; }
  if(payrollArSid!==sid||!payrollArCache){
    if(!payrollArLoading) payrollArLoad(sid,render);
    body.innerHTML='<p class="pr-acct-note">Загрузка авансовых отчётов…</p>';
    if(!payrollArLoading) payrollArBind(body,render);
    return;
  }
  body.innerHTML=payrollArPageHtml(payrollArCache,payrollArOpenKey,payrollArForm,payrollArPeople());
  payrollArBind(body,render);
  try{
    const on=document.querySelector('.pr-acct-tab.on'); const row=on&&on.parentElement;
    if(row){ const left=on.offsetLeft, right=left+on.offsetWidth; if(left<row.scrollLeft) row.scrollLeft=Math.max(0,left-8); else if(right>row.scrollLeft+row.clientWidth) row.scrollLeft=right-row.clientWidth+8; }
  }catch(_){}
}
