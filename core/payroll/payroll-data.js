/* ЗП водителя: данные из state для payroll-calc.js (Евгений 18.11). Смены и заявки водителя — по id, иначе по ФИО
 * (как в остальной программе: samePersonName). Сумма для % — как прежде (payrollRate: ставка «наличные» без хранения),
 * либо «без НДС» / «с НДС» по выбору руководителя. Выплаты — в записи водителя d.payPayments (сохраняется вместе с водителем). */
function payrollSamePerson(a,b){
  if(typeof samePersonName==='function') return samePersonName(a,b);
  return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
}
function payrollIsDriversItem(x, d){
  if(!x||!d) return false;
  if(x.driverId&&d.id) return String(x.driverId)===String(d.id);
  return !!(x.driverName&&d.name&&payrollSamePerson(x.driverName,d.name));
}
function payrollAllOrders(){
  // 19.12: у части заказов из загруженных исторических смен нет closedAt в состоянии водителя,
  // хотя смена закрыта. Для расчёта ЗП берём дату закрытия смены, иначе такие заказы выпадают из периода.
  const shiftEnd={};
  (state.shifts||[]).forEach(sh=>{
    const end=sh&&(sh.endedAt||sh.completedAt);
    (sh&&sh.orders||[]).forEach(o=>{
      if(!o||!o.id||shiftEnd[o.id]) return;
      const at=o.closedAt||end;
      if(at) shiftEnd[o.id]=at;
    });
  });
  const out=[], seen=new Map();
  const add=o=>{
    if(!o) return;
    if(o.id){
      const at=shiftEnd[o.id];
      const fixed=(!o.closedAt&&at)?{...o,closedAt:at}:o;
      const prev=seen.get(o.id);
      if(prev){
        if(!prev.closedAt&&fixed.closedAt){
          const i=out.indexOf(prev); if(i>=0) out[i]=fixed;
          seen.set(o.id,fixed);
        }
        return;
      }
      seen.set(o.id,fixed); out.push(fixed); return;
    }
    out.push(o);
  };
  (state.orders||[]).forEach(add);
  (state.shifts||[]).forEach(sh=>{ (sh&&sh.orders||[]).forEach(add); });
  return out;
}
/** База ЗП заказа для %: значение или null (ставки нет). base: cash|withVat|withoutVat. */
function payrollOrderBaseRaw(o, base){
  const num=v=>{ if(v==null||v==='') return null; const n=Number(v); return Number.isFinite(n)?n:null; };
  if(base==='withVat') return num(o&&o.rateWithVat);
  if(base==='withoutVat') return num(o&&o.rateWithoutVat);
  if(typeof payrollRate==='function'){
    const v=payrollRate(o);
    if(v!=null) return Number(v)||0;
  }
  // Заказ, созданный ботом, хранит сумму заявки в priceForClient, а ставки перевозчика может не быть.
  // Для схемы «% от наличных» это и есть база водителя (раньше такой заказ давал 0 З/П).
  if(o&&o.source==='bot'&&o.priceForClient!=null&&o.rateCash==null) return num(o.priceForClient);
  return num(o&&o.rateCash);
}
function payrollOrderBase(o, base){
  const v=payrollOrderBaseRaw(o, base);
  return v==null?0:(Number(v)||0);
}
/** База % водителя заказа по настройке водителя (payScheme.percentBase; нет — «наличные»). */
function payrollPercentBaseForOrder(o){
  try{
    let d=null;
    if(o&&o.driverId&&typeof findDriverRecordById==='function') d=findDriverRecordById(o.driverId, o.ownCompanyId);
    if(!d&&o&&o.driverName&&typeof findDriverRecord==='function') d=findDriverRecord(o.driverName, o.ownCompanyId);
    if(d&&typeof payrollScheme==='function') return payrollScheme(d).percentBase||'cash';
  }catch(_){}
  return 'cash';
}
/** Единая база ЗП заказа для /v, карточки, «Проверки денег» и Бухгалтерии. Null — данных для базы нет. */
function payrollOrderPayBase(o){
  return payrollOrderBaseRaw(o, payrollPercentBaseForOrder(o));
}
/** Итог по одному водителю за период (key «2026-11-2»; пусто — текущий). */
function payrollForDriver(driver, periodKey){
  const p=periodKey?payrollPeriodByKey(periodKey):payrollPeriodOf(new Date());
  const d=driver||{};
  const sameCo=(x)=>!d.companyId||!x.ownCompanyId||x.ownCompanyId===d.companyId;
  return payrollCompute({
    driver:d,
    shifts:(state.shifts||[]).filter(s=>payrollIsDriversItem(s,d)&&sameCo(s)),
    orders:payrollAllOrders().filter(o=>payrollIsDriversItem(o,d)&&sameCo(o)),
    payments:(Array.isArray(d.payPayments)?d.payPayments:[]).concat((state.driverPayments||[]).filter(x=>x&&String(x.driverId)===String(d.id))),
    period:p,
    orderBase:payrollOrderBase,
    orderBonus:(o)=>Number(o.salaryBonus)||0,
  });
}
/** Итоги по всем водителям кабинета (своего парка) за период + общие суммы. */
function payrollForSpace(spaceId, periodKey){
  const drivers=(state.drivers||[]).filter(d=>d&&!d.deletedAt&&(!spaceId||!d.spaceId||d.spaceId===spaceId));
  const rows=drivers.map(d=>({ driver:d, r:payrollForDriver(d,periodKey) }));
  const sum=(k)=>Math.round(rows.reduce((a,x)=>a+(x.r[k]||0),0)*100)/100;
  return { period:rows[0]?rows[0].r.period:(periodKey?payrollPeriodByKey(periodKey):payrollPeriodOf(new Date())),
    rows, accrued:sum('accrued'), paid:sum('paid'), due:sum('due') };
}
