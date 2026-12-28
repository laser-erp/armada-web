/* /v → ЕТО и История: доступ к путевому листу закрытой смены.
   Только показ существующей формы (openWaybillPrint); поля, статусы и расчёт не меняются. */
function driverClosedShiftBelongsToCabinet(s){
  if(!s) return false;
  if(typeof shiftBelongsToDriver==='function'&&shiftBelongsToDriver(s)) return true;
  // старые смены без driverId — как в Истории: по компании кабинета
  return !s.driverId && !!(DRIVER_COMPANY_ID && s.ownCompanyId===DRIVER_COMPANY_ID);
}
function driverLastClosedShiftForCabinet(){
  const seen=new Set();
  const list=[];
  const addShift=(s)=>{
    if(!s||!s.id||!s.endedAt||seen.has(s.id)) return;
    if(!driverClosedShiftBelongsToCabinet(s)) return;
    seen.add(s.id);
    list.push(s);
  };
  (state.shifts||[]).forEach(addShift);
  addShift(state.shift);
  list.sort((a,b)=>new Date(b.endedAt||0)-new Date(a.endedAt||0));
  return list[0]||null;
}
function driverClosedShiftSummary(s){
  if(!s) return '';
  const when=s.endedAt||s.startedAt;
  const date=when&&typeof dayOnly==='function'
    ? dayOnly(when)
    : (when?new Date(when).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}):'');
  const parts=['Смена закрыта'];
  if(date) parts.push(date);
  parts.push(s.vehiclePlate||'авто');
  parts.push('одометр возврата '+(s.parkingOdometer!=null?s.parkingOdometer:'—'));
  return parts.join(' · ');
}
/** ПЛ создаётся при открытии/закрытии смены; для старых смен формируем его при показе (номер по дню). */
function driverClosedShiftEnsureWaybill(s){
  if(!s) return null;
  const hadNumber=!!(s.waybill&&s.waybill.number);
  if(typeof ensureWaybillForShift==='function'){
    try{ ensureWaybillForShift(s); }catch(_){}
  }
  const wb=s.waybill&&s.waybill.number?s.waybill:null;
  // новый номер сохраняем, чтобы он не менялся при повторном открытии и не дублировался
  if(wb&&!hadNumber&&typeof persistDriverShiftImmediate==='function'){
    try{
      const p=persistDriverShiftImmediate({shift:s});
      if(p&&typeof p.catch==='function') p.catch(()=>{});
    }catch(_){}
  }
  return wb;
}
function driverClosedShiftWaybillButtonHtml(s){
  if(!s) return '';
  const num=s.waybill&&s.waybill.number;
  const label=num?`Путевой лист № ${esc(num)} — Печать`:'Путевой лист (печать)';
  return `<button type="button" class="secondary driver-waybill-print" data-wb-shift="${esc(String(s.id||''))}" style="color:#1E1F22">${label}</button>`;
}
/** Блок закрытой смены для ЕТО: «Смена закрыта · дата · авто · одометр возврата N» + кнопка ПЛ. */
function driverClosedShiftWaybillHtml(s){
  if(!s) return '';
  const wb=driverClosedShiftEnsureWaybill(s);
  let html=`<p class="hint ok-hint driver-closed-shift-line">${esc(driverClosedShiftSummary(s))}</p>`;
  if(wb){
    html+=driverClosedShiftWaybillButtonHtml(s);
  } else {
    html+=`<p class="hint warn-close">Путевой лист не сформирован — обновите экран или обратитесь к логисту.</p>`;
  }
  return html;
}
function driverFindShiftForWaybill(id){
  const key=String(id||'');
  if(!key) return null;
  const found=(state.shifts||[]).find(s=>s&&s.id===key);
  if(found) return found;
  return state.shift&&state.shift.id===key?state.shift:null;
}
/** Кнопки ПЛ: у открытой смены свой обработчик, здесь — только закрытые (Ето/История). */
function driverWireClosedShiftWaybill(root){
  (root||document).querySelectorAll('button.driver-waybill-print').forEach(btn=>{
    btn.onclick=(e)=>{
      if(e&&typeof e.stopPropagation==='function') e.stopPropagation();
      const s=driverFindShiftForWaybill(btn.dataset.wbShift);
      const wb=driverClosedShiftEnsureWaybill(s);
      if(wb&&typeof openWaybillPrint==='function'){
        openWaybillPrint(s);
      } else {
        btn.textContent='Путевой лист не сформирован';
        btn.disabled=true;
      }
    };
  });
}
