/* ЗП водителя за период — расчёт (Евгений 18.11, макет https://claude.ai/artifact/2mmLpCgeudWq7Cj9zxq5CX «да, делай»).
 * Период — полмесяца: 1–15 и 16–последний день месяца (решение 18.11).
 * Способ оплаты = сумма включённых частей (все способы и их сочетания): оклад в месяц (половина за период),
 * фикс за смену, ₽/час, ₽/км, % от заказа (+ доплата к ЗП из заявки). Без настроек — как раньше: % водителя от ставки.
 * Здесь только чистые функции (без state): данные подаёт payroll-data.js. */
const PAYROLL_MONTHS_GEN=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function payrollPad(n){ return String(n).padStart(2,'0'); }
function payrollLastDay(y,m){ return new Date(Date.UTC(y,m+1,0)).getUTCDate(); }
/** День по Москве (YYYY-MM-DD): время ISO переводим в МСК (UTC+3), голую дату берём как есть. */
function payrollDay(dateLike){
  if(dateLike==null||dateLike==='') return '';
  const s=dateLike instanceof Date?dateLike.toISOString():String(dateLike);
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t=Date.parse(s);
  return Number.isFinite(t)?new Date(t+3*36e5).toISOString().slice(0,10):'';
}
/** Период по дате. key: 2026-11-1 (1–15) / 2026-11-2 (16–конец). */
function payrollPeriodOf(dateLike){
  const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(payrollDay(dateLike));
  if(!m) return null;
  const y=+m[1], mo=+m[2]-1, d=+m[3];
  const half=d<=15?1:2;
  return payrollPeriodByKey(`${y}-${payrollPad(mo+1)}-${half}`);
}
function payrollPeriodByKey(key){
  const m=/^(\d{4})-(\d{2})-([12])$/.exec(String(key||''));
  if(!m) return null;
  const y=+m[1], mo=+m[2]-1, half=+m[3];
  const last=payrollLastDay(y,mo);
  const d1=half===1?1:16, d2=half===1?15:last;
  const ym=`${y}-${payrollPad(mo+1)}`;
  return { key:`${ym}-${half}`, from:`${ym}-${payrollPad(d1)}`, to:`${ym}-${payrollPad(d2)}`,
    label:`${d1}–${d2} ${PAYROLL_MONTHS_GEN[mo]}`, year:y, month:mo+1, half };
}
/** Соседний период: delta = -1 (прошлый) / +1 (следующий). */
function payrollPeriodStep(key, delta){
  const p=payrollPeriodByKey(key);
  if(!p) return null;
  let idx=p.year*24+(p.month-1)*2+(p.half-1)+(delta|0);
  const y=Math.floor(idx/24); idx-=y*24;
  return payrollPeriodByKey(`${y}-${payrollPad(Math.floor(idx/2)+1)}-${idx%2+1}`);
}
function payrollInPeriod(dateLike, p){
  const s=payrollDay(dateLike);
  return !!(p&&s&&s>=p.from&&s<=p.to);
}
function payrollNum(v){ const n=Number(String(v==null?'':v).replace(/\s/g,'').replace(',','.')); return Number.isFinite(n)&&n>0?n:0; }
/** Способ оплаты водителя. driver.payScheme — от руководителя; нет — прежнее поведение (% водителя, по умолчанию 30). */
function payrollScheme(driver){
  const d=driver||{};
  const s=d.payScheme&&typeof d.payScheme==='object'?d.payScheme:null;
  if(!s) return { salaryMonth:0, perShift:0, perHour:0, perKm:0, percent:d.salaryPercent??30, percentBase:'cash', legacy:true };
  return {
    salaryMonth: s.salaryOn===false?0:payrollNum(s.salaryMonth),
    perShift: s.shiftOn===false?0:payrollNum(s.perShift),
    perHour: s.hourOn===false?0:payrollNum(s.perHour),
    perKm: s.kmOn===false?0:payrollNum(s.perKm),
    percent: s.percentOn===false?0:payrollNum(s.percent),
    percentBase: ['cash','withoutVat','withVat'].includes(s.percentBase)?s.percentBase:'cash',
    legacy:false,
  };
}
/** Часы и км одной смены (закрытой). */
function payrollShiftFacts(sh){
  const a=Date.parse(sh&&sh.startedAt||''), b=Date.parse(sh&&(sh.endedAt||sh.completedAt)||'');
  const hours=Number.isFinite(a)&&Number.isFinite(b)&&b>a?Math.round((b-a)/36e5*10)/10:0;
  const o1=Number(sh&&sh.odometer), o2=Number(sh&&(sh.parkingOdometer??sh.endOdometer));
  const km=Number.isFinite(o1)&&Number.isFinite(o2)&&o2>o1?Math.round(o2-o1):0;
  return { hours, km };
}
const payrollR2=(x)=>Math.round(x*100)/100;
/**
 * Расчёт за период. orderBase(o, base) → сумма заявки для % (base: cash|withoutVat|withVat), orderBonus(o) → доплата.
 * Смены — закрытые (endedAt/completedAt), не черновики, по дате начала; заявки — закрытые, не отменённые, по дате закрытия.
 * payments: [{amount, paidAt, method, note}] водителя.
 */
function payrollCompute({ driver, shifts, orders, payments, period, orderBase, orderBonus }){
  const sc=payrollScheme(driver);
  const p=period;
  // draft у смен — {}, а не false: пустой объект не должен исключать закрытую смену
  const hasDraft=s=>!!(s&&s.draft)&&(typeof s.draft!=='object'||Object.keys(s.draft).length>0);
  const isEnded=s=>!!(s&&(s.endedAt||(s.completedAt&&String(s.status||'').toLowerCase()==='closed')));
  const shs=(shifts||[]).filter(s=>s&&!hasDraft(s)&&isEnded(s)&&payrollInPeriod(s.startedAt||s.endedAt||s.completedAt,p));
  const ords=(orders||[]).filter(o=>o&&o.closedAt&&!o.cancelledAt&&payrollInPeriod(o.closedAt,p));
  let hours=0, km=0;
  shs.forEach(s=>{ const f=payrollShiftFacts(s); hours+=f.hours; km+=f.km; });
  let ordersSum=0, percentPay=0, bonus=0;
  ords.forEach(o=>{
    const base=Number(orderBase?orderBase(o,sc.percentBase):0)||0;
    ordersSum+=base;
    const pct=o.driverPercent!=null&&sc.legacy?Number(o.driverPercent):sc.percent;
    percentPay+=base*(Number(pct)||0)/100;
    bonus+=Number(orderBonus?orderBonus(o):(o.salaryBonus||0))||0;
  });
  const parts={
    salary: payrollR2(sc.salaryMonth/2),
    shift: payrollR2(sc.perShift*shs.length),
    hour: payrollR2(sc.perHour*hours),
    km: payrollR2(sc.perKm*km),
    percent: payrollR2(percentPay),
    bonus: payrollR2(bonus),
  };
  const accrued=payrollR2(Object.values(parts).reduce((a,b)=>a+b,0));
  const pays=(payments||[]).filter(x=>x&&payrollInPeriod(x.periodKey?payrollPeriodByKey(x.periodKey).from:x.paidAt,p));
  const paid=payrollR2(pays.reduce((a,x)=>a+(Number(x.amount)||0),0));
  return { period:p, scheme:sc, shifts:shs.length, hours:payrollR2(hours), km, orders:ords.length, ordersSum:payrollR2(ordersSum),
    parts, accrued, paid, due:payrollR2(accrued-paid), payments:pays };
}
