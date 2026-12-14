/* Карточка водителя: «Оплата водителя» — способ оплаты = сумма включённых частей (Евгений 18.11: «нужны все способы
 * и их коллаборации»; «настраивается у руководителя и подключается администратором»; макет
 * https://claude.ai/artifact/2mmLpCgeudWq7Cj9zxq5CX, экран 1). Блок виден, только если кабинету включён модуль
 * «ЗП и выплаты» (payroll, включает супер-админ); менять может руководитель кабинета (и супер). Расчёт — core/payroll/. */
const DRIVER_PAY_PARTS=[
  { key:'salary', on:'salaryOn', val:'salaryMonth', title:'Оклад в месяц', unit:'₽ / мес', hint:'половина за каждый период (1–15, 16–конец)' },
  { key:'shift', on:'shiftOn', val:'perShift', title:'За смену', unit:'₽ за смену', hint:'по закрытым сменам' },
  { key:'hour', on:'hourOn', val:'perHour', title:'За час', unit:'₽ / час', hint:'по времени смены' },
  { key:'km', on:'kmOn', val:'perKm', title:'За километр', unit:'₽ / км', hint:'по одометру смены' },
  { key:'percent', on:'percentOn', val:'percent', title:'% от заказа', unit:'%', hint:'по закрытым заявкам; доплата к ЗП в заявке — сверху' },
];
function driverPayModuleOn(){
  return typeof cabinetModuleEnabledForUi!=='function'||cabinetModuleEnabledForUi('payroll');
}
function driverPayCanEdit(){
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()) return true;
  return typeof canAccessCabinetSettingsHub!=='function'||canAccessCabinetSettingsHub();
}
/** Прежняя настройка «ЗП, %» → схема: только % (как раньше). */
function driverPaySchemeForEdit(d){
  const s=d&&d.payScheme&&typeof d.payScheme==='object'?d.payScheme:null;
  if(s) return s;
  return { percentOn:true, percent:(d&&d.salaryPercent)??30, percentBase:'cash' };
}
function driverCardPayrollHtml(d){
  if(!driverPayModuleOn()) return '';
  const s=driverPaySchemeForEdit(d);
  const ro=driverPayCanEdit()?'':' disabled';
  const rows=DRIVER_PAY_PARTS.map(p=>{
    const on=s[p.on]!=null?!!s[p.on]:(Number(String(s[p.val]||'').replace(/\s/g,''))>0);
    const base=p.key==='percent'?`<select id="dc-pay-base"${ro} aria-label="От какой ставки %">
        <option value="cash"${(s.percentBase||'cash')==='cash'?' selected':''}>от ставки «наличные»</option>
        <option value="withoutVat"${s.percentBase==='withoutVat'?' selected':''}>от ставки без НДС</option>
        <option value="withVat"${s.percentBase==='withVat'?' selected':''}>от ставки с НДС</option>
      </select>`:'';
    return `<div class="drv-pay-part">
      <label class="check"><input type="checkbox" id="dc-pay-${p.key}-on"${on?' checked':''}${ro}/> <b>${esc(p.title)}</b></label>
      <div class="drv-pay-row"><input id="dc-pay-${p.key}" inputmode="decimal" value="${esc(s[p.val]??'')}" placeholder="0"${ro} aria-label="${esc(p.title)}"/><span>${esc(p.unit)}</span></div>
      ${base}<p class="hint" style="margin:2px 0 0">${esc(p.hint)}</p>
    </div>`;
  }).join('');
  return `<section class="form-section" id="dc-pay-section">
      <h2 class="form-section-title">Оплата водителя</h2>
      <p class="form-section-hint">ЗП за период (1–15 и 16–конец месяца) = сумма включённых частей.${ro?' Менять может руководитель кабинета.':''}</p>
      <style>#dc-pay-section .drv-pay-part{padding:8px 0;border-bottom:1px solid var(--line,#E4E2DD)}#dc-pay-section .drv-pay-row{display:flex;gap:8px;align-items:center;margin-top:4px}#dc-pay-section .drv-pay-row input{flex:1;min-width:0}#dc-pay-section .drv-pay-row span{white-space:nowrap;color:var(--muted,#555F70);font-size:13px}#dc-pay-section select{margin-top:6px;width:100%}</style>
      ${rows}
    </section>`;
}
/** Читает блок в d.payScheme; держит d.salaryPercent = % схемы (для расчёта прибыли в заявке). true — ок. */
function readDriverCardPayrollInto(d){
  if(!d||!document.getElementById('dc-pay-section')||!driverPayCanEdit()) return true;
  const num=(id)=>{ const v=String((($(id)||{}).value||'')).replace(/\s/g,'').replace(',','.'); if(v==='') return ''; const n=Number(v); return Number.isFinite(n)&&n>=0?n:NaN; };
  const s={};
  for(const p of DRIVER_PAY_PARTS){
    const v=num('dc-pay-'+p.key);
    if(Number.isNaN(v)){ alert(`«${p.title}»: введите число`); return false; }
    s[p.on]=!!(($('dc-pay-'+p.key+'-on')||{}).checked);
    s[p.val]=v===''?'':v;
  }
  if(s.percentOn&&Number(s.percent)>100){ alert('% от заказа — не больше 100'); return false; }
  s.percentBase=(($('dc-pay-base')||{}).value)||'cash';
  s.updatedAt=new Date().toISOString();
  d.payScheme=s;
  if(s.percentOn&&s.percent!=='') d.salaryPercent=Number(s.percent);
  else if(!s.percentOn) d.salaryPercent=0;
  return true;
}
