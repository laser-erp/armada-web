/* «Настройки кабинета → ЗП и выплаты»: итоги водителей за полмесяца, отметка выплат, выгрузка
 * (Евгений 18.11, макет https://claude.ai/artifact/2mmLpCgeudWq7Cj9zxq5CX, экран 2). Только при модуле payroll. */
let payrollScreenKey=null;
let payrollOpenId=null; // раскрытая карточка («Подробно» или форма выплаты)
let payrollOpenMode='';
function payrollScreenStyles(){
  if(document.getElementById('payroll-style')) return;
  const st=document.createElement('style'); st.id='payroll-style';
  st.textContent='.pr-nav{display:flex;align-items:center;gap:6px;margin:4px 0 8px}.pr-nav b{flex:1;text-align:center;font-size:15px}.pr-nav button{width:44px;min-height:40px;padding:0}'+
    '.pr-tot,.pr-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:12px;color:var(--muted,#555F70)}.pr-tot b,.pr-sum b{display:block;font-size:15px;color:var(--text,#1D2433)}.pr-due{color:#9E1218!important}'+
    '.pr-card{border:1px solid var(--line,#E4E2DD);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--card,#fff)}.pr-card h3{margin:0;font-size:14px;display:flex;gap:8px}.pr-card h3 span{margin-left:auto;font-weight:500;font-size:12px;color:var(--muted,#555F70)}'+
    '.pr-facts{font-size:12px;color:var(--muted,#555F70);margin:4px 0 6px}.pr-acts{display:flex;gap:6px;margin-top:8px}.pr-acts button{width:auto;flex:1;min-height:40px}'+
    '.pr-det{margin-top:8px;font-size:13px}.pr-det div{display:flex;justify-content:space-between;gap:8px;padding:2px 0}.pr-form{display:grid;gap:6px;margin-top:8px}.pr-form .row{display:flex;gap:6px}.pr-form .row>*{flex:1;min-width:0}';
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
function payrollPayFormHtml(r){
  return `<div class="pr-form"><div class="row"><label>Сумма, ₽<input id="pr-amount" inputmode="decimal" value="${r.due>0?esc(String(r.due)):''}"/></label>
    <label>Дата<input id="pr-date" type="date" value="${new Date().toISOString().slice(0,10)}"/></label></div>
    <div class="row"><label>Как<select id="pr-method"><option value="card">карта</option><option value="cash">наличные</option><option value="transfer">перевод</option></select></label>
    <label>Комментарий<input id="pr-note" placeholder="необязательно"/></label></div>
    <div class="error" id="pr-err"></div><div class="pr-acts"><button type="button" class="primary" data-pr-save="1">Сохранить выплату</button><button type="button" class="secondary" data-pr-cancel="1">Отмена</button></div></div>`;
}
function renderCabinetSettingsPayroll(form){
  if(typeof driverPayModuleOn==='function'&&!driverPayModuleOn()){ form.innerHTML='<p class="hint">Модуль «ЗП и выплаты» не подключён. Обратитесь к администратору платформы.</p>'; return; }
  payrollScreenStyles();
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():(typeof currentSpaceId==='function'?currentSpaceId():null);
  const key=payrollScreenKey||payrollPeriodOf(new Date()).key;
  const t=payrollForSpace(sid,key);
  form.innerHTML=`<div class="pr-nav"><button type="button" class="secondary" data-pr-step="-1" aria-label="Прошлый период">‹</button><b>${esc(t.period.label)} ${t.period.year}</b><button type="button" class="secondary" data-pr-step="1" aria-label="Следующий период">›</button></div>
    <div class="pr-tot"><div>Начислено<b>${esc(payrollMoney(t.accrued))}</b></div><div>Выплачено<b>${esc(payrollMoney(t.paid))}</b></div><div>К выплате<b class="pr-due">${esc(payrollMoney(t.due))}</b></div></div>
    <div class="pr-acts"><button type="button" class="secondary" data-pr-csv="1">Выгрузить в Excel</button></div>
    ${t.rows.length?'':'<p class="hint">Водителей в кабинете нет.</p>'}
    ${t.rows.map(({driver:d,r})=>`<section class="pr-card" data-pr-id="${esc(d.id||'')}"><h3>${esc(d.name||'Водитель')}<span>${esc(payrollSchemeLabel(r.scheme))}</span></h3>
      <div class="pr-facts">смен ${r.shifts} · ${r.hours} ч · ${r.km} км · заявок ${r.orders}${r.ordersSum?' на '+esc(payrollMoney(r.ordersSum)):''}</div>
      <div class="pr-sum"><div>Начислено<b>${esc(payrollMoney(r.accrued))}</b></div><div>Выплачено<b>${esc(payrollMoney(r.paid))}</b></div><div>К выплате<b class="${r.due>0?'pr-due':''}">${esc(payrollMoney(r.due))}</b></div></div>
      ${payrollOpenId===d.id&&payrollOpenMode==='pay'?payrollPayFormHtml(r):''}${payrollOpenId===d.id&&payrollOpenMode==='det'?payrollDetailHtml(r):''}
      ${payrollOpenId===d.id&&payrollOpenMode==='pay'?'':`<div class="pr-acts"><button type="button" class="primary" data-pr-pay="1">Отметить выплату</button><button type="button" class="secondary" data-pr-det="1">${payrollOpenId===d.id&&payrollOpenMode==='det'?'Скрыть':'Подробно'}</button></div>`}
    </section>`).join('')}
    <p class="hint">Период — 1–15 и 16–конец месяца. Способ оплаты водителя — в его карточке («Сотрудники»).</p>`;
  const again=()=>renderCabinetSettingsPayroll(form);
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
}
