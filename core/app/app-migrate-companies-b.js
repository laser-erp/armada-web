/* Вторая половина core/app/app-migrate-companies.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-migrate-companies.js. */
function exchangeOrderTakeable(o, now){
  if(!o||o.cancelledAt) return false;
  if(o.sequentialNumber==null||String(o.sequentialNumber).trim()==='') return false;
  const pts=Array.isArray(o.routePoints)&&o.routePoints.length?o.routePoints.map(p=>p&&p.address):[o.loading,o.unloading];
  const real=pts.filter(a=>{ const t=String(a||'').trim().toLowerCase(); return t&&!EXCHANGE_ADDR_STUBS.includes(t); });
  if(real.length<2) return false;
  if(o.vehicleAt){
    const t=Date.parse(o.vehicleAt);
    if(Number.isFinite(t)){
      const d=new Date(now||Date.now()); d.setHours(0,0,0,0); d.setDate(d.getDate()-1);
      if(t<d.getTime()) return false;
    }
  }
  return true;
}
function exchangeEnabledDrivers(){
  return (state.drivers||[]).filter(d=>d.exchangeEnabled);
}
function orderContactLine(o){
  // Админ: компания + контакт
  const parts=[];
  if(o.customer) parts.push(o.customer);
  if(o.contactName) parts.push(o.contactName);
  const ph=formatPhone(o.contactPhone||'');
  if(ph) parts.push(ph);
  return parts.join(' · ')||'—';
}
/* driverContactLine → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/** Контакт — только после выезда/взятия в работу; на бирже и до «Выехал» — скрыт. Компанию не показываем. */
function driverMaySeeContact(o){
  if(!o || o.onExchange) return false;
  if(o.driverName!==DRIVER) return false;
  return o.departOdometer!=null || o.startOdometer!=null || !!o.closedAt;
}
function formatRuDateTimeAt(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const dd=String(d.getDate()).padStart(2,'0');
  const mm=String(d.getMonth()+1).padStart(2,'0');
  const yyyy=d.getFullYear();
  const hh=String(d.getHours()).padStart(2,'0');
  const mi=String(d.getMinutes()).padStart(2,'0');
  return `${dd}.${mm}.${yyyy} к ${hh}:${mi}`;
}
/** Дата в канбане и списке парка: подача ТС или создание; без «Invalid Date». */
function orderListWhenLabel(o){
  if(!o||typeof o!=='object') return 'без даты';
  if(o.vehicleAt&&typeof formatRuDateTimeAt==='function'){
    const veh=formatRuDateTimeAt(o.vehicleAt);
    if(veh) return veh;
  }
  const cr=o.createdAt;
  if(cr){
    const d=new Date(cr);
    if(!Number.isNaN(d.getTime())) return dateTime(cr);
  }
  return 'без даты';
}
function toDatetimeLocalValue(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const pad=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromDatetimeLocalValue(v){
  const s=String(v||'').trim();
  if(!s) return null;
  const d=new Date(s);
  if(Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}
/** Дата ДД.ММ.ГГГГ (слэши тоже) + время ЧЧ:ММ → ISO. */
function parseRuDate(s){
  const t=String(s||'').trim();
  const m=t.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if(!m) return null;
  const day=+m[1], month=+m[2], year=+m[3];
  if(month<1||month>12||day<1||day>31) return null;
  const d=new Date(year, month-1, day);
  if(d.getFullYear()!==year||d.getMonth()!==month-1||d.getDate()!==day) return null;
  return d;
}
function formatRuDateInput(v){
  const d=parseRuDate(v);
  if(!d) return String(v||'').trim().replace(/\//g,'.');
  const pad=n=>String(n).padStart(2,'0');
  return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()}`;
}
function maskRuDateInput(raw){
  const v=String(raw||'').replace(/\D/g,'').slice(0,8);
  if(v.length<=2) return v;
  if(v.length<=4) return `${v.slice(0,2)}.${v.slice(2)}`;
  return `${v.slice(0,2)}.${v.slice(2,4)}.${v.slice(4)}`;
}
function toRuDateValue(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const pad=n=>String(n).padStart(2,'0');
  return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()}`;
}
/* toTimeHmValue → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
function formatTimeHmInput(v){
  const t=String(v||'').trim();
  const m=t.match(/^(\d{1,2}):?(\d{2})$/);
  if(!m) return t;
  const h=+m[1], mi=+m[2];
  if(h<0||h>23||mi<0||mi>59) return t;
  return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;
}
