/* ЗП водителя: выплаты и выгрузка (Евгений 18.11, макет https://claude.ai/artifact/2mmLpCgeudWq7Cj9zxq5CX, экран 2).
 * Выплата хранится в записи водителя: d.payPayments = [{id, amount, paidAt, method, note, periodKey, by, at}].
 * Сохраняем и в общее состояние, и в запись водителя на сервере (persistAdminFleetEntityImmediate) — иначе при загрузке
 * запись водителя с сервера перекроет изменение. */
async function payrollSaveDriver(d){
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('payroll-driver');
  if(typeof persistAdminFleetEntityImmediate==='function'&&d&&d.id){
    try{ const r=await persistAdminFleetEntityImmediate('driver', d.id); if(r&&(r.ok||r.offline)) return r; }catch(_){}
  }
  if(typeof persist==='function') persist();
  return { ok:true };
}
function payrollWho(){
  try{ return (typeof currentAdmin!=='undefined'&&currentAdmin&&(currentAdmin.name||currentAdmin.login))||'руководитель'; }catch(_){ return 'руководитель'; }
}
/** Добавить выплату. Возвращает текст ошибки или ''. */
async function payrollAddPayment(d, periodKey, { amount, paidAt, method, note }){
  const sum=Number(String(amount||'').replace(/\s/g,'').replace(',','.'));
  if(!(sum>0)) return 'Введите сумму выплаты';
  const day=String(paidAt||'').trim()||new Date().toISOString().slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) return 'Дата выплаты — ГГГГ-ММ-ДД';
  const list=Array.isArray(d.payPayments)?d.payPayments.slice():[];
  list.push({ id:(typeof uuid==='function'?uuid():String(Date.now())), amount:Math.round(sum*100)/100, paidAt:day,
    method:method==='cash'?'cash':method==='card'?'card':'transfer', note:String(note||'').trim().slice(0,200),
    periodKey:periodKey||'', by:payrollWho(), at:new Date().toISOString() });
  d.payPayments=list;
  await payrollSaveDriver(d);
  return '';
}
async function payrollRemovePayment(d, paymentId){
  d.payPayments=(Array.isArray(d.payPayments)?d.payPayments:[]).filter(x=>x&&x.id!==paymentId);
  await payrollSaveDriver(d);
}
const PAYROLL_METHOD_LABEL={ cash:'наличные', card:'карта', transfer:'перевод' };
function payrollMoney(n){ return (Math.round((Number(n)||0)*100)/100).toLocaleString('ru-RU')+' ₽'; }
/** Выгрузка периода в CSV (Excel открывает; разделитель «;», BOM для кириллицы). */
function payrollCsv(t){
  const head=['Водитель','Смен','Часов','Км','Заявок','Сумма заявок','Оклад','За смены','За часы','За км','%','Доплаты','Начислено','Выплачено','К выплате'];
  const q=(v)=>{ const s=String(v==null?'':v); return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
  const num=(v)=>String(Math.round((Number(v)||0)*100)/100).replace('.',',');
  const lines=[head.join(';')];
  t.rows.forEach(({driver,r})=>{
    const p=r.parts;
    lines.push([driver.name||'',r.shifts,num(r.hours),r.km,r.orders,num(r.ordersSum),num(p.salary),num(p.shift),num(p.hour),num(p.km),num(p.percent),num(p.bonus),num(r.accrued),num(r.paid),num(r.due)].map(q).join(';'));
  });
  lines.push(['Итого','','','','','','','','','','','',num(t.accrued),num(t.paid),num(t.due)].map(q).join(';'));
  return '﻿'+lines.join('\r\n');
}
function payrollDownloadCsv(t){
  const blob=new Blob([payrollCsv(t)],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`ЗП_${t.period.from}_${t.period.to}.csv`;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
