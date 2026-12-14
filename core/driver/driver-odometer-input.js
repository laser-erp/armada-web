/* АРМАДА — единый ввод одометра водителя */
const DRIVER_ODOMETER_MAX_DIGITS = 7;
const DEFAULT_SHIFT_KM_WARN = 500;

function companyShiftKmWarnThreshold(companyId){
  const co=companyId?(state.companies||[]).find(c=>c&&c.id===companyId):null;
  const fromCo=co&&co.shiftKmWarnThreshold!=null?+co.shiftKmWarnThreshold:null;
  if(fromCo!=null&&Number.isFinite(fromCo)&&fromCo>0) return fromCo;
  const fin=state.finance&&state.finance.shiftKmWarnThreshold!=null?+state.finance.shiftKmWarnThreshold:null;
  if(fin!=null&&Number.isFinite(fin)&&fin>0) return fin;
  return DEFAULT_SHIFT_KM_WARN;
}

function formatDriverOdometerSpaced(n){
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
}

function parseDriverOdometerRaw(raw){
  const digits=String(raw||'').trim().replace(/\s/g,'').replace(/,/g,'.').replace(/\D/g,'');
  if(!digits) return { ok:false, error:'Введите показания одометра (целое число км)' };
  if(digits.length>DRIVER_ODOMETER_MAX_DIGITS){
    return { ok:false, error:`Не больше ${DRIVER_ODOMETER_MAX_DIGITS} цифр` };
  }
  const value=+digits;
  if(!Number.isFinite(value)||value<0) return { ok:false, error:'Некорректное значение одометра' };
  return { ok:true, value };
}

function validateDriverOdometerValue(value, opts){
  opts=opts||{};
  const prev=opts.prev!=null&&opts.prev!==''?+opts.prev:null;
  const floor=opts.floor!=null&&opts.floor!==''?+opts.floor:null;
  const min=floor!=null&&!Number.isNaN(floor)?floor:prev;
  if(min!=null&&!Number.isNaN(min)&&value<min){
    return { ok:false, error:`Одометр не может быть меньше ${min}` };
  }
  const warnThreshold=opts.warnKm!=null?+opts.warnKm:companyShiftKmWarnThreshold(opts.companyId);
  if(prev!=null&&!Number.isNaN(prev)&&warnThreshold>0&&value-prev>warnThreshold){
    return { ok:true, value, warn:true, warnKm: value-prev, warnThreshold };
  }
  return { ok:true, value };
}

function driverOdometerMinHintHtml(min){
  if(min==null||min===''||Number.isNaN(+min)) return '';
  return `<div class="hint driver-odo-min">Не меньше ${formatDriverOdometerSpaced(+min)}</div>`;
}

function driverOdometerConfirmText(value, prev){
  const seg=prev!=null&&!Number.isNaN(+prev)?Math.max(0, value-+prev):null;
  const base=`Одометр ${formatDriverOdometerSpaced(value)} км`;
  if(seg!=null) return `${base}, пробег за участок ${formatDriverOdometerSpaced(seg)} км`;
  return base;
}

async function confirmDriverOdometerSave(value, prev){
  if(typeof armadaConfirm!=='function') return true;
  return armadaConfirm({
    title: 'Проверьте одометр',
    message: driverOdometerConfirmText(value, prev),
    okLabel: 'Верно',
    cancelLabel: 'Исправить',
  });
}

async function confirmDriverOdometerHighKm(warnKm, threshold){
  if(typeof armadaConfirm!=='function') return true;
  return armadaConfirm({
    title: 'Большой пробег',
    message: `Проверьте: пробег ${formatDriverOdometerSpaced(warnKm)} км, верно? (порог ${threshold} км)`,
    okLabel: 'Верно',
    cancelLabel: 'Исправить',
  });
}

async function driverOdometerSubmitFlow(raw, opts){
  const parsed=parseDriverOdometerRaw(raw);
  if(!parsed.ok) return parsed;
  const validated=validateDriverOdometerValue(parsed.value, opts||{});
  if(!validated.ok) return validated;
  if(validated.warn){
    const okHigh=await confirmDriverOdometerHighKm(validated.warnKm, validated.warnThreshold);
    if(!okHigh) return { ok:false, cancelled:true };
  }
  const okSave=await confirmDriverOdometerSave(validated.value, opts&&opts.prev);
  if(!okSave) return { ok:false, cancelled:true };
  return { ok:true, value: validated.value };
}

function driverShiftLastOdometerPoint(shift){
  if(!shift) return null;
  if(shift.lastOdometerPoint!=null) return +shift.lastOdometerPoint;
  if(shift.odometer!=null) return +shift.odometer;
  return null;
}
