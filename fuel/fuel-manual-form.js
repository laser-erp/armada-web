/* «Топливо» (/a): форма «Добавить заправку» задним числом — выбор заказа/смены, литры, цена,
   «до полного», одометр, дата; сохранение в те же поля заказа/смены, что пишет закрытие смены. */
function fuelManualEntryRows(sel){
  const list=fuelManualEntriesOf(sel&&sel.rec);
  if(!list.length) return '';
  return `<div class="dc-fm-entries"><div class="dc-sub">Ручные записи по выбранному заказу / смене</div>${list.map(x=>
    `<div class="dc-fm-entry"><span>${esc(fuelManualDayText(x.date))} · ${esc(String(x.liters))} л × ${esc(String(x.price))} ₽${x.full?' · до полного':''}${x.odometer!=null?' · одометр '+esc(String(x.odometer)):''}</span>`+
    `<button type="button" class="dc-fm-del" data-fm-del="${esc(x.id)}">Удалить</button></div>`).join('')}</div>`;
}
function fuelManualFormHtml(targets,sel){
  if(!targets.length) return `<div class="dc-card dc-fuel-form" id="fuel-add-form"><div class="dc-h">Добавить заправку</div>
    <div class="dc-sub">Нет закрытых заказов и закрытых смен без заказов — заправку можно внести после закрытия заказа.</div>
    <div class="dc-fm-actions"><button type="button" class="dc-task-action sec" id="fuel-add-cancel">Закрыть</button></div></div>`;
  const q=(FUEL_MANUAL_UI.search||'').trim().toLowerCase();
  const opts=targets.map(t=>`<option value="${esc(t.key)}"${t.key===FUEL_MANUAL_UI.target?' selected':''}${q&&t.search.indexOf(q)<0?' disabled':''} data-fm-search="${esc(t.search)}">${esc(t.label)}</option>`).join('');
  return `<div class="dc-card dc-fuel-form" id="fuel-add-form">
    <div class="dc-h">Добавить заправку</div>
    <div class="dc-sub">Задним числом: добавится к топливу выбранного заказа (или смены без заказов) — так же, как при закрытии смены.</div>
    <label class="dc-fm-row"><span>Поиск по номеру / клиенту / машине</span><input id="fuel-add-search" type="search" placeholder="№ заказа или клиент" value="${esc(FUEL_MANUAL_UI.search||'')}" /></label>
    <label class="dc-fm-row"><span>Заказ / смена</span><select id="fuel-add-target">${opts}</select></label>
    <div class="dc-fm-two">
      <label class="dc-fm-row"><span>Литры</span><input id="fuel-add-liters" inputmode="decimal" placeholder="40" value="${esc(FUEL_MANUAL_UI.liters||'')}" /></label>
      <label class="dc-fm-row"><span>Цена за литр, ₽</span><input id="fuel-add-price" inputmode="decimal" placeholder="56,5" value="${esc(FUEL_MANUAL_UI.price||'')}" /></label>
    </div>
    <div class="dc-fm-two">
      <label class="dc-fm-row"><span>До полного</span><select id="fuel-add-full"><option value="0"${!FUEL_MANUAL_UI.full?' selected':''}>Нет</option><option value="1"${FUEL_MANUAL_UI.full?' selected':''}>Да</option></select></label>
      <label class="dc-fm-row"><span>Одометр</span><input id="fuel-add-odo" inputmode="numeric" value="${esc(FUEL_MANUAL_UI.odometer||'')}" /></label>
    </div>
    <label class="dc-fm-row"><span>Дата</span><input id="fuel-add-date" type="date" value="${esc(FUEL_MANUAL_UI.date||'')}" /></label>
    <div class="dc-fm-error" id="fuel-add-error"${FUEL_MANUAL_UI.error?'':' hidden'}>${esc(FUEL_MANUAL_UI.error||'')}</div>
    <div class="dc-fm-actions"><button type="button" class="dc-task-action" id="fuel-add-save">Сохранить</button><button type="button" class="dc-task-action sec" id="fuel-add-cancel">Отмена</button></div>
    ${fuelManualEntryRows(sel)}
  </div>`;
}
function fuelManualShowError(){ const el=document.getElementById('fuel-add-error'); if(el){ el.hidden=!FUEL_MANUAL_UI.error; el.textContent=FUEL_MANUAL_UI.error||''; } }
function fuelManualBusy(b){ const s=document.getElementById('fuel-add-save'); if(s){ s.disabled=!!b; s.textContent=b?'Сохраняем…':'Сохранить'; } const d=document.getElementById('fuel-add-cancel'); if(d) d.disabled=!!b; }
function fuelManualPersistShift(target){
  if(typeof patchShiftPayload!=='function') return Promise.resolve({ok:false,error:'Нет сохранения смены'});
  return Promise.resolve().then(()=>typeof ensureArmadaApiToken==='function'?ensureArmadaApiToken({}):null).catch(()=>{}).then(()=>patchShiftPayload(target.rec,null)).then(out=>{
    const res=out&&out.res, data=out&&out.data;
    if(res&&res.ok){ if(data&&data.rev!=null) target.rec._entityRev=+data.rev; if(typeof persistLocalOnly==='function') persistLocalOnly(); return {ok:true}; }
    return {ok:false,error:(data&&(data.message||data.error))||'Не удалось сохранить смену'};
  }).catch(()=>{ return {ok:false,error:'Не удалось сохранить смену'}; });
}
async function fuelManualPersist(target){
  if(target.kind==='order'){
    if(typeof upsertOrder!=='function') return {ok:false,error:'Нет сохранения заказа'};
    try{ const r=await upsertOrder(target.rec); return (r&&r.ok)?{ok:true}:{ok:false,error:(r&&r.message)||'Не удалось сохранить заказ'}; }
    catch(_){ return {ok:false,error:'Не удалось сохранить заказ'}; }
  }
  return fuelManualPersistShift(target);
}
function fuelManualRevert(target,snap){
  fuelManualRestore(target.rec,snap);
  try{ if(typeof persistLocalOnly==='function') persistLocalOnly(); else if(typeof persist==='function') persist(); }catch(_){}
}
function fuelManualReadForm(){
  const rd=(id,k)=>{ const el=document.getElementById(id); if(el) FUEL_MANUAL_UI[k]=el.value; };
  rd('fuel-add-liters','liters'); rd('fuel-add-price','price'); rd('fuel-add-odo','odometer'); rd('fuel-add-date','date');
  const f=document.getElementById('fuel-add-full'); if(f) FUEL_MANUAL_UI.full=f.value==='1';
}
async function fuelManualSave(){
  if(FUEL_MANUAL_UI.saving) return;
  fuelManualReadForm();
  const p=fuelManualParse({liters:FUEL_MANUAL_UI.liters,price:FUEL_MANUAL_UI.price,full:FUEL_MANUAL_UI.full,odometer:FUEL_MANUAL_UI.odometer,date:FUEL_MANUAL_UI.date});
  if(!p.ok){ FUEL_MANUAL_UI.error=p.error; fuelManualShowError(); return; }
  let target=fuelManualTargets().find(t=>t.key===FUEL_MANUAL_UI.target);
  if(!target){ FUEL_MANUAL_UI.error='Выберите заказ или смену'; fuelManualShowError(); return; }
  FUEL_MANUAL_UI.saving=true; FUEL_MANUAL_UI.error=''; fuelManualBusy(true);
  try{
    if(target.kind==='order'&&typeof adminOrderIsHubProjection==='function'&&adminOrderIsHubProjection(target.rec)&&typeof armadaSuperFetchOrderFullFromApi==='function'){
      const full=await armadaSuperFetchOrderFullFromApi(target.rec.id).catch(()=>null);
      if(full) target={...target,rec:full};
    }
    const snap=fuelManualSnapshot(target.rec);
    const res=fuelManualApply(target.rec,target.kind,p);
    if(!res.ok){ FUEL_MANUAL_UI.error=res.error; fuelManualShowError(); return; }
    const saved=await fuelManualPersist(target);
    if(!saved.ok){ fuelManualRevert(target,snap); FUEL_MANUAL_UI.error=saved.error; fuelManualShowError(); return; }
    FUEL_MANUAL_UI.open=false; FUEL_MANUAL_UI.notice='Заправка добавлена'; FUEL_MANUAL_UI.error='';
    if(typeof fuelRender==='function') fuelRender();
  }catch(_){ FUEL_MANUAL_UI.error='Не удалось сохранить заправку'; fuelManualShowError(); }
  finally{ FUEL_MANUAL_UI.saving=false; fuelManualBusy(false); }
}
async function fuelManualDelete(entryId){
  if(FUEL_MANUAL_UI.saving) return;
  const target=fuelManualTargets().find(t=>t.key===FUEL_MANUAL_UI.target);
  if(!target) return;
  const e=fuelManualEntriesOf(target.rec).find(x=>x&&x.id===entryId);
  if(!e) return;
  if(typeof confirm==='function'&&!confirm(`Удалить заправку ${e.liters} л × ${e.price} ₽ от ${fuelManualDayText(e.date)}? Литры и сумма вернутся к состоянию до этой записи.`)) return;
  FUEL_MANUAL_UI.saving=true; fuelManualBusy(true);
  const snap=fuelManualSnapshot(target.rec);
  const res=fuelManualRemove(target.rec,target.kind,entryId);
  if(!res.ok){ FUEL_MANUAL_UI.error=res.error; fuelManualShowError(); FUEL_MANUAL_UI.saving=false; fuelManualBusy(false); return; }
  const saved=await fuelManualPersist(target);
  if(!saved.ok){ fuelManualRevert(target,snap); FUEL_MANUAL_UI.error=saved.error; fuelManualShowError(); }
  else{ FUEL_MANUAL_UI.error=''; FUEL_MANUAL_UI.notice='Заправка удалена'; if(typeof fuelRender==='function') fuelRender(); }
  FUEL_MANUAL_UI.saving=false; fuelManualBusy(false);
}
function fuelManualWire(slot){
  const tsel=slot.querySelector('#fuel-add-target');
  const search=slot.querySelector('#fuel-add-search');
  if(search) search.oninput=()=>{
    FUEL_MANUAL_UI.search=search.value;
    const q=search.value.trim().toLowerCase(); let first=null;
    tsel.querySelectorAll('option').forEach(opt=>{ const ok=!q||String(opt.dataset.fmSearch||'').includes(q); opt.hidden=!ok; opt.disabled=!ok; if(ok&&!first) first=opt; });
    if(tsel.selectedOptions[0]&&tsel.selectedOptions[0].disabled&&first){ tsel.value=first.value; tsel.onchange(); }
  };
  if(tsel) tsel.onchange=()=>{
    FUEL_MANUAL_UI.target=tsel.value;
    const t=fuelManualTargets().find(x=>x.key===tsel.value);
    FUEL_MANUAL_UI.odometer=t?String(fuelManualDefaultOdo(t)||''):'';
    FUEL_MANUAL_UI.date=t?fuelManualDefaultDate(t):'';
    FUEL_MANUAL_UI.error='';
    fuelManualRenderSlot();
  };
  const bind=(id,key)=>{ const el=slot.querySelector(id); if(el) el.oninput=()=>{ FUEL_MANUAL_UI[key]=el.value; }; };
  bind('#fuel-add-liters','liters'); bind('#fuel-add-price','price'); bind('#fuel-add-odo','odometer'); bind('#fuel-add-date','date');
  const full=slot.querySelector('#fuel-add-full'); if(full) full.onchange=()=>{ FUEL_MANUAL_UI.full=full.value==='1'; };
  const save=slot.querySelector('#fuel-add-save'); if(save) save.onclick=fuelManualSave;
  const cancel=slot.querySelector('#fuel-add-cancel'); if(cancel) cancel.onclick=()=>{ FUEL_MANUAL_UI.open=false; FUEL_MANUAL_UI.error=''; FUEL_MANUAL_UI.notice=''; fuelManualRenderSlot(); };
  slot.querySelectorAll('[data-fm-del]').forEach(b=>{ b.onclick=()=>fuelManualDelete(b.dataset.fmDel); });
}
function fuelManualOpen(){
  const targets=fuelManualTargets();
  FUEL_MANUAL_UI.open=true; FUEL_MANUAL_UI.search=''; FUEL_MANUAL_UI.liters=''; FUEL_MANUAL_UI.price=''; FUEL_MANUAL_UI.full=false;
  FUEL_MANUAL_UI.error=''; FUEL_MANUAL_UI.notice='';
  FUEL_MANUAL_UI.target=targets[0]?targets[0].key:'';
  FUEL_MANUAL_UI.odometer=targets[0]?String(fuelManualDefaultOdo(targets[0])||''):'';
  FUEL_MANUAL_UI.date=targets[0]?fuelManualDefaultDate(targets[0]):'';
  fuelManualRenderSlot();
}
function fuelManualRenderSlot(){
  const slot=document.getElementById('fuel-add-slot'); if(!slot) return;
  if(typeof state==='undefined'||!state) return;
  if(!FUEL_MANUAL_UI.open){
    slot.innerHTML=`<div class="dc-fuel-add"><button type="button" class="dc-chip" id="fuel-add-open">+ Добавить заправку</button>${FUEL_MANUAL_UI.notice?`<span class="dc-fm-notice">${esc(FUEL_MANUAL_UI.notice)}</span>`:''}</div>`;
    const b=slot.querySelector('#fuel-add-open'); if(b) b.onclick=fuelManualOpen;
    return;
  }
  const targets=fuelManualTargets();
  if(!targets.some(t=>t.key===FUEL_MANUAL_UI.target)){
    FUEL_MANUAL_UI.target=targets[0]?targets[0].key:'';
    FUEL_MANUAL_UI.odometer=targets[0]?String(fuelManualDefaultOdo(targets[0])||''):'';
    FUEL_MANUAL_UI.date=targets[0]?fuelManualDefaultDate(targets[0]):'';
  }
  slot.innerHTML=fuelManualFormHtml(targets,targets.find(t=>t.key===FUEL_MANUAL_UI.target)||null);
  fuelManualWire(slot);
}
