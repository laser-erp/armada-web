/* Общая часть кабинета ТК (фаза 7.2, 02.11): доска допуска к рейсу — ЕТО, медосмотр, техконтроль. Пользуются логист, механик, медик.
 * Перенесено без изменений из cabinets/tk/roles/logist/blocks/eto-board/logist-eto-board.js. */
/* АРМАДА logist / eto-board — доска ЕТО и допуск смен (фаза 3 D.1) */
function etoAdmissionPill(ok, label){
  const cls=ok?'ok':'wait';
  return `<span class="eto-adm-pill ${cls}" title="${esc(label)}">${esc(label)}</span>`;
}
function renderAdminAutoClosedNightBlock(){
  if(typeof adminAutoClosedShiftsNeedingOdo!=='function') return '';
  const list=adminAutoClosedShiftsNeedingOdo();
  const flagged=typeof adminAutoClosedShiftsWithKmWithoutShift==='function'?adminAutoClosedShiftsWithKmWithoutShift():[];
  if(!list.length&&!flagged.length) return '';
  const rows=list.map(s=>{
    const day=typeof dayOnly==='function'?dayOnly(s.startedAt):'';
    return `<li class="admin-auto-close-row">
      <span>${esc(s.driverName||'Водитель')} · ${esc(s.vehiclePlate||'—')} · смена ${esc(day)}</span>
      <button type="button" class="secondary shift-fill-odo" data-shift-odo="${esc(s.id)}">дозаполнить одометр</button>
    </li>`;
  }).join('');
  const flagRows=flagged.map(s=>{
    const day=typeof dayOnly==='function'?dayOnly(s.startedAt):'';
    const km=+s.kmWithoutShift;
    return `<li class="admin-auto-close-row warn">
      <span><strong>пробег без смены: ${esc(String(km))} км</strong> · ${esc(s.driverName||'Водитель')} · ${esc(s.vehiclePlate||'—')} · смена ${esc(day)}</span>
    </li>`;
  }).join('');
  const needTitle=list.length?`<p class="admin-auto-close-title"><strong>Закрыто автоматически ночью: ${list.length}</strong></p>
    <p class="hint">Водитель не закрыл смену — одометр подставится при ЕТО на этой машине или внесите вручную.</p>
    <ul class="admin-auto-close-list">${rows}</ul>`:'';
  const flagTitle=flagged.length?`<p class="admin-auto-close-title"><strong>На разбор: пробег без смены</strong></p>
    <ul class="admin-auto-close-list">${flagRows}</ul>`:'';
  return `<section class="admin-auto-close-strip warn" aria-label="Автозакрытые смены">
    ${needTitle}
    ${flagTitle}
  </section>`;
}
function wireAdminAutoClosedShiftOdo(){
  document.querySelectorAll('#admin-list .shift-fill-odo[data-shift-odo]').forEach(btn=>{
    btn.onclick=async (e)=>{
      e.stopPropagation();
      const id=btn.dataset.shiftOdo;
      if(typeof fillShiftParkingOdometerAfterAutoClose!=='function'||typeof openShiftOdoDialog!=='function') return;
      const saved=await openShiftOdoDialog({save:v=>fillShiftParkingOdometerAfterAutoClose(id, v)});
      if(saved) renderAdmin();
    };
  });
}
function renderAdminEtoBoard(){
  const shifts=adminOpenShifts();
  const pending=shifts.filter(s=>!isEtoDone(s)).length;
  const done=shifts.filter(s=>isEtoDone(s)).length;
  const admitted=shifts.filter(s=>typeof shiftLineAdmitted==='function'&&shiftLineAdmitted(s)).length;
  const ownerWarn=(typeof isOwnerDriverCabinetActive==='function'&&isOwnerDriverCabinetActive())?shiftComplianceOwnerWarningHtml():'';
  const autoBlock=renderAdminAutoClosedNightBlock();
  const head=`<div class="board-head eto-board-head">
    <div class="board-metrics eto-metrics-row">
      <div class="m"><span>Смены</span><b>${shifts.length}</b></div>
      <div class="m"><span>ЕТО ок</span><b class="ok">${done}</b></div>
      <div class="m"><span>Допущены</span><b class="ok">${admitted}</b></div>
      <div class="m"><span>В процессе</span><b class="${pending?'warn':''}">${pending}</b></div>
    </div>
    ${ownerWarn}
  </div>`;
  if(!shifts.length){
    return `${autoBlock}${head}<div class="eto-board-empty">
      <p class="eto-empty-title">Нет открытых смен</p>
      <p class="hint">Когда водитель откроет смену в приложении, экипаж появится в списке. ЕТО нужно пройти до выезда в рейс.</p>
    </div>`;
  }
  const hubAll=typeof adminSuperUiActive==='function'&&adminSuperUiActive()&&(state.adminOwnerFilter||'all')==='all';
  const rows=shifts.map(s=>{
    const ok=isEtoDone(s);
    const step=etoStepLabel(s);
    const st=typeof shiftAdmissionStatusPills==='function'?shiftAdmissionStatusPills(s):{eto:ok,med:false,tech:false,admitted:false};
    const ph=formatPhone((()=>{ const d=findDriverRecord(s.driverName, s.ownCompanyId); return d&&d.phone?d.phone:''; })());
    const tel=ph?`<a class="eto-shift-tel" href="tel:${esc(ph)}">${esc(ph)}</a>`:'';
    const stepHint=ok?'':`<span class="eto-shift-step">${esc(step)}</span>`;
    const overdue=typeof adminShiftIsUnclosedPastDay==='function'&&adminShiftIsUnclosedPastDay(s);
    const overduePill=overdue?`<span class="eto-shift-pill overdue">не закрыта с ${esc(dayOnly(s.startedAt))}</span>`:'';
    const sid=typeof shiftSpaceId==='function'?shiftSpaceId(s):s.spaceId;
    const sp=(state.spaces||[]).find(x=>x&&x.id===sid);
    const spaceHint=hubAll&&sp?`<span class="eto-shift-space">${esc(sp.name||sp.id)}</span>`:'';
    const pills=`<div class="eto-adm-pills">
      ${etoAdmissionPill(st.eto,'ЕТО')}
      ${etoAdmissionPill(st.med,'Мед')}
      ${etoAdmissionPill(st.tech,'Тех')}
      ${etoAdmissionPill(st.admitted,'Допуск')}
    </div>`;
    // Медосмотр первым: смена «ждёт медосмотр» (без машины и ЕТО) — кнопка «Медосмотр» сразу, техконтроль — после ЕТО
    const medFirst=!ok&&s.medStatus==='pending'&&!st.med;
    // Евгений 28.10: медосмотр и техконтроль механиком — модули кабинета; кнопки — только при включённом модуле
    const medOn=typeof shiftModuleOn!=='function'||shiftModuleOn(s,'medical');
    const techOn=typeof shiftModuleOn!=='function'||shiftModuleOn(s,'mechanic');
    const acts=ok?`<div class="eto-adm-actions">
      ${medOn?`<button type="button" class="secondary" data-shift-med="${esc(s.id)}">Медосмотр</button>`:''}
      ${techOn?`<button type="button" class="secondary" data-shift-tech="${esc(s.id)}">Техконтроль (ЕТО)</button>`:''}
      ${s.waybill&&s.waybill.number?`<button type="button" class="secondary" data-waybill-print="${esc(s.id)}">ПЛ №${esc(s.waybill.number)}</button>`:''}
    </div>`:(medFirst&&medOn?`<div class="eto-adm-actions">
      <button type="button" class="secondary" data-shift-med="${esc(s.id)}">Медосмотр</button>
    </div>`:'');
    return `<article class="eto-shift-row ${st.admitted?'done':(ok?'wait':'wait')}${overdue?' overdue':''}">
      <div class="eto-shift-main">
        <h3 class="eto-shift-title">${esc(s.driverName||'Водитель')} · ${esc(s.vehiclePlate||'без авто')}</h3>
        <p class="eto-shift-meta">${spaceHint}Смена с ${esc(dateTime(s.startedAt))}${tel?` · ${tel}`:''}</p>
        ${pills}
        ${acts}
      </div>
      <div class="eto-shift-side">
        ${overduePill}
        <span class="eto-shift-pill ${st.admitted?'ok':(ok?'wait':'wait')}">${st.admitted?'Допущен на линию':(ok?'ЕТО пройден':'ЕТО не пройден')}</span>
        ${stepHint}
      </div>
    </article>`;
  }).join('');
  return `${autoBlock}${head}<div class="eto-shift-list">${rows}</div>`;
}
function wireAdminShiftAdmissionBoard(){
  const list=$('admin-list');
  if(!list) return;
  list.querySelectorAll('[data-shift-med]').forEach(btn=>{
    btn.onclick=()=>openShiftMedicalMarkDialog(btn.dataset.shiftMed);
  });
  list.querySelectorAll('[data-shift-tech]').forEach(btn=>{
    btn.onclick=()=>openShiftTechMarkDialog(btn.dataset.shiftTech);
  });
  list.querySelectorAll('[data-waybill-print]').forEach(btn=>{
    btn.onclick=()=>{
      const s=(state.shifts||[]).find(x=>x.id===btn.dataset.waybillPrint);
      if(s&&typeof openWaybillPrint==='function') openWaybillPrint(s);
    };
  });
}
function findShiftById(id){
  return (state.shifts||[]).find(s=>s.id===id)||null;
}
/* persistShiftComplianceMark → shift-line-admission.js (общий для логиста, медика, механика) */
function openShiftMedicalMarkDialog(shiftId){
  const s=findShiftById(shiftId);
  if(!s) return;
  /* Единый стиль (Вариант 1): модалка медосмотра из кабинета медика; при её отсутствии — прежние prompt/confirm. */
  if(typeof openPreTripMedicalDialog==='function'){
    openPreTripMedicalDialog(shiftId,{ onDone: ()=>{ if(typeof afterStaffComplianceRender==='function') afterStaffComplianceRender(); else if(typeof renderAdmin==='function') renderAdmin(); } });
    return;
  }
  const m=s.preTripMedical||{};
  const examiner=prompt('ФИО медработника (кто провёл осмотр):', m.examinerName||'');
  if(examiner===null) return;
  const org=prompt('Организация / медпункт:', m.organization||'');
  if(org===null) return;
  const remote=confirm('Осмотр проведён дистанционно (с применением медизделий)?');
  const user=typeof shiftComplianceCurrentUser==='function'?shiftComplianceCurrentUser():{ role:'admin', name:'Логист' };
  applyPreTripMedicalMark(s,{ examinerName:examiner, organization:org||'', remote }, user);
  persistShiftComplianceMark(s);
  if(typeof afterStaffComplianceRender==='function') afterStaffComplianceRender();
  else renderAdmin();
}
function openShiftTechMarkDialog(shiftId){
  if(typeof openShiftTechReviewDialog==='function') openShiftTechReviewDialog(shiftId);
}
