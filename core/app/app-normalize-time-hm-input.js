/* Общий код приложения (app.js): normalizeTimeHmInput, maskTimeHmInput, isTimeHmInputInProgress … — перенесено из app.js без изменений, фаза 7.4. */
function normalizeTimeHmInput(v){
  const t=String(v||'').trim();
  if(!t) return '';
  const viaColon=formatTimeHmInput(t);
  if(/^(\d{2}):(\d{2})$/.test(viaColon)) return viaColon;
  const digits=t.replace(/\D/g,'').slice(0,4);
  if(!digits) return viaColon||'';
  if(digits.length===4) return formatTimeHmInput(`${digits.slice(0,2)}:${digits.slice(2)}`);
  if(digits.length===3) return formatTimeHmInput(`${digits.slice(0,1)}:${digits.slice(1)}`);
  if(digits.length===2) return formatTimeHmInput(`${digits}:00`);
  if(digits.length===1) return formatTimeHmInput(`0${digits}:00`);
  return viaColon||'';
}
function maskTimeHmInput(raw){
  const v=String(raw||'').replace(/\D/g,'').slice(0,4);
  if(v.length<=2) return v;
  return `${v.slice(0,2)}:${v.slice(2)}`;
}
/** Ввод времени ещё не завершён — не нормализовать в 01:00 / 01:43 при чтении из DOM. */
function isTimeHmInputInProgress(raw){
  const t=String(raw||'').trim();
  if(!t) return false;
  if(/^\d{2}:\d{2}$/.test(t)) return false;
  if(/^\d{1,2}:\d{2}$/.test(t)) return false;
  const digits=t.replace(/\D/g,'');
  if(/^\d{4}$/.test(digits)) return false;
  if(/^\d{3}$/.test(digits) && /^\d+$/.test(t)) return false;
  if(/^\d{2}:\d{1}$/.test(t)) return true;
  if(/^\d{1,2}$/.test(digits)) return true;
  if(/^\d{1}:\d?$/.test(t)) return true;
  return false;
}
/** Время для ISO при чтении поля: null = ввод не завершён. */
function timeHmForVehicleAtRead(raw){
  const t=String(raw||'').trim();
  if(!t) return '';
  if(isTimeHmInputInProgress(t)) return null;
  return normalizeTimeHmInput(t);
}
function fromRuDateTimeParts(dateStr, timeStr){
  const d=parseRuDate(dateStr);
  if(!d) return null;
  let tm=String(timeStr||'').trim();
  if(!tm) tm='09:00';
  tm=normalizeTimeHmInput(tm);
  const m=String(tm||'').match(/^(\d{2}):(\d{2})$/);
  if(!m) return null;
  const h=+m[1], mi=+m[2];
  if(h<0||h>23||mi<0||mi>59) return null;
  d.setHours(h, mi, 0, 0);
  return d.toISOString();
}
function validateVehicleAtNotPast(iso, slackMs){
  slackMs=slackMs==null?60000:Math.max(0,+slackMs||0);
  if(!iso) return {ok:false, msg:'Укажите дату и время подачи ТС'};
  const t=Date.parse(iso);
  if(Number.isNaN(t)) return {ok:false, msg:'Некорректные дата или время подачи'};
  if(t<Date.now()-slackMs) return {ok:false, msg:'Дата и время подачи не могут быть в прошлом'};
  return {ok:true, at:iso};
}
function readVehicleAtFromDom(prefix){
  const dateEl=$(`${prefix}-vehicle-date`);
  const timeEl=$(`${prefix}-vehicle-time`);
  if(dateEl||timeEl){
    const tRaw=(timeEl||{}).value;
    const tResolved=timeHmForVehicleAtRead(tRaw);
    if(tResolved===null) return null;
    return fromRuDateTimeParts((dateEl||{}).value, tResolved);
  }
  const legacy=$(`${prefix}-vehicle-at`);
  if(legacy) return fromDatetimeLocalValue(legacy.value);
  return null;
}
function wireVehicleAtHint(prefix, onChange){
  const upd=()=>{
    if(onChange) onChange();
    else if(prefix==='create'){
      updateCreateFreeHint();
      if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
    }
  };
  const dateEl=$(`${prefix}-vehicle-date`);
  const timeEl=$(`${prefix}-vehicle-time`);
  if(dateEl){
    dateEl.setAttribute('lang','ru');
    dateEl.oninput=()=>{ dateEl.value=maskRuDateInput(dateEl.value); upd(); };
    dateEl.onblur=()=>{ const f=formatRuDateInput(dateEl.value); if(f) dateEl.value=f; upd(); };
  }
  if(timeEl){
    timeEl.setAttribute('lang','ru');
    if(timeEl.type==='time') timeEl.type='text';
    timeEl.oninput=()=>{ timeEl.value=maskTimeHmInput(timeEl.value); upd(); };
    timeEl.onblur=()=>{ const f=normalizeTimeHmInput(timeEl.value); if(f) timeEl.value=f; upd(); };
  }
}
/** Освобождение = подача + max(мин. часы работы, ориентир/факт часов). Час подачи в сумму не входит. */
function computeFreeAt(vehicleAt, order, fin){
  if(!vehicleAt) return null;
  const d=new Date(vehicleAt);
  if(Number.isNaN(d.getTime())) return null;
  const s=Object.assign({}, DEFAULT_FINANCE, fin||state.finance||{});
  const minW=Math.max(0, +(s.minWorkHours||4));
  const entered=order&&(order.workHours??order.estimateWorkHours);
  const hours=(entered!=null && +entered>0)?Math.max(minW, +entered):minW;
  return new Date(d.getTime()+hours*3600*1000).toISOString();
}
function applyOrderSchedule(order){
  if(!order) return order;
  if(order.vehicleAt){
    order.freeAt=computeFreeAt(order.vehicleAt, order, financeForOrder(order));
  } else {
    order.freeAt=null;
  }
  return order;
}
/** Освобождение для чтения: сохранённое, иначе расчёт по формуле (старые/бот/импорт). */
function orderFreeAt(o){
  if(!o||!o.vehicleAt) return null;
  if(o.freeAt) return o.freeAt;
  return computeFreeAt(o.vehicleAt, o, financeForOrder(o));
}
function orderFreeAtText(o, dash){
  const free=orderFreeAt(o);
  if(!free) return dash==null?'—':dash;
  return typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(free):String(free);
}
function orderScheduleLines(o, forDriver){
  if(!o||!o.vehicleAt) return '';
  const free=orderFreeAt(o);
  let html=`<p style="margin-top:6px"><strong>Подача ТС:</strong> ${esc(formatRuDateTimeAt(o.vehicleAt))}</p>`;
  if(free) html+=`<p><strong>Ориентир освобождения:</strong> ${esc(formatRuDateTimeAt(free))}</p>`;
  return html;
}
function updateCreateFreeHint(){
  const el=$('create-free-hint'); if(!el) return;
  const at=readVehicleAtFromDom('create');
  if(!at){ el.textContent='Ориентир освобождения: укажите подачу ТС'; return; }
  const ownId=(($('create-own-company')||{}).value)|| (currentOwnCompany()||{}).id;
  const fin=financeForCompanyId(ownId);
  const draft={estimateWorkHours:null, ownCompanyId:ownId||null};
  const free=computeFreeAt(at, draft, fin);
  const minW=fin.minWorkHours??4;
  el.textContent=`Ориентир освобождения: ${formatRuDateTimeAt(free)} (подача + ${minW} ч работы)`;
}
