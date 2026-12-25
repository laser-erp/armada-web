/* Карточка ТС: график работы — строка-сводка в секции + отдельная узкая модалка.
   Сохранение и id полей остаются прежними (fru-wire-vehicle-card / scheduleTabHtml). */
function vccScheduleDayKey(row){
  if(!row || (!row.start && !row.end)) return 'выходной';
  return String(row.start||'')+'–'+String(row.end||'');
}
function vccScheduleSummaryText(v){
  const s=(v&&v.schedule)||(typeof FR!=='undefined'&&FR.defaultSchedule?FR.defaultSchedule():{});
  const tpl=s.template||{};
  const days=[['monday','Пн'],['tuesday','Вт'],['wednesday','Ср'],['thursday','Чт'],['friday','Пт'],['saturday','Сб'],['sunday','Вс']];
  const parts=[];
  let i=0;
  while(i<days.length){
    const key=vccScheduleDayKey(tpl[days[i][0]]);
    let j=i+1;
    while(j<days.length && vccScheduleDayKey(tpl[days[j][0]])===key) j++;
    const label=j-i>1?days[i][1]+'–'+days[j-1][1]:days[i][1];
    parts.push(label+' '+key);
    i=j;
  }
  const ex=(s.exceptions||[]).length;
  return 'График работы: '+parts.join(' · ')+(ex?' · исключения: '+ex:'');
}
function vccScheduleEditorHtml(v){
  const s=(v&&v.schedule)||(typeof FR!=='undefined'&&FR.defaultSchedule?FR.defaultSchedule():{});
  const tpl=s.template||{};
  const days=[['monday','Пн'],['tuesday','Вт'],['wednesday','Ср'],['thursday','Чт'],['friday','Пт'],['saturday','Сб'],['sunday','Вс']];
  const dayRows=days.map(([d,ru])=>{
    const row=tpl[d];
    if(!row) return `<div class="vc-sched-row vc-sched-off"><b>${ru}</b><span>выходной</span></div>`;
    return `<label class="vc-sched-row"><b>${ru}</b><input data-sched-day="${d}-start" inputmode="numeric" value="${row.start||''}" placeholder="08:00"/><span>—</span><input data-sched-day="${d}-end" inputmode="numeric" value="${row.end||''}" placeholder="20:00"/></label>`;
  }).join('');
  const ex=(s.exceptions||[]).map((e,i)=>
    `<div class="vcc-sched-ex-row"><span>${fruEsc(e.date)} · ${fruEsc(e.type)}${e.reason?' — '+fruEsc(e.reason):''}</span><button type="button" data-del-ex="${i}" class="icon-btn danger" title="Удалить">×</button></div>`
  ).join('');
  return `<div class="vc-sched-grid">${dayRows}</div>
    <div class="vcc-sched-ex"><h4>Исключения</h4><div id="vr-ex-list">${ex||'<div class="hint">Нет исключений</div>'}</div></div>
    <div class="vcc-sched-actions">
      <button type="button" class="primary" id="vr-sched-save">Сохранить график</button>
      <button type="button" class="secondary" id="vr-sched-cancel">Отмена</button>
      <button type="button" class="secondary" id="vr-sched-apply">Применить к другим машинам фирмы</button>
    </div>`;
}
function vccScheduleHtml(v){
  if(typeof FR==='undefined'||!FR.defaultSchedule) return '';
  const line=vccScheduleSummaryText(v);
  return `<div class="vcc-sched-wrap">
      <div class="vcc-sched-summary">
        <span class="vcc-sched-line" title="${fruEsc(line)}">${fruEsc(line)}</span>
        <button type="button" class="secondary vcc-sched-edit" id="vr-sched-edit">Изменить</button>
      </div>
    </div>
    <div class="vcc-sched-modal" id="vr-sched-modal" hidden>
      <div class="vcc-sched-overlay" id="vr-sched-overlay"></div>
      <div class="vcc-sched-dialog" role="dialog" aria-modal="true" aria-labelledby="vr-sched-title">
        <div class="vcc-sched-dialog-head">
          <h3 id="vr-sched-title">График работы${v&&v.plate?' — '+esc(v.plate):''}</h3>
          <button type="button" class="vcc-sched-x" id="vr-sched-close" aria-label="Закрыть" title="Закрыть">×</button>
        </div>
        <div class="vcc-sched-dialog-body">${vccScheduleEditorHtml(v)}</div>
      </div>
    </div>`;
}
function wireVehicleCardSchedule(v, root){
  const box=root||document;
  const modal=box.querySelector('#vr-sched-modal');
  const edit=box.querySelector('#vr-sched-edit');
  const close=box.querySelector('#vr-sched-close');
  const cancel=box.querySelector('#vr-sched-cancel');
  const overlay=box.querySelector('#vr-sched-overlay');
  const resetInputs=()=>{
    if(!modal) return;
    const s=(v&&v.schedule)||(typeof FR!=='undefined'&&FR.defaultSchedule?FR.defaultSchedule():{});
    const tpl=s.template||{};
    ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].forEach(d=>{
      const row=tpl[d];
      const st=modal.querySelector(`[data-sched-day="${d}-start"]`);
      const en=modal.querySelector(`[data-sched-day="${d}-end"]`);
      if(st) st.value=row?row.start||'':'';
      if(en) en.value=row?row.end||'':'';
    });
  };
  const closeModal=()=>{
    if(modal){ modal.hidden=true; resetInputs(); }
  };
  if(edit&&modal) edit.onclick=()=>{
    modal.hidden=false;
    const first=modal.querySelector('input:not([disabled])');
    if(first) first.focus();
  };
  if(close) close.onclick=closeModal;
  if(cancel) cancel.onclick=closeModal;
  if(overlay) overlay.onclick=closeModal;
}
