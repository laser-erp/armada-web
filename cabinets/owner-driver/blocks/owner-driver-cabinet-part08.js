/* АРМАДА owner-driver-cabinet — блок 08 */
function ownerDriverWireVehicleSpecsForm(vi){
  const wireOdVehHeight=()=>{
    const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
    const bt=(($('od-veh-body')||{}).value||'').trim();
    const open=bh&&bh.fleetBodyHeightMode?bh.fleetBodyHeightMode(bt)==='open':false;
    const dims=bh&&bh.fleetVehicleBodyDimLabels?bh.fleetVehicleBodyDimLabels(bt):null;
    const lLbl=$('od-veh-l-label');
    const wLbl=$('od-veh-w-label');
    const hLbl=$('od-veh-h-label');
    if(dims){
      if(lLbl) lLbl.textContent=dims.lengthM;
      if(wLbl) wLbl.textContent=dims.widthM;
      if(hLbl) hLbl.textContent=dims.heightM;
    }else if(hLbl&&bh&&bh.fleetVehicleBodyHeightLabel) hLbl.textContent=bh.fleetVehicleBodyHeightLabel(bt);
    const floorWrap=$('od-veh-floor-wrap');
    if(floorWrap) floorWrap.hidden=!open;
    const floorLbl=$('od-veh-floor-label');
    if(floorLbl&&bh&&bh.FLEET_LOADING_FLOOR_LABEL) floorLbl.textContent=bh.FLEET_LOADING_FLOOR_LABEL;
  };
  $('od-veh-body')&&($('od-veh-body').onchange=wireOdVehHeight);
  $('od-veh-plate')&&($('od-veh-plate').onblur=function(){
    const api=typeof armadaPlateRu!=='undefined'?armadaPlateRu:null;
    if(!api||typeof api.parseRuPlateInput!=='function') return;
    const pr=api.parseRuPlateInput(this.value, {label:'Госномер'});
    if(pr.ok&&pr.plate) this.value=pr.plate;
  });
  wireOdVehHeight();
  if(typeof vehicleStsMassBind==='function') vehicleStsMassBind($('od-veh-sts-max'), $('od-veh-sts-curb'), $('od-veh-pay'), $('od-veh-sts-err'), $('od-veh-axles'));
  if(typeof vehicleLoadMethodsBind==='function') vehicleLoadMethodsBind('od-veh', $('od-veh-body'), vi>=0?state.vehicles[vi]:null);
  $('od-veh-save')&&($('od-veh-save').onclick=()=>ownerDriverSaveVehicleSpecs(vi));
}

function ownerDriverHomeAddVehicleBlockHtml(){
  return `<div class="owner-driver-checklist" id="od-add-vehicle-checklist">
    <p class="hint" style="margin-bottom:8px"><strong>Добавьте машину</strong> — укажите госномер, тип кузова и габариты, чтобы подбирать заявки.</p>
    ${ownerDriverVehicleSpecsFormHtml(null, -1)}
  </div>`;
}

function ownerDriverSaveVehicleSpecs(vi){
  const root=$('od-veh-specs');
  // БАГИ №170: пока не пришли space и «наша фирма» (начальная синхронизация не завершена), машину не сохраняем —
  // иначе она уходит с companyId=null, пропадает из парка и затирается ответом сервера
  // БАГИ №177: раньше — окно «подождите и нажмите ещё раз», нажатие пропадало; теперь ждём данные и сохраняем сами
  if(!ownerDriverOwnCompany()||!ownerDriverSpaceId()){
    ownerDriverWaitCabinetData($('od-veh-save'), ()=>ownerDriverSaveVehicleSpecs(vi));
    return;
  }
  const existing=vi>=0?state.vehicles[vi]:null;
  const plate=String(($('od-veh-plate')||{}).value||'').trim();
  const bodyTypeId=String(($('od-veh-body')||{}).value||'').trim()||null;
  // масса по СТС → грузоподъёмность (cabinets/shared/vehicle-sts-mass.js); ошибка — под полем
  const stsRes=typeof vehicleStsMassRead==='function'?vehicleStsMassRead($('od-veh-sts-max'), $('od-veh-sts-curb'), $('od-veh-pay'), $('od-veh-sts-err'), $('od-veh-axles')):{ok:true};
  if(!stsRes.ok) return;
  const payloadTons=typeof numOrNull==='function'?numOrNull(($('od-veh-pay')||{}).value):null;
  const bodyLengthM=typeof numOrNull==='function'?numOrNull(($('od-veh-l')||{}).value):null;
  const bodyWidthM=typeof numOrNull==='function'?numOrNull(($('od-veh-w')||{}).value):null;
  const bodyHeightM=typeof numOrNull==='function'?numOrNull(($('od-veh-h')||{}).value):null;
  const loadingFloorHeightM=typeof numOrNull==='function'?numOrNull(($('od-veh-floor')||{}).value):null;
  let plateNorm=plate;
  const plateApi=typeof armadaPlateRu!=='undefined'?armadaPlateRu:null;
  if(plateApi&&typeof plateApi.parseRuPlateInput==='function'){
    const pr=plateApi.parseRuPlateInput(plate, {label:'Госномер'});
    if(!pr.ok){ alert(pr.message); return; }
    plateNorm=pr.plate;
    if($('od-veh-plate')) $('od-veh-plate').value=plateNorm;
  }
  const odLoadMethods=(typeof vehicleLoadMethodsRead==='function'?vehicleLoadMethodsRead('od-veh', bodyTypeId):null)||[];
  const co=ownerDriverOwnCompany();
  const sid=ownerDriverSpaceId();
  const base=existing||{
    id:typeof uuid==='function'?uuid():String(Date.now()),
    companyId:co?co.id:null,
    spaceId:sid||null,
    companyName:co?co.name:null,
    consumptionPer100Km:20,
  };
  const draft=typeof normalizeFleetVehicle==='function'
    ?normalizeFleetVehicle(Object.assign({}, base, ownerDriverVehicleIdFieldsRead(), {plate:plateNorm, bodyTypeId, payloadTons, stsMaxMassKg:stsRes.stsMaxMassKg??null, stsCurbMassKg:stsRes.stsCurbMassKg??null, axles:stsRes.axles??null, loadMethods:odLoadMethods, bodyLengthM, bodyWidthM, bodyHeightM, loadingFloorHeightM}))
    :Object.assign({}, base, ownerDriverVehicleIdFieldsRead(), {plate:plateNorm, bodyTypeId, payloadTons, stsMaxMassKg:stsRes.stsMaxMassKg??null, stsCurbMassKg:stsRes.stsCurbMassKg??null, axles:stsRes.axles??null, loadMethods:odLoadMethods, bodyLengthM, bodyWidthM, bodyHeightM, loadingFloorHeightM});
  if(!draft){ alert('Укажите госномер'); return; }
  const miss=typeof vehicleMissingRequiredParams==='function'?vehicleMissingRequiredParams(draft):[];
  if(miss.length){
    ownerDriverHighlightVehicleFields(miss, root);
    alert(typeof vehicleRequiredParamsMessage==='function'?vehicleRequiredParamsMessage(miss):('Заполните: '+miss.join(', ')));
    return;
  }
  if(vi<0){
    const ent=ownerDriverEntitlementsForSession();
    const fleetN=ownerDriverFleetVehicles().length;
    if(ent.maxVehicles!=null&&fleetN>=ent.maxVehicles){
      alert('Достигнут лимит машин по тарифу ('+ent.maxVehicles+').');
      return;
    }
    // №180: такой госномер уже есть в парке — новую машину не заводим, открываем существующую
    const pk=ownerDriverPlateKey(draft.plate);
    const same=pk?ownerDriverFleetVehicles().find(v=>ownerDriverPlateKey(v.plate)===pk):null;
    if(same){
      alert(`Машина ${same.plate} уже есть в вашем парке — откройте её карточку во вкладке «Машина».`);
      return;
    }
    if(!state.vehicles) state.vehicles=[];
    state.vehicles.push(draft);
    ownerDriverLinkVehicleToSessionDriver(draft.id);
  }else state.vehicles[vi]=draft;
  if(typeof markLocalVehiclePending==='function') markLocalVehiclePending(draft.id); // до ухода на сервер не затираем ответом sync (БАГИ №170)
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-veh-spec');
  if(typeof persist==='function') persist();
  if(typeof renderOwnerDriverVehicle==='function') renderOwnerDriverVehicle();
  else if(typeof renderOwnerDriverHome==='function') renderOwnerDriverHome();
}

function ownerDriverMaintenanceLogHtml(v){
  const logs=[...(v.maintenanceLogs||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)));
  if(!logs.length) return '<p class="hint">Записей ТО/ремонта пока нет.</p>';
  const fmtN=typeof fmt==='function'?fmt:x=>String(x);
  const kl=typeof kindLabel==='function'?kindLabel:k=>k;
  return logs.map(l=>{
    const mats=(l.materials||[]).map(m=>`${m.name}${m.qty&&m.qty!==1?' ×'+m.qty:''}`).join('; ');
    return `<div class="owner-driver-svc-log" data-log="${esc(l.id)}">
      <div class="owner-driver-svc-log-head"><b>${esc(kl(l.kind))}: ${esc(l.title)}</b>
        <button type="button" class="icon-btn danger od-del-log" data-log-id="${esc(l.id)}" title="Удалить">×</button></div>
      <div class="meta">${esc(l.date)}${l.odometer!=null?' · одометр '+fmtN(l.odometer):''}</div>
      <div class="meta">Итого ${fmtN(l.total)} ₽</div>
      ${mats?`<div class="meta">${esc(mats)}</div>`:''}
    </div>`;
  }).join('');
}


/* БАГИ №177: данные кабинета (space и «наша фирма») ещё не пришли — ждём до 20 с и выполняем действие сами.
   Введённое в форму запоминаем и возвращаем: при приходе данных экран может перерисоваться. */
function ownerDriverWaitCabinetData(btn, run){
  if(btn&&btn.dataset.odWaiting==='1') return;
  const form=$('od-veh-specs')||document;
  const saved=[...form.querySelectorAll('input[id],select[id],textarea[id]')].map(el=>({id:el.id, v:el.value, c:el.checked}));
  const methods=[...form.querySelectorAll('input[data-load-method]')].map(el=>({m:el.getAttribute('data-load-method'), c:el.checked}));
  const label=btn?btn.textContent:'';
  if(btn){ btn.dataset.odWaiting='1'; btn.disabled=true; btn.textContent='Загружаю данные кабинета…'; }
  const started=Date.now();
  const done=()=>{
    const b=$('od-veh-save')||btn;
    if(b){ b.disabled=false; if(b.dataset.odWaiting==='1') b.textContent=label; delete b.dataset.odWaiting; }
  };
  const tick=()=>{
    if(ownerDriverOwnCompany()&&ownerDriverSpaceId()){
      // данные пришли и экран перерисовался без формы (машина уже есть в парке) — не сохраняем «в пустоту»
      if(!$('od-veh-plate')){
        done();
        alert('Данные кабинета загрузились, экран обновился. Проверьте машину во вкладке «Машина» и при необходимости сохраните ещё раз.');
        return;
      }
      saved.forEach(s=>{ const el=$(s.id); if(!el) return; if(el.type==='checkbox'||el.type==='radio') el.checked=s.c; else el.value=s.v; });
      const f2=$('od-veh-specs')||document;
      methods.forEach(x=>{ const el=f2.querySelector(`input[data-load-method="${x.m}"]`); if(el) el.checked=x.c; });
      done(); run(); return;
    }
    if(Date.now()-started>20000){
      done();
      alert('Не удалось загрузить данные кабинета за 20 секунд. Проверьте интернет, обновите страницу (F5) и сохраните машину ещё раз.');
      return;
    }
    setTimeout(tick, 500);
  };
  setTimeout(tick, 500);
}

/** №180: ключ госномера — без пробелов, верхний регистр, латинские двойники → кириллица (как на сервере, plate-guard.mjs). */
function ownerDriverPlateKey(p){
  const lat={A:'А',B:'В',E:'Е',K:'К',M:'М',H:'Н',O:'О',P:'Р',C:'С',T:'Т',Y:'У',X:'Х'};
  return [...String(p||'').toUpperCase().replace(/[\s\-_.]/g,'')].map(ch=>lat[ch]||ch).join('');
}
