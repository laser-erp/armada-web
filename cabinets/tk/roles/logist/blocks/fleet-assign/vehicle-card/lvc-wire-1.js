/* Карточка ТС логиста (openVehicleCard из logist-fleet-vehicle-card.js): кнопки, часть 1. Разделение 7.4, пачка 27 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistVehicleCardWire1(v,vi,box,titleEl){
  show('admin-vehicle-card');
  state._vehicleCardId=v.id;
  if(state._vehicleCardFromCabinet&&typeof cabinetFrameMarkNav==='function') cabinetFrameMarkNav('fleet', {});
  wireFleetBodyTypeSearch('vc-body-type','vc-body-search');
  const vcat=typeof window!=='undefined'?window.armadaVehicleCatalog:null;
  if(vcat&&vcat.wireVehicleCatalogPicker) vcat.wireVehicleCatalogPicker(v, box);
  const frUi=typeof window!=='undefined'?window.armadaFleetRatesUi:null;
  if(frUi&&frUi.wireVehicleCard) frUi.wireVehicleCard(v, box);
  if(typeof wireVehicleCardSchedule==='function') wireVehicleCardSchedule(v, box);
  wireFleetTrailerToggles(box);
  wireVehicleCardHeightFields(v, box);
  if(typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v)&&typeof highlightFleetVehicleMissing==='function'){
    const missOpen=typeof vehicleMissingRequiredParams==='function'?vehicleMissingRequiredParams(v):[];
    if(missOpen.length) highlightFleetVehicleMissing(missOpen, fleetVehicleFieldIdsCard(), box);
  }
  $('vc-trailer')&&($('vc-trailer').onchange=()=>{
    const wrap=$('vc-trailer-plate-wrap');
    if(wrap) wrap.hidden=!$('vc-trailer').checked;
  });
  const refreshLogCheckPreview=()=>{
    const boxPrev=$('log-check-preview'); if(!boxPrev) return;
    const intervalId=(($('log-iv')||{}).value||'')||null;
    const iv=intervalId?(v.serviceIntervals||[]).find(x=>x.id===intervalId):null;
    const works=(iv&&iv.works)||[];
    if(!works.length){ boxPrev.style.display='none'; boxPrev.innerHTML=''; return; }
    boxPrev.style.display='block';
    boxPrev.innerHTML=`
      <div class="hint" style="margin:0 0 4px">Чек-лист при сохранении — под каждым пунктом как делать</div>
      <div class="svc-check" id="log-check-new">
        ${works.map((w,i)=>checklistItemHtml(w,{newIndex:i})).join('')}
      </div>
      <div class="svc-check-actions">
        <button type="button" class="secondary" id="log-check-new-all" style="width:auto;padding:6px 10px;font-size:.72rem">Отметить все</button>
        <button type="button" class="secondary" id="log-check-new-none" style="width:auto;padding:6px 10px;font-size:.72rem">Снять все</button>
      </div>`;
    $('log-check-new-all')&&($('log-check-new-all').onclick=()=>{
      boxPrev.querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=true);
    });
    $('log-check-new-none')&&($('log-check-new-none').onclick=()=>{
      boxPrev.querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=false);
    });
    const titleEl=$('log-title');
    if(titleEl && !(titleEl.value||'').trim() && iv) titleEl.value=iv.name;
    const kindEl=$('log-kind');
    if(kindEl) kindEl.value='service';
  };
  $('log-iv')&&($('log-iv').onchange=refreshLogCheckPreview);
  $('veh-card-back').onclick=()=>{ catalogTab='vehicles'; openCatalogs(); };
  $('vc-save-crew')&&($('vc-save-crew').onclick=async ()=>{
    const ids=[...document.querySelectorAll('[data-crew-drv]')].filter(x=>x.checked).map(x=>x.dataset.crewDrv).filter(Boolean);
    if(typeof setVehicleCrew==='function') setVehicleCrew(v, ids, ($('vc-crew-name')||{}).value||'');
    bumpDataEpoch('veh-crew');
    let ok=true;
    if(typeof saveVehicleCardNow==='function'){
      const r=await saveVehicleCardNow(v);
      ok=!!(r&&(r.ok||r.offline||r.local));
      if(!ok) alert(fleetApiFailureMessage(r, 'Не удалось сохранить экипаж на сервере'));
    }else persist();
    if(ok) flashCatOk('Экипаж сохранён');
    openVehicleCard(v.id);
  });
  if(typeof vehicleStsMassBind==='function') vehicleStsMassBind($('vc-sts-max'), $('vc-sts-curb'), $('vc-payload'), $('vc-sts-err'));
  if(typeof vehicleLoadMethodsBind==='function') vehicleLoadMethodsBind('vc', $('vc-body-type'), v);
  $('vc-save-head').onclick=async ()=>{
    // масса по СТС → грузоподъёмность (cabinets/shared/vehicle-sts-mass.js); ошибка — под полем
    const stsRes=typeof vehicleStsMassRead==='function'?vehicleStsMassRead($('vc-sts-max'), $('vc-sts-curb'), $('vc-payload'), $('vc-sts-err'), $('vc-axles')):{ok:true};
    if(!stsRes.ok) return;
    if(typeof vehicleStsMassApplyToVehicle==='function') vehicleStsMassApplyToVehicle(v, stsRes);
    v.makeModel=(($('vc-model')||{}).value||'').trim();
    const catSel=$('vc-catalog-model');
    if(catSel&&catSel.value) v.modelId=catSel.value.trim();
    v.catalogCorrectedByOwner=!!($('vc-catalog-manual')&&$('vc-catalog-manual').checked);
    if(v.crane) v.crane.correctedByOwner=v.catalogCorrectedByOwner;
    v.bodyTypeId=(($('vc-body-type')||{}).value||'').trim()||null;
    if(typeof vehicleLoadMethodsRead==='function'){ const lm=vehicleLoadMethodsRead('vc', v.bodyTypeId); if(lm) v.loadMethods=lm; }
    v.vin=String((($('vc-vin')||{}).value||'').trim())||null;
    v.payloadTons=numOrNull(($('vc-payload')||{}).value);
    v.bodyLengthM=numOrNull(($('vc-l')||{}).value);
    v.bodyWidthM=numOrNull(($('vc-w')||{}).value);
    v.bodyHeightM=numOrNull(($('vc-h')||{}).value);
    v.loadingFloorHeightM=numOrNull(($('vc-floor-h')||{}).value);
    const trailer=readFleetTrailerFromDom($('vc-trailer'), $('vc-trailer-plate'));
    if(!validateFleetTrailer(trailer)) return;
    v.hasTrailer=trailer.hasTrailer;
    v.trailerPlate=trailer.trailerPlate;
    v.currentOdometer=numOrNull(($('vc-odo')||{}).value);
    const cons=numOrNull(($('vc-cons')||{}).value);
    if(cons) v.consumptionPer100Km=cons;
    const draft=normalizeFleetVehicle(Object.assign({}, v));
    if(!assertFleetVehicleRequired(draft, fleetVehicleFieldIdsCard(), box)) return;
    const vehDupOk=await guardVehicleDuplicateBeforeSave(draft, { companyId:draft.companyId, excludeId:draft.id });
    if(!vehDupOk) return;
    state.vehicles[vi]=draft;
    bumpDataEpoch('veh-card-head');
    // 16.12: раньше здесь был только persist() (отложенный общий push на 2.2 с): любой пришедший в это окно
    // полный remote-payload (ответ по другой машине/смене, pull, reconcile) возвращал state.vehicles к серверной
    // копии — введённая «Погрузочная высота» терялась до PATCH. Теперь сразу entity PATCH + pending-защита.
    let savePromise=null;
    if(typeof saveVehicleCardNow==='function') savePromise=saveVehicleCardNow(draft);
    else persist();
    openVehicleCard(v.id);
    if(savePromise){
      const r=await savePromise;
      if(!(r&&(r.ok||r.offline||r.local))){
        alert(fleetApiFailureMessage(r, 'Не удалось сохранить машину на сервере'));
      }
    }
  };
  $('vc-save-docs')&&($('vc-save-docs').onclick=async ()=>{
    v.stsSeries=String((($('vc-sts-ser')||{}).value||'').trim());
    v.stsNumber=String((($('vc-sts-num')||{}).value||'').trim());
    if(typeof readVehicleDocExpiryFromDom==='function'&&typeof applyDocExpiryFieldsToVehicle==='function'){
      applyDocExpiryFieldsToVehicle(v, readVehicleDocExpiryFromDom(box));
    }
    bumpDataEpoch('veh-card-docs');
    if(typeof saveVehicleCardNow==='function'){
      const r=await saveVehicleCardNow(v);
      if(!(r&&(r.ok||r.offline||r.local))){
        alert(fleetApiFailureMessage(r, 'Не удалось сохранить документы на сервере'));
        return;
      }
    }else persist();
    flashCatOk('Документы сохранены');
  });
  $('vc-sts-photo')&&bindDocPhotoInput($('vc-sts-photo'), async data=>{
    v.stsPhoto=data;
    bumpDataEpoch('veh-sts-photo');
    if(typeof saveVehicleCardNow==='function') await saveVehicleCardNow(v); else persist();
    openVehicleCard(v.id);
  });
  $('vc-sts-clear')&&($('vc-sts-clear').onclick=async ()=>{
    v.stsPhoto=null;
    bumpDataEpoch('veh-sts-clear');
    if(typeof saveVehicleCardNow==='function') await saveVehicleCardNow(v); else persist();
    openVehicleCard(v.id);
  });
}
