/* АРМАДА driver-cabinet — медосмотр первым (Евгений 26.10 23:41, «ок» 23:46; задание docs/tasks/2026-10-26_порядок-смены-медосмотр.md).
 * Открыть смену → смена «ждёт медосмотр» (без машины; её видит медик/логист в разделе ЕТО и журнале медосмотров)
 * → медик «допущен» → выбор машины → ЕТО → механик «Выезд разрешён» → выезд. «Не допущен» → смена закрывается. */

function shiftMedFirstAdmitted(shift){
  const m=shift&&shift.preTripMedical;
  return !!(m&&m.at&&String(m.result||'').toLowerCase()==='admitted');
}
function shiftMedFirstDenied(shift){
  const m=shift&&shift.preTripMedical;
  return !!(m&&m.at&&String(m.result||'').toLowerCase()!=='admitted');
}
/** Смена без машины ждёт медосмотра (только новые смены с medStatus — старые без поля идут прежним путём). */
function shiftMedFirstPending(shift){
  return !!(shift&&!shift.endedAt&&shift.medStatus==='pending'&&!shiftMedFirstAdmitted(shift));
}
/** Медосмотр первым — только если у кабинета подключён модуль «medical» (Евгений 28.10); иначе прежний порядок:
 *  машина → ЕТО → медосмотр и техконтроль у логиста. */
function driverMedFirstEnabled(shift){
  const sid=(shift&&shift.spaceId)||(typeof currentSpaceId==='function'?currentSpaceId():null);
  const sp=sid&&typeof findSpaceById==='function'?findSpaceById(sid):null;
  return !!(sp&&typeof spaceModuleEnabled==='function'&&spaceModuleEnabled(sp,'medical'));
}
/** Шаг смены без машины: ждём медосмотр или выбираем машину. */
function driverNoVehicleStep(shift){
  return shiftMedFirstPending(shift)?'awaitMedical':'chooseVehicle';
}
function driverAwaitMedicalHtml(){
  return `<div class="hint">Пройдите предрейсовый медосмотр. Медик отметит допуск — после этого выберите машину.</div>
    <button type="button" class="secondary" id="med-first-refresh">Обновить</button>
    <button type="button" class="secondary" id="med-first-cancel">Отменить смену (не начинал работу)</button>`;
}
function wireDriverAwaitMedical(){
  const b=$('med-first-refresh');
  if(b) b.onclick=async()=>{
    if(typeof pullRemoteUpdates==='function') await pullRemoteUpdates('med-first').catch(()=>{});
    driverMedFirstTick();
    renderInput();
  };
  const c=$('med-first-cancel');
  if(c) c.onclick=()=>driverCancelPendingShift();
}
/** Смена «ждёт медосмотр» без машины и пробега — закрыть без одометра (не начинал работу). */
async function driverCancelPendingShift(){
  const s=state.shift;
  if(!s||!shiftMedFirstPending(s)) return false;
  const ok=typeof armadaConfirm==='function'
    ? await armadaConfirm({ title:'Отменить смену?', message:'Смена закроется без выезда и пробега. Медосмотр не проводился.', okLabel:'Отменить смену', cancelLabel:'Назад' })
    : confirm('Отменить смену?');
  if(!ok) return false;
  s.medStatus='cancelled';
  s.endedAt=new Date().toISOString();
  s.abandoned=true;
  add('driver','Отменить смену');
  add('bot','Смена отменена до медосмотра — без выезда и пробега.');
  upsertShift();
  const sent=structuredClone(s);
  state.shift=null;
  state.step='idle';
  if(typeof persistDriverShiftImmediate==='function') await persistDriverShiftImmediate({ shift: sent }).catch(()=>{});
  state.shift=null;
  state.step='idle';
  renderInput();
  return true;
}
/** Свежая копия смены с сервера (отметку медика ставит логист/медик — она приходит синхронизацией). */
function driverMedFirstFreshShift(){
  const cur=state.shift;
  if(!cur||!cur.id) return null;
  const fresh=(state.shifts||[]).find(s=>s&&s.id===cur.id);
  return fresh||cur;
}
let driverMedFirstTickBusy=false;
/** Допущен → выбор машины; не допущен → смена закрывается с отметкой. true — шаг сменился. */
function driverMedFirstTick(){
  if(driverMedFirstTickBusy||state.step!=='awaitMedical'||!state.shift) return false;
  const s=driverMedFirstFreshShift();
  if(!s) return false;
  driverMedFirstTickBusy=true;
  try{
    if(shiftMedFirstAdmitted(s)){
      state.shift.preTripMedical=s.preTripMedical;
      if(s.lineAdmission) state.shift.lineAdmission=s.lineAdmission;
      state.shift.medStatus='admitted';
      state.step='chooseVehicle';
      add('bot','Медосмотр пройден — выберите автомобиль, на котором работаете сегодня.');
      upsertShift();
      // отметку «допущен» — сразу на сервер (раньше оставалась в браузере: после F5 смена снова «ждёт медосмотр»)
      if(typeof persistDriverShiftImmediate==='function') persistDriverShiftImmediate().catch(()=>{});
      return true;
    }
    if(shiftMedFirstDenied(s)){
      state.shift.preTripMedical=s.preTripMedical;
      state.shift.medStatus='denied';
      state.shift.endedAt=new Date().toISOString();
      state.shift.abandoned=true;
      add('bot','Медосмотр: не допущен. Смена закрыта. Обратитесь к медику или логисту.');
      upsertShift();
      if(typeof persistDriverShiftImmediate==='function') persistDriverShiftImmediate().catch(()=>{});
      state.shift=null;
      state.step='idle';
      return true;
    }
    return false;
  }finally{
    driverMedFirstTickBusy=false;
  }
}
/** Строки «ожидает осмотра» для журнала медика: запись в момент открытия смены (дата, ФИО), данные — при осмотре. */
function medFirstPendingJournalRows(spaceId){
  const sid=String(spaceId||'').trim();
  return (state.shifts||[])
    .filter(s=>s&&shiftMedFirstPending(s)&&(!sid||s.spaceId===sid||s.ownCompanyId===sid))
    .map(s=>({
      spaceId:s.spaceId||s.ownCompanyId, shiftId:s.id, phase:'pre_trip', phaseLabel:'Предрейсовый',
      at:s.startedAt, driverName:String(s.driverName||'—').trim(), examinerName:'—', organization:'—',
      remote:false, result:'ожидает осмотра', pending:true,
      _at:s.startedAt, _driver:String(s.driverName||'—').trim(),
    }));
}
