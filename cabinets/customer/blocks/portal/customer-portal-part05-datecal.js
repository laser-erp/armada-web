/* АРМАДА customer-portal — календарь даты подачи, пресеты времени, константы типов кузова. Фаза 7.4: деление customer-portal-part05.js, перенос без изменений. */
function customerVehicleDateKeyFromInput(){
  const raw=(($('cust-vehicle-date')||{}).value||'').trim();
  if(typeof parseRuDate!=='function') return null;
  const d=parseRuDate(raw);
  if(!d) return null;
  const pad=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}
function customerDateCalEnabled(){
  const cb=$('cust-vehicle-date-cal-toggle');
  return !!(cb && cb.checked);
}
function syncCustomerVehicleDateCalVisibility(){
  const box=$('cust-vehicle-date-cal');
  const wrap=$('cust-date-field-wrap');
  if(!box) return;
  const on=customerDateCalEnabled();
  box.hidden=!on;
  if(wrap) wrap.classList.toggle('cal-open', on);
  if(on) paintCustomerVehicleDateCal();
}
function wireCustomerTimePresets(){
  document.querySelectorAll('.cust-time-preset').forEach(btn=>{
    if(btn.dataset.wired) return;
    btn.dataset.wired='1';
    btn.onclick=()=>{
      const hm=btn.getAttribute('data-hm')||'';
      const timeEl=$('cust-vehicle-time');
      if(timeEl) timeEl.value=hm;
      paintCustomerFleetOptions();
      scheduleCustomerOrderDraftSave();
      customerChatSyncFromForm();
    };
  });
}
function setCustomerVehicleDateFromKey(key, closeCal){
  if(!key) return;
  const parts=key.split('-').map(Number);
  if(parts.length!==3) return;
  const [y,m,d]=parts;
  const dateEl=$('cust-vehicle-date');
  if(dateEl){
    const pad=n=>String(n).padStart(2,'0');
    dateEl.value=`${pad(d)}.${pad(m)}.${y}`;
    dateEl.dispatchEvent(new Event('input',{bubbles:true}));
    dateEl.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const timeEl=$('cust-vehicle-time');
  if(timeEl && !String(timeEl.value||'').trim()) timeEl.value='09:00';
  customerVehicleDateCal.from=key;
  customerVehicleDateCal.year=y;
  customerVehicleDateCal.month=m-1;
  if(closeCal){
    const cb=$('cust-vehicle-date-cal-toggle');
    if(cb) cb.checked=false;
    syncCustomerVehicleDateCalVisibility();
  }else if(customerDateCalEnabled()){
    paintCustomerVehicleDateCal();
  }
  paintCustomerFleetOptions();
}
function paintCustomerVehicleDateCal(){
  const box=$('cust-vehicle-date-cal');
  if(!box || typeof monthCalHtml!=='function') return;
  if(!customerDateCalEnabled()){
    box.hidden=true;
    return;
  }
  box.hidden=false;
  const key=customerVehicleDateKeyFromInput()||customerVehicleDateCal.from;
  if(key){
    customerVehicleDateCal.from=key;
    const [y,m]=key.split('-').map(Number);
    customerVehicleDateCal.year=y;
    customerVehicleDateCal.month=m-1;
  }
  const cal=customerVehicleDateCal;
  const marked=new Set();
  const title=key
    ?(typeof driverHistDayLabel==='function'?driverHistDayLabel(key):key)
    :'Нажмите день — дата подставится в поле';
  box.innerHTML=monthCalHtml(cal, marked, {
    id:'cust-vehicle-date-cal-inner',
    dayAttr:'data-cust-vehicle-day',
    period:title,
    showReset:false
  });
  const todayKey=typeof dayKeyFromIso==='function'?dayKeyFromIso(new Date().toISOString()):'';
  box.querySelectorAll('[data-cust-vehicle-day]').forEach(btn=>{
    const dayKey=btn.getAttribute('data-cust-vehicle-day');
    if(todayKey && dayKey<todayKey){
      btn.disabled=true;
      btn.classList.add('past');
    }else if(key && dayKey===key){
      btn.classList.add('edge');
    }
    btn.onclick=()=>{
      if(todayKey && dayKey<todayKey) return;
      setCustomerVehicleDateFromKey(dayKey, true);
    };
  });
  const prev=box.querySelector('[data-cal-prev]');
  const next=box.querySelector('[data-cal-next]');
  if(prev) prev.onclick=()=>{
    cal.month--;
    if(cal.month<0){ cal.month=11; cal.year--; }
    paintCustomerVehicleDateCal();
  };
  if(next) next.onclick=()=>{
    cal.month++;
    if(cal.month>11){ cal.month=0; cal.year++; }
    paintCustomerVehicleDateCal();
  };
}

const CUST_CLOSED_VTYPE_IDS=['tent','container','van','metal'];
const CUST_ISOTHERM_VTYPE_ID='isotherm';
const CUST_MASTER_VTYPE_IDS=['tent','container','van','metal'];
const CUST_REFR_VTYPE_IDS=['reefer','reefer_partition','reefer_multimode'];
const CUST_OPEN_VTYPE_IDS=['board','open','dump','platform','shalanda'];
const CUST_CLOSED_MASTER_IDS=[...CUST_MASTER_VTYPE_IDS, CUST_ISOTHERM_VTYPE_ID];
const CUST_REFR_MASTER_IDS=[...CUST_REFR_VTYPE_IDS, CUST_ISOTHERM_VTYPE_ID];
const CUST_OPEN_MASTER_IDS=[...CUST_OPEN_VTYPE_IDS];
const CUST_REAR_AUTO_VTYPE_IDS=new Set(['container','van','metal','reefer','reefer_partition','reefer_multimode']);

