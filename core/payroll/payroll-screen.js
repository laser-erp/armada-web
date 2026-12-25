/* «Настройки кабинета → ЗП и выплаты»: итоги водителей за полмесяца, отметка выплат, выгрузка
 * (Евгений 18.11, макет https://claude.ai/artifact/2mmLpCgeudWq7Cj9zxq5CX, экран 2). Только при модуле payroll. */
let payrollScreenKey=null;
let payrollOpenId=null; // раскрытая карточка («Подробно» или форма выплаты)
let payrollOpenMode='';
let payrollLedgerOpenId=null;
let payrollFinCache=null; let payrollFinSid=''; let payrollFinOpen=false; let payrollFinLoading=false; let payrollFinError='';
let payrollTochka=null; let payrollTochkaSid=''; let payrollTochkaLoading=false; let payrollTochkaError=''; let payrollTochkaBusy=false;
function payrollScreenStyles(){
  if(document.getElementById('payroll-style')) return;
  const st=document.createElement('style'); st.id='payroll-style';
  st.textContent='.pr-nav{display:flex;align-items:center;gap:6px;margin:4px 0 8px}.pr-nav b{flex:1;text-align:center;font-size:15px}.pr-nav button{width:44px;min-height:40px;padding:0}'+
    '.pr-tot,.pr-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:12px;color:var(--muted,#555F70)}.pr-tot b,.pr-sum b{display:block;font-size:15px;color:var(--text,#1D2433)}.pr-due{color:#9E1218!important}'+
    '.pr-card{border:1px solid var(--border,#E4E2DD);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--surface,#fff)}.pr-card h3{margin:0;font-size:14px;display:flex;gap:8px}.pr-card h3 span{margin-left:auto;font-weight:500;font-size:12px;color:var(--muted,#555F70)}'+
    '.pr-facts{font-size:12px;color:var(--muted,#555F70);margin:4px 0 6px}.pr-acts{display:flex;gap:6px;margin-top:8px}.pr-acts button{width:auto;flex:1;min-height:40px}'+
    '.pr-det{margin-top:8px;font-size:13px}.pr-det div{display:flex;justify-content:space-between;gap:8px;padding:2px 0}.pr-form{display:grid;gap:6px;margin-top:8px}.pr-form .row{display:flex;gap:6px}.pr-form .row>*{flex:1;min-width:0}'+
    '.pr-balance{margin:0 0 14px;padding:12px;border:1px solid var(--border,#E4E2DD);border-radius:12px;background:var(--surface,#fff)}.pr-balance>h2{margin:0 0 6px;font-size:17px}.pr-balance>p{margin:0 0 8px;font-size:12px;color:var(--muted,#555F70)}'+
    '.pr-bal-row{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--border,#E4E2DD)}.pr-bal-row b{font-size:15px}.pr-bal-row .who{flex:1;min-width:0}.pr-bal-row .who small{display:block;color:var(--muted,#555F70);font-size:11px;margin-top:2px}.pr-bal-sum{white-space:nowrap}.pr-bal-row button{width:auto;min-height:34px;padding:0 10px}'+
    '.pr-tochka{margin:10px 0 14px;padding:12px;border:1px solid var(--border,#E4E2DD);border-radius:12px;background:var(--surface,#fff)}.pr-tochka h2{margin:0 0 6px;font-size:16px}.pr-tochka .row{display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap}.pr-tochka .row>*{flex:1;min-width:110px}.pr-tochka input{width:100%}.pr-tochka .bal{font-size:20px;font-weight:700;margin:6px 0}.pr-tochka .acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.pr-tochka .acts button{width:auto;min-height:38px;padding:0 12px}'+'.pr-finance{margin:10px 0 14px;padding:12px;border:1px solid var(--border,#E4E2DD);border-radius:12px;background:var(--surface,#fff)}.pr-finance h2{margin:0 0 6px;font-size:16px}.pr-fin-tot{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0 8px;font-size:11px;color:var(--muted,#555F70)}.pr-fin-tot b{display:block;font-size:14px;color:var(--text,#1D2433)}.pr-fin-tot .red{color:#9E1218!important}.pr-fin-list{max-height:320px;overflow:auto}.pr-fin-list table{margin:0}.pr-fin-tag{display:inline-block;font-size:10px;padding:1px 5px;border-radius:5px;background:var(--field,#F2F2F0);color:var(--muted,#555F70)}'+'.pr-ledger{width:100%;border-collapse:collapse;margin:8px 0 2px;font-size:12px}.pr-ledger th{text-align:left;color:var(--muted,#555F70);font-weight:600;padding:4px 3px;border-bottom:1px solid var(--border,#E4E2DD)}.pr-ledger td{padding:5px 3px;border-bottom:1px solid var(--border,#E4E2DD);vertical-align:top}.pr-ledger td:last-child,.pr-ledger th:last-child{text-align:right;white-space:nowrap}.pr-ledger .plus{color:var(--ok,#0E7A43);font-weight:700}.pr-ledger .minus{color:var(--danger,#E01F26);font-weight:700}.pr-ledger .sum{text-align:right;white-space:nowrap;font-weight:700}';
  document.head.appendChild(st);
}
function payrollSchemeLabel(sc){
  if(sc.legacy) return `${sc.percent}% от заказа`;
  const b=[]; if(sc.salaryMonth) b.push('оклад'); if(sc.perShift) b.push('смена'); if(sc.perHour) b.push('час'); if(sc.perKm) b.push('км'); if(sc.percent) b.push(sc.percent+'%');
  return b.join(' + ')||'не настроено';
}
function payrollDetailHtml(r){
  const p=r.parts, row=(t,v)=>v?`<div><span>${esc(t)}</span><b>${esc(payrollMoney(v))}</b></div>`:'';
  const pays=(r.payments||[]).map(x=>`<div><span>${esc(String(x.paidAt||'').split('-').reverse().join('.'))} · ${esc(PAYROLL_METHOD_LABEL[x.method]||x.method||'')}${x.note?' · '+esc(x.note):''}</span><span>${esc(payrollMoney(x.amount))} <button type="button" class="secondary" style="width:auto;min-height:32px;padding:0 8px" data-pr-del="${esc(x.id||'')}" aria-label="Удалить выплату">×</button></span></div>`).join('');
  return `<div class="pr-det"><b>Из чего сложилось</b>
    ${row('Оклад (полмесяца)',p.salary)}${row(`За смены (${r.shifts})`,p.shift)}${row(`За часы (${r.hours})`,p.hour)}${row(`За км (${r.km})`,p.km)}${row(`% от заказов (${r.orders})`,p.percent)}${row('Доплаты в заявках',p.bonus)}
    ${r.accrued?'':'<div class="hint">Нет закрытых смен и заявок за период</div>'}
    <b style="display:block;margin-top:6px">Выплаты</b>${pays||'<div class="hint">Выплат за период нет</div>'}</div>`;
}
function payrollLedgerBlockHtml(t){
  const blocks=(t.rows||[]).map(({driver:d})=>{
    const L=payrollLedgerOf(d); if(!L) return '';
    const openId=payrollLedgerOpenId===String(d.id||'');
    const head=`<div class="pr-bal-row"><div class="who"><b>${esc(d.name||'Водитель')}</b><small>${L.opening?esc('Остаток на '+String(L.opening.date||'').split('-').reverse().join('.')):'Остаток не заведён'}</small></div>${L.opening?`<b class="pr-bal-sum">${esc(payrollMoney(L.balance))}</b><button type="button" class="secondary" data-pr-ledger="${esc(d.id||'')}">${openId?'Скрыть':'Журнал'}</button>`:''}</div>`;
    if(!L.opening||!openId) return head;
    const rows=L.rows.map(r=>`<tr><td>${esc(String(r.date||'').split('-').reverse().join('.'))}</td><td>${esc(r.title)}</td><td>${esc(r.basis||'')}</td><td class="sum ${r.amount>=0?'plus':'minus'}">${r.amount>=0?'+':'−'}${esc(payrollMoney(Math.abs(r.amount)))}</td><td class="sum">${esc(payrollMoney(r.balance))}</td></tr>`).join('');
    return head+`<table class="pr-ledger"><thead><tr><th>Дата</th><th>Операция</th><th>Основание</th><th>Сумма</th><th>Остаток</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join('');
  if(!blocks) return '';
  return `<section class="pr-balance"><h2>Остаток сейчас</h2><p>Собирается из операций: перенос, начисления по закрытым заказам и выплаты. Баланс не правится вручную.</p>${blocks}</section>`;
}
function payrollPayFormHtml(r){
  return `<div class="pr-form"><div class="row"><label>Сумма, ₽<input id="pr-amount" inputmode="decimal" value="${r.due>0?esc(String(r.due)):''}"/></label>
    <label>Дата<input id="pr-date" type="date" value="${new Date().toISOString().slice(0,10)}"/></label></div>
    <div class="row"><label>Как<select id="pr-method"><option value="card">карта</option><option value="cash">наличные</option><option value="transfer">перевод</option></select></label>
    <label>Комментарий<input id="pr-note" placeholder="необязательно"/></label></div>
    <div class="error" id="pr-err"></div><div class="pr-acts"><button type="button" class="primary" data-pr-save="1">Сохранить выплату</button><button type="button" class="secondary" data-pr-cancel="1">Отмена</button></div></div>`;
}
function payrollFinMoney(v){ return (typeof payrollMoney==='function'?payrollMoney(Number(v)||0):String(Math.round((Number(v)||0)*100)/100)); }
function payrollFinanceSummaryHtml(L){
  const bank=Array.isArray(L&&L.expenses)?L.expenses:[];
  const sheet=Array.isArray(L&&L.sheetExpenses)?L.sheetExpenses:[];
  const refuels=Array.isArray(L&&L.refuels)?L.refuels:[];
  const fixed=Array.isArray(L&&L.fixedCosts)?L.fixedCosts:[];
  const actual=bank.filter(x=>x&&x.counted!==false&&x.type!=='transfer'&&x.type!=='advance').concat(sheet.filter(x=>x&&x.counted!==false));
  const transfers=bank.filter(x=>x&&x.type!=='expense');
  const total=actual.reduce((a,x)=>a+(Number(x.amount)||0),0);
  const byPlate={}; actual.forEach(x=>{ const p=String(x.vehiclePlate||'').trim()||'Общие'; if(!byPlate[p]) byPlate[p]={plate:p,sum:0,count:0,odo:null}; byPlate[p].sum+=(Number(x.amount)||0); byPlate[p].count++; if(x.odometer!=null&&+x.odometer>0) byPlate[p].odo=Math.max(byPlate[p].odo||0,+x.odometer); });
  const plates=Object.values(byPlate).sort((a,b)=>b.sum-a.sum);
  const sumVehicle=plates.filter(x=>x.plate!=='Общие').reduce((a,x)=>a+x.sum,0);
  const sumGeneral=plates.filter(x=>x.plate==='Общие').reduce((a,x)=>a+x.sum,0);
  const adv=L&&L.advance||{}; const issued=(adv.issued||[]).reduce((a,x)=>a+(Number(x.sum)||0),0); const spent=(adv.spent||[]).reduce((a,x)=>a+(Number(x.sum)||0),0);
  const list=actual.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const shownList=payrollFinOpen?list:list.slice(0,20);
  const rows=shownList.map(x=>`<tr><td>${esc(String(x.date||'').split('-').reverse().join('.'))}</td><td>${esc(x.vehiclePlate||'Общие')}${x.odometer?'<br><span class="hint">одо '+esc(String(x.odometer))+'</span>':''}</td><td><span class="pr-fin-tag">${esc(x.category||x.source||'—')}</span><br><span class="hint">${esc(x.supplier||x.item||x.purpose||'')}</span></td><td class="sum">${esc(payrollFinMoney(x.amount))}</td></tr>`).join('');
  const plateRows=plates.map(x=>`<tr><td>${esc(x.plate)}</td><td>${esc(String(x.count))}</td><td class="sum">${esc(payrollFinMoney(x.sum))}</td><td>${x.odo?esc(String(x.odo)):'—'}</td></tr>`).join('');
  const fixedRows=fixed.map(x=>`<tr><td>${esc(x.article||'')}</td><td>${esc(x.vehiclePlate||'—')}</td><td class="sum">${x.month?esc(payrollFinMoney(x.month)):'—'}</td><td class="sum">${x.year?esc(payrollFinMoney(x.year)):'—'}</td></tr>`).join('');
  return `<section class="pr-finance" data-pr-fin><h2>Расходы и авансы</h2>
    <div class="pr-fin-tot"><div>Расходы всего<b>${esc(payrollFinMoney(total))}</b></div><div>По машинам<b>${esc(payrollFinMoney(sumVehicle))}</b></div><div>Общие<b>${esc(payrollFinMoney(sumGeneral))}</b></div></div>
    <p class="hint">Банк: ${bank.length} операций, из них переводы/авансы ${esc(payrollFinMoney(transfers.reduce((a,x)=>a+(Number(x.amount)||0),0)))}. Запчасти/ремонты: ${sheet.length}; заправки: ${refuels.length}; постоянные: ${fixed.length}. Аванс выдан ${esc(payrollFinMoney(issued))}, потрачено ${esc(payrollFinMoney(spent))}.</p>
    <div class="pr-fin-list"><table class="pr-ledger"><thead><tr><th>Дата</th><th>Машина / одометр</th><th>Категория / поставщик</th><th>Сумма</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${list.length>20?`<button type="button" class="secondary" data-pr-fin-toggle="1">${payrollFinOpen?'Свернуть':'Показать все ('+list.length+')'}</button>`:''}
    <h3 style="margin:10px 0 4px;font-size:14px">По машинам</h3>
    <table class="pr-ledger"><thead><tr><th>Машина</th><th>Операций</th><th>Сумма</th><th>Одометр</th></tr></thead><tbody>${plateRows}</tbody></table>
    <details style="margin-top:8px"><summary>Постоянные расходы (${fixed.length})</summary><table class="pr-ledger"><thead><tr><th>Статья</th><th>Машина</th><th>В месяц</th><th>В год</th></tr></thead><tbody>${fixedRows}</tbody></table></details>
    </section>`;
}
function payrollFinanceRenderInto(form){
  const box=form&&form.querySelector('#pr-finance'); if(!box) return;
  if(payrollFinError){ box.innerHTML=`<section class="pr-finance"><h2>Расходы и авансы</h2><p class="hint">Не загрузились: ${esc(payrollFinError)}</p></section>`; return; }
  if(!payrollFinCache){ box.innerHTML='<section class="pr-finance"><h2>Расходы и авансы</h2><p class="hint">Загрузка…</p></section>'; return; }
  box.innerHTML=payrollFinanceSummaryHtml(payrollFinCache);
  const t=box.querySelector('[data-pr-fin-toggle]'); if(t) t.onclick=()=>{ payrollFinOpen=!payrollFinOpen; payrollFinanceRenderInto(form); };
}
function payrollTochkaHtml(st){
  if(!st) return '<section class="pr-tochka"><h2>Точка</h2><p class="hint">Проверяю подключение…</p></section>';
  if(!st.connected) return `<section class="pr-tochka"><h2>Точка</h2><p class="hint">Банк не подключён. Вставьте JWT из интернет-банка Точки (Сервисы → Интеграции и API). Токен хранится только в Армаде.</p>
    <div class="row"><label>JWT Точки<input id="pr-tochka-jwt" type="password" autocomplete="off" placeholder="eyJ..."/></label></div>
    <div class="error" id="pr-tochka-err">${esc(payrollTochkaError||'')}</div><div class="acts"><button type="button" class="primary" data-pr-tochka-connect="1">Подключить</button></div></section>`;
  const bal=(st.balances||[]).find(b=>b.type==='ClosingAvailable')||((st.balances||[])[0]);
  const acc=st.account||{};
  const today=new Date().toISOString().slice(0,10);
  const week=new Date(Date.now()-7*86400000).toISOString().slice(0,10);
  const funds=(st.funds||[]);
  const fundRows=funds.map(f=>{const b=(f.balances||[]).find(x=>x.type==='ClosingAvailable')||((f.balances||[])[0]); return `<tr><td>${esc(f.name||'')}</td><td>${esc((f.accountId||'').split('/')[0])}</td><td class="sum">${esc(payrollFinMoney(b&&b.amount))}</td></tr>`;}).join('');
  return `<section class="pr-tochka"><h2>Точка</h2><p class="hint">Счёт ${esc(acc.accountId||'')}${acc.currency?' · '+esc(acc.currency):''}</p><div class="bal">${esc(payrollFinMoney(bal&&bal.amount))}</div>
    ${fundRows?`<p class="hint">Счета фондов</p><table class="pr-ledger"><thead><tr><th>Фонд</th><th>Счёт</th><th>Остаток</th></tr></thead><tbody>${fundRows}</tbody></table>`:''}
    <div class="row"><label>Выписка с<input id="pr-tochka-start" type="date" value="${week}"/></label><label>по<input id="pr-tochka-end" type="date" value="${today}"/></label></div>
    <div class="error" id="pr-tochka-err">${esc(payrollTochkaError||'')}</div>
    <div class="acts"><button type="button" class="secondary" data-pr-tochka-sync="1">Синхронизировать выписку</button></div>
    <p class="hint">Выписка загружается в Армаду; оплаты/расходы по ней будут сверяться автоматически.</p></section>`;
}
function payrollTochkaRenderInto(form){
  const box=form&&form.querySelector('#pr-tochka'); if(!box) return;
  box.innerHTML=payrollTochkaHtml(payrollTochka);
  const cb=box.querySelector('[data-pr-tochka-connect]');
  if(cb) cb.onclick=async()=>{ const jwt=(box.querySelector('#pr-tochka-jwt')||{}).value||''; if(!jwt.trim()){payrollTochkaError='Вставьте JWT'; payrollTochkaRenderInto(form); return;} payrollTochkaBusy=true; payrollTochkaError=''; try{const r=await fetchArmadaApi('/finance/tochka/connect',{method:'POST',headers:armadaApiJsonHeaders(),body:JSON.stringify({spaceId:payrollTochkaSid,jwt:jwt.trim()})},60000); const d=await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.detail||d.error||'ошибка'); payrollTochka=d; }catch(e){payrollTochkaError=e.message||'ошибка';} payrollTochkaBusy=false; payrollTochkaRenderInto(form); };
  const sb=box.querySelector('[data-pr-tochka-sync]');
  if(sb) sb.onclick=async()=>{ const start=(box.querySelector('#pr-tochka-start')||{}).value; const end=(box.querySelector('#pr-tochka-end')||{}).value; payrollTochkaBusy=true; payrollTochkaError=''; try{const r=await fetchArmadaApi('/finance/tochka/sync',{method:'POST',headers:armadaApiJsonHeaders(),body:JSON.stringify({spaceId:payrollTochkaSid,start,end})},125000); const d=await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.detail||d.error||'ошибка'); payrollTochkaError='Загружено операций: '+(d.counts?.transactions||0)+' (поступлений '+(d.counts?.incoming||0)+', списаний '+(d.counts?.outgoing||0)+'). Сверка: оплачено '+(d.counts?.matched||0)+', уже было оплачено '+(d.counts?.alreadyPaid||0)+', не распознано '+(d.counts?.unmatched||0)+'. Расходы: добавлено '+(d.counts?.expenseAdded||0)+', сопоставлено '+(d.counts?.expenseMatched||0)+', переводов '+(d.counts?.expenseTransfers||0)+'.'; payrollFinCache=null; payrollFinanceLoad(form,payrollTochkaSid); }catch(e){payrollTochkaError=e.message||'ошибка';} payrollTochkaBusy=false; payrollTochkaRenderInto(form); };
}
async function payrollTochkaLoad(form,sid){
  if(!sid) return;
  if(payrollTochkaSid===sid && payrollTochka){ payrollTochkaRenderInto(form); return; }
  if(payrollTochkaLoading) return;
  payrollTochkaLoading=true; payrollTochkaSid=sid; payrollTochka=null; payrollTochkaError='';
  payrollTochkaRenderInto(form);
  try{const r=await fetchArmadaApi(`/finance/tochka/status?spaceId=${encodeURIComponent(sid)}`,{headers:armadaApiJsonHeaders()},30000); const d=await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.detail||d.error||'ошибка'); payrollTochka=d; }catch(e){payrollTochka=null; payrollTochkaError=e.message||'ошибка';}
  payrollTochkaLoading=false; payrollTochkaRenderInto(form);
}
async function payrollFinanceLoad(form,sid){
  if(!sid) return;
  if(payrollFinSid===sid && payrollFinCache){ payrollFinanceRenderInto(form); return; }
  if(payrollFinLoading) return;
  payrollFinLoading=true; payrollFinError=''; payrollFinSid=sid; payrollFinCache=null;
  payrollFinanceRenderInto(form);
  try{
    const res=await fetchArmadaApi(`/finance/ledger?spaceId=${encodeURIComponent(sid)}`, {headers:armadaApiJsonHeaders()}, 30000);
    const data=await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(data.message||data.error||('HTTP '+res.status));
    payrollFinCache=data.ledger||{expenses:[],advance:{}};
  }catch(e){ payrollFinError=e&&e.message?e.message:'ошибка'; payrollFinCache=null; }
  payrollFinLoading=false;
  payrollFinanceRenderInto(form);
}
function renderCabinetSettingsPayroll(form){
  if(typeof driverPayModuleOn==='function'&&!driverPayModuleOn()){ form.innerHTML='<p class="hint">Модуль «ЗП и выплаты» не подключён. Обратитесь к администратору платформы.</p>'; return; }
  payrollScreenStyles();
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():(typeof currentSpaceId==='function'?currentSpaceId():null);
  const key=payrollScreenKey||payrollPeriodOf(new Date()).key;
  const t=payrollForSpace(sid,key);
  form.innerHTML=`${payrollLedgerBlockHtml(t)}<div class="pr-nav"><button type="button" class="secondary" data-pr-step="-1" aria-label="Прошлый период">‹</button><b>${esc(t.period.label)} ${t.period.year}</b><button type="button" class="secondary" data-pr-step="1" aria-label="Следующий период">›</button></div>
    <div class="pr-tot"><div>Начислено за период<b>${esc(payrollMoney(t.accrued))}</b></div><div>Выплачено за период<b>${esc(payrollMoney(t.paid))}</b></div><div>За период<b class="pr-due">${esc(payrollMoney(t.due))}</b></div></div>
    <div class="pr-acts"><button type="button" class="secondary" data-pr-csv="1">Выгрузить в Excel</button></div>
    ${t.rows.length?'':'<p class="hint">Водителей в кабинете нет.</p>'}
    ${t.rows.map(({driver:d,r})=>`<section class="pr-card" data-pr-id="${esc(d.id||'')}"><h3>${esc(d.name||'Водитель')}<span>${esc(payrollSchemeLabel(r.scheme))}</span></h3>
      <div class="pr-facts">смен ${r.shifts} · ${r.hours} ч · ${r.km} км · заявок ${r.orders}${r.ordersSum?' на '+esc(payrollMoney(r.ordersSum)):''}</div>
      <div class="pr-sum"><div>Начислено<b>${esc(payrollMoney(r.accrued))}</b></div><div>Выплачено за период<b>${esc(payrollMoney(r.paid))}</b></div><div>За период<b class="${r.due>0?'pr-due':''}">${esc(payrollMoney(r.due))}</b></div></div>
      ${payrollOpenId===d.id&&payrollOpenMode==='pay'?payrollPayFormHtml(r):''}${payrollOpenId===d.id&&payrollOpenMode==='det'?payrollDetailHtml(r):''}
      ${payrollOpenId===d.id&&payrollOpenMode==='pay'?'':`<div class="pr-acts"><button type="button" class="primary" data-pr-pay="1">Отметить выплату</button><button type="button" class="secondary" data-pr-det="1">${payrollOpenId===d.id&&payrollOpenMode==='det'?'Скрыть':'Подробно'}</button></div>`}
    </section>`).join('')}
    <p class="hint">Период — 1–15 и 16–конец месяца. Способ оплаты водителя — в его карточке («Сотрудники»).</p><div id="pr-tochka"></div><div id="pr-finance"></div>`;
  const again=()=>renderCabinetSettingsPayroll(form);
  form.querySelectorAll('[data-pr-ledger]').forEach(b=>b.onclick=()=>{ const id=String(b.dataset.prLedger||''); payrollLedgerOpenId=payrollLedgerOpenId===id?null:id; again(); });
  form.querySelectorAll('[data-pr-step]').forEach(b=>b.onclick=()=>{ payrollScreenKey=payrollPeriodStep(key,Number(b.dataset.prStep)).key; payrollOpenId=null; again(); });
  const csv=form.querySelector('[data-pr-csv]'); if(csv) csv.onclick=()=>payrollDownloadCsv(t);
  form.querySelectorAll('.pr-card').forEach(card=>{
    const d=(state.drivers||[]).find(x=>x&&String(x.id)===card.dataset.prId);
    if(!d) return;
    const on=(sel,fn)=>{ const el=card.querySelector(sel); if(el) el.onclick=fn; };
    on('[data-pr-pay]',()=>{ payrollOpenId=d.id; payrollOpenMode='pay'; again(); });
    on('[data-pr-det]',()=>{ const open=payrollOpenId===d.id&&payrollOpenMode==='det'; payrollOpenId=open?null:d.id; payrollOpenMode='det'; again(); });
    on('[data-pr-cancel]',()=>{ payrollOpenId=null; again(); });
    on('[data-pr-save]',async ()=>{
      const v=(id)=>(card.querySelector('#'+id)||{}).value;
      const err=await payrollAddPayment(d,key,{ amount:v('pr-amount'), paidAt:v('pr-date'), method:v('pr-method'), note:v('pr-note') });
      if(err){ const e=card.querySelector('#pr-err'); if(e) e.textContent=err; return; }
      payrollOpenId=d.id; payrollOpenMode='det'; again();
    });
    card.querySelectorAll('[data-pr-del]').forEach(b=>b.onclick=async ()=>{
      const ok=typeof armadaAsk==='function'?await armadaAsk('Удалить эту выплату?'):confirm('Удалить эту выплату?');
      if(!ok) return; await payrollRemovePayment(d,b.dataset.prDel); again();
    });
  });
  payrollFinanceLoad(form,sid);
  payrollTochkaLoad(form,sid);
}
