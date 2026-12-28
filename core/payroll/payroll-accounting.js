/* «Бухгалтерия»: вкладки Обзор / Банк / Водители / Авансы / Расходы / Отчёты (вариант A, Евгений 23.12). */
let payrollAcctTab='overview';
const PAYROLL_ACCT_TABS=[['overview','Обзор'],['bank','Банк'],['drivers','Водители'],['advances','Авансы'],['expenses','Расходы'],['reports','Отчёты'],['advanceReports','Авансовые отчёты']];

function payrollAcctStyles(){
  if(document.getElementById('payroll-acct-style')) return;
  const st=document.createElement('style'); st.id='payroll-acct-style';
  st.textContent='.pr-acct-tabs{display:flex;flex:0 0 auto;min-height:46px;gap:6px;overflow-x:auto;padding:2px 0 10px;margin:0 0 8px;border-bottom:1px solid var(--border,#E4E2DD)}'+
    '.pr-acct-tab{white-space:nowrap;border:1px solid var(--border,#E4E2DD);background:var(--surface,#fff);border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;color:var(--text,#1D2433);min-height:38px;cursor:pointer}'+
    '.pr-acct-tab.on{background:#b3261e;border-color:#b3261e;color:#fff;font-weight:700}'+
    '.pr-acct-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:6px 0 10px}'+
    '.pr-acct-card{border:1px solid var(--border,#E4E2DD);border-radius:12px;padding:10px 12px;background:var(--surface,#fff)}'+
    '.pr-acct-card small{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#555F70);font-weight:700}'+
    '.pr-acct-card b{display:block;font-size:20px;margin-top:5px}'+
    '.pr-acct-card span{display:block;font-size:11px;color:var(--muted,#555F70);margin-top:3px}'+
    '.pr-acct-row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--border,#E4E2DD)}'+
    '.pr-acct-row:first-child{border-top:0}.pr-acct-row .who{flex:1;min-width:0}.pr-acct-row .who b{font-size:14px}'+
    '.pr-acct-row .who small{display:block;font-size:11px;color:var(--muted,#555F70);margin-top:2px}'+
    '.pr-acct-row .sum{text-align:right;white-space:nowrap}.pr-acct-row .sum b{font-size:14px}'+
    '.pr-acct-row .sum small{display:block;font-size:11px;color:var(--muted,#555F70)}'+
    '.pr-acct-row button{width:auto;min-height:34px;padding:0 10px}'+
    '.pr-acct-note{font-size:11px;color:var(--muted,#555F70);line-height:1.5;margin:8px 0 0}'+
    '.pr-acct-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.pr-acct-acts button{width:auto;min-height:40px;padding:0 14px}'+
    '.pr-acct-body.acct-v-drivers > #pr-tochka,.pr-acct-body.acct-v-drivers > #pr-finance{display:none!important}';
  document.head.appendChild(st);
}

function payrollAcctSpaceId(){
  try{ if(typeof cabinetSettingsEffectiveSpaceId==='function'){ const s=cabinetSettingsEffectiveSpaceId(); if(s) return s; } }catch(_){}
  try{ if(typeof currentSpaceId==='function'){ const s=currentSpaceId(); if(s) return s; } }catch(_){}
  try{ if(state&&state.currentAdmin&&state.currentAdmin.spaceId) return state.currentAdmin.spaceId; }catch(_){}
  return null;
}

function payrollAcctTabsHtml(){
  return '<div class="pr-acct-tabs">'+PAYROLL_ACCT_TABS.map(([k,l])=>`<button type="button" class="pr-acct-tab${k===payrollAcctTab?' on':''}" data-acct-tab="${k}">${esc(l)}</button>`).join('')+'</div>';
}

function renderPayrollAccounting(form){
  payrollAcctStyles();
  const sid=payrollAcctSpaceId();
  form.innerHTML=payrollAcctTabsHtml()+'<div id="pr-acct-body" class="pr-acct-body"></div>';
  form.querySelectorAll('[data-acct-tab]').forEach(b=>{ b.onclick=()=>{ payrollAcctTab=String(b.dataset.acctTab||'overview'); renderPayrollAccounting(form); }; });
  const body=form.querySelector('#pr-acct-body');
  if(!body) return;
  body.className='pr-acct-body acct-v-'+payrollAcctTab;
  if(payrollAcctTab==='drivers'){
    if(typeof renderCabinetSettingsPayroll==='function') renderCabinetSettingsPayroll(body);
    return;
  }
  if(payrollAcctTab==='bank'){
    body.innerHTML='<div id="pr-tochka"></div>';
    if(typeof payrollTochkaLoad==='function') payrollTochkaLoad(body,sid);
    return;
  }
  if(payrollAcctTab==='expenses'){
    body.innerHTML='<div id="pr-finance"></div>';
    if(typeof payrollFinanceLoad==='function') payrollFinanceLoad(body,sid);
    return;
  }
  if(payrollAcctTab==='advanceReports'){
    if(typeof renderPayrollAdvanceReports==='function') renderPayrollAdvanceReports(body);
    return;
  }
  if(payrollAcctTab==='advances'){
    if(typeof renderPayrollAdvances==='function') renderPayrollAdvances(body);
    return;
  }
  if(payrollAcctTab==='overview'){
    if(typeof renderPayrollOverview==='function') renderPayrollOverview(body);
    return;
  }
  if(payrollAcctTab==='reports'){
    if(typeof renderPayrollReports==='function') renderPayrollReports(body);
  }
}
