/* АРМАДА driver-cabinet — выход, сообщения чата, рендер чата, переключатели ЕТО (leaveDriverMode … lightsUI). Фаза 7.4: деление driver-cabinet-part05.js, перенос без изменений. */
async function leaveDriverMode(){
  if(typeof openShiftBlocksExit==='function' && openShiftBlocksExit()){
    const ok=await armadaConfirm({
      title:'Выйти из кабинета?',
      message:'Смена открыта. Смена останется открытой — закройте её одометром на стоянке, когда закончите работу.',
      okLabel:'Выйти',
      cancelLabel:'Отмена'
    });
    if(!ok) return;
  } else {
    const ok=await armadaConfirm({title:'Выйти из кабинета?', message:'', okLabel:'Выйти', cancelLabel:'Отмена'});
    if(!ok) return;
  }
  // №171: частник часто выходит сразу после «Сохранить» — сначала дожидаемся отправки на сервер (не дольше 10 с), иначе токен стёрт и правка пропадает
  if(getEntryMode()==='owner' && typeof driverFlushPersistAndPushServer==='function'){
    try{ await Promise.race([driverFlushPersistAndPushServer('owner-logout'), new Promise(r=>setTimeout(r,10000))]); }catch(_){}
  }
  clearDriverSession();
  if(typeof clearOwnerDriverSessionFlag==='function') clearOwnerDriverSessionFlag();
  state.shift=null; state.step='idle'; state.orderStep='idle'; state.messages=[]; state.draft={}; state.error='';
  if(isDriverFromAdmin() && restoreAdminSession()){
    setDriverFromAdmin(false);
    show('admin');
    if(typeof renderAdmin==='function') renderAdmin();
  } else if(getEntryMode()==='driver'){
    openDriverLogin(false);
  } else if(getEntryMode()==='owner' && typeof openOwnerLogin==='function'){
    // №171: частник на /o — к входу частника, а не на лендинг (экран водителя оставался)
    openOwnerLogin();
  } else {
    armadaGoPublicLanding();
  }
}
/** Восстановить вход после обновления страницы (без повторного PIN). */
/** Устаревший текст в сохранённых сообщениях — см. normalizeLegacyOrderDayInText (только UI). */
function normalizeDriverChatMessageText(t){
  if(typeof normalizeLegacyOrderDayInText==='function') return normalizeLegacyOrderDayInText(t);
  return String(t??'');
}
function driverChatMessageDisplayText(t){
  let s=String(t??'');
  s=normalizeDriverChatMessageText(s);
  if(typeof armadaLocalizeChatVisibleText==='function') s=armadaLocalizeChatVisibleText(s);
  else if(typeof armadaUserFacingError==='function') s=armadaUserFacingError(s)||s;
  return s;
}
/** Сообщения смены из sync — не переписываем text (persist не должен менять БД). */
function driverNormalizeShiftMessages(list){
  return (list||[]).slice();
}
function wireDriverChatInputs(){
  if(typeof armadaRuFieldValidity!=='function') return;
  armadaRuFieldValidity($('num'), 'Введите число');
  armadaRuFieldValidity($('text'), 'Введите адрес');
}
function driverChatMessagesForDisplay(){
  const list=(state.messages||[]).slice();
  const s=state.shift||(typeof findOpenShift==='function'?findOpenShift():null);
  const etoOk=s&&typeof isEtoDone==='function'?isEtoDone(s):false;
  if(!etoOk) return list;
  const stale=[
    /ещё открыта — одометр стоянки/i,
    /Новый день — нужно пройти ЕТО/i,
    /Смена открыта, но ЕТО не завершён/i,
    /Смена за .+ закрыта \(стоянка/i,
    /Смена за .+ ещё открыта/i
  ];
  return list.filter(m=>{
    const t=String(m.text||'');
    return !stale.some(rx=>rx.test(t));
  }).filter((m,i,arr)=>{
    if(m.author!=='bot') return true;
    const norm=driverChatMessageDisplayText(m.text);
    for(let j=0;j<i;j++){
      if(arr[j].author!=='bot') continue;
      if(driverChatMessageDisplayText(arr[j].text)===norm) return false;
    }
    return true;
  });
}
function renderChat(){
  const visible=driverChatMessagesForDisplay();
  const n=visible.length;
  const html=visible.map((m,i)=>`<div class="bubble ${m.author}${i===n-1?' bubble-in':''}">${esc(driverChatMessageDisplayText(m.text))}</div>`).join('');
  const target=driverChatEl();
  if(target){
    target.innerHTML=html;
    target.scrollTop=target.scrollHeight;
  }
  const legacy=$('chat');
  if(DRIVER && document.querySelector('#driver.show') && legacy && legacy!==target){
    legacy.innerHTML='';
  }
  renderInput();
}
function etoFluidOn(level){
  const s=state.shift;
  if(!s) return '';
  const step=state.step;
  let cur=null;
  if(step==='gur') cur=s.gur||s.powerSteeringLevel;
  else if(step==='coolant') cur=s.coolant||s.coolantLevel;
  else if(step==='oil') cur=s.oil||s.engineOilLevel;
  return cur===level?' on':'';
}
function fluidButtons(){
  return FLUIDS.map(l=>`<button type="button" class="secondary fluid${etoFluidOn(l)}" data-level="${esc(l)}">${esc(l)}</button>`).join('');
}
function etoToggleOn(key, val){
  return state.light[key]===val?' on':'';
}
function lightsUI(){
  const rows=[["lowBeam","Ближний свет"],["brake","Стоп-сигналы"],["turn","Указатели поворотов"]];
  return rows.map(([k,t])=>{
    const picked=state.light[k];
    const status=picked
      ? `<span class="eto-picked ${picked==='Да'?'ok':'bad'}">${picked==='Да'?'✓ исправно':'✗ не исправно'}</span>`
      : `<span class="eto-picked wait">не отмечено</span>`;
    return `<div class="eto-light-row${picked?' answered':''}">
      <div class="eto-light-label"><span>${esc(t)}</span>${status}</div>
      <div class="yesno" role="group" aria-label="${esc(t)}">
        <button type="button" data-key="${k}" data-val="Да" class="${etoToggleOn(k,'Да')}" aria-pressed="${picked==='Да'?'true':'false'}">Да</button>
        <button type="button" data-key="${k}" data-val="Нет" class="${etoToggleOn(k,'Нет')}" aria-pressed="${picked==='Нет'?'true':'false'}">Нет</button>
      </div></div>`;
  }).join('')+`<button type="button" class="primary" id="lights-ok">Далее</button>`;
}

/* Марка топлива и «до полного» в шаге заправки (/v): без выбора — по умолчанию ДТ, сценарий не блокируется. */
const DRIVER_FUEL_TYPES=['ДТ','АИ-92','АИ-95','Газ'];
const DRIVER_FUEL_TYPE_DEFAULT='ДТ';
function driverFuelTypeResolved(v){
  return DRIVER_FUEL_TYPES.indexOf(v)>=0?v:DRIVER_FUEL_TYPE_DEFAULT;
}
function driverFuelBrandButtonsHtml(selected){
  const cur=driverFuelTypeResolved(selected);
  return `<div class="yesno driver-fuel-brand" role="group" aria-label="Марка топлива">`+
    DRIVER_FUEL_TYPES.map(t=>{ const on=t===cur; return `<button type="button" class="${on?'on':''}" data-fuel-type="${esc(t)}" aria-pressed="${on?'true':'false'}">${esc(t)}</button>`; }).join('')+
    `</div>`;
}
function driverFuelFullButtonsHtml(full){
  const yes=!!full;
  return `<div class="yesno driver-fuel-full" role="group" aria-label="До полного бака">`+
    `<button type="button" class="${yes?'on':''}" data-fuel-full="1" aria-pressed="${yes?'true':'false'}">Да, до полного</button>`+
    `<button type="button" class="${!yes?'on':''}" data-fuel-full="0" aria-pressed="${!yes?'true':'false'}">Нет</button>`+
    `</div>`;
}
function driverSelectFuelType(rootSel, scope, type){
  const value=driverFuelTypeResolved(type), d=state.draft=state.draft||{};
  if(scope==='eto') d.etoFuelType=value; else d.orderFuelType=value;
  const root=document.querySelector(rootSel);
  if(root) root.querySelectorAll('[data-fuel-type]').forEach(b=>{
    const on=b.dataset.fuelType===value;
    b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false');
  });
  state.error='';
}
function driverSelectFuelFull(rootSel, scope, full){
  const value=!!full, d=state.draft=state.draft||{};
  if(scope==='eto') d.etoFuelFull=value; else d.orderFuelFull=value;
  const root=document.querySelector(rootSel);
  if(root) root.querySelectorAll('[data-fuel-full]').forEach(b=>{
    const on=(b.dataset.fuelFull==='1')===value;
    b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false');
  });
  state.error='';
}
function wireDriverFuelTypeControls(rootSel, scope){
  const root=document.querySelector(rootSel); if(!root) return;
  root.querySelectorAll('[data-fuel-type]').forEach(b=>{ b.onclick=()=>driverSelectFuelType(rootSel,scope,b.dataset.fuelType); });
  root.querySelectorAll('[data-fuel-full]').forEach(b=>{ b.onclick=()=>driverSelectFuelFull(rootSel,scope,b.dataset.fuelFull==='1'); });
}
