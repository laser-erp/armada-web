/* «Контрагенты» → колонка «Долг» (макет 16.11): берём те же данные, что экран «Долги» (/payments/debts, по ИНН).
   Таблица рисуется сразу, суммы подставляются после ответа сервера; ошибка — «—», без всплывающих окон. */
async function fillCounterpartyDebts(root){
  const cells=root?[...root.querySelectorAll('td[data-cp-debt-inn]')]:[];
  if(!cells.length) return;
  const done=(td,text,bad)=>{ td.textContent=text; td.classList.toggle('cab-cp-debt-bad',!!bad); };
  if(typeof fetchCustomerDebtsFromApi!=='function'||typeof kopToRub!=='function'){ cells.forEach(td=>done(td,'—')); return; }
  try{
    const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():'';
    const data=await fetchCustomerDebtsFromApi(sid);
    const byInn={};
    (data&&data.customers||[]).forEach(c=>{ const k=String(c.customerInn||'').replace(/\D/g,''); if(k) byInn[k]=(byInn[k]||0)+(Number(c.debtKop)||0); });
    const rub=k=>Number(kopToRub(k)||0).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
    cells.forEach(td=>{
      const inn=String(td.dataset.cpDebtInn||'').replace(/\D/g,'');
      if(!inn||!(inn in byInn)) return done(td,'—');
      done(td, rub(byInn[inn]), byInn[inn]>0);
    });
  }catch(_){ cells.forEach(td=>done(td,'—')); }
}
