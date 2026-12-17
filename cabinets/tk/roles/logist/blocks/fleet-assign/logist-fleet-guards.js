/* Парк: проверки дублей и обязательных полей, сохранение строки авто — перенесено из admin.js без изменений, фаза 7.4. */
async function confirmCatalogDuplicateWarn(title, message){
  if(typeof armadaConfirm==='function'){
    return await armadaConfirm({ title, message, okLabel:'Да, другой', cancelLabel:'Отмена' });
  }
  return confirm(message);
}
async function armadaConfirmFleet(opts){
  if(typeof armadaConfirm==='function') return await armadaConfirm(opts);
  const msg=[opts.title, opts.message].filter(Boolean).join('\n\n');
  return confirm(msg || 'Подтвердите действие');
}
async function armadaAlertFleet(opts){
  if(typeof armadaAlert==='function'){ await armadaAlert(opts); return; }
  alert([opts.title, opts.message].filter(Boolean).join('\n\n'));
}
async function guardDriverDuplicateBeforeSave(candidate, opts){
  if(typeof assessDriverDuplicateInCompany!=='function') return true;
  const r=assessDriverDuplicateInCompany(candidate, opts);
  if(r.level==='none') return true;
  if(r.level==='block'){
    const m=r.match||{};
    const msg=`Водитель с таким номером ВУ уже есть: ${m.name||'—'}. Откройте существующую карточку.`;
    if(m.id&&typeof openDriverCard==='function'){
      const go=typeof armadaConfirm==='function'
        ?await armadaConfirm({ title:'Тот же водитель', message:msg, okLabel:'Открыть карточку', cancelLabel:'Отмена' })
        :confirm(msg);
      if(go) openDriverCard(m.id);
    } else alert(msg);
    return false;
  }
  const m=r.match||{};
  let msg='Похоже на дубль. Это другой человек?';
  if(r.reason==='phone') msg=`Телефон уже у водителя «${m.name||'—'}». Это другой человек?`;
  if(r.reason==='name_birth') msg=`Те же ФИО и дата рождения, что у «${m.name||'—'}». Это другой человек?`;
  return await confirmCatalogDuplicateWarn('Похоже на дубль', msg);
}
async function guardCustomerDuplicateBeforeSave(candidate, opts){
  if(typeof assessCustomerDuplicateInSpace!=='function') return true;
  const r=assessCustomerDuplicateInSpace(candidate, opts);
  if(r.level==='none') return true;
  if(r.level==='block'){
    const m=r.match||{};
    alert(`Контрагент с таким ИНН уже в справочнике: ${m.name||'—'}`);
    return false;
  }
  const m=r.match||{};
  const msg=`Похоже на дубль заказчика «${m.name||'—'}» (телефон и название). Это другая организация?`;
  return await confirmCatalogDuplicateWarn('Похоже на дубль', msg);
}
async function guardVehicleDuplicateBeforeSave(candidate, opts){
  if(typeof assessVehicleDuplicateInCompany!=='function') return true;
  const r=assessVehicleDuplicateInCompany(candidate, opts);
  if(r.level==='none') return true;
  const m=r.match||{};
  if(r.reason==='vin'){ alert(`VIN уже у машины ${m.plate||'—'}`); return false; }
  alert(`Такой госномер уже есть в этой фирме${m.plate?` (${m.plate})`:''}`);
  return false;
}
function clearFleetVehicleFieldHighlight(root){
  (root||document).querySelectorAll('.field-invalid').forEach(el=>el.classList.remove('field-invalid'));
}
function highlightFleetVehicleMissing(missing, fieldMap, root){
  clearFleetVehicleFieldHighlight(root);
  const scope=root||document;
  (missing||[]).forEach(label=>{
    const key=FLEET_REQUIRED_LABEL_TO_KEY[label];
    const ref=key&&fieldMap&&fieldMap[key];
    let el=null;
    if(ref){
      if(String(ref).charAt(0)==='['||String(ref).charAt(0)==='.') el=scope.querySelector(ref);
      else el=$(ref);
    }
    if(el) el.classList.add('field-invalid');
  });
}
function fleetVehicleFieldIdsCompany(i){
  const bt=(document.querySelector(`[data-vbody="${i}"]`)||{}).value||'';
  const map={
    plate:`[data-vp="${i}"]`,
    bodyTypeId:`[data-vbody="${i}"]`,
    payloadTons:`[data-vpay="${i}"]`,
    bodyLengthM:`[data-vl="${i}"]`,
    bodyWidthM:`[data-vw="${i}"]`,
    bodyHeightM:`[data-vh="${i}"]`
  };
  if(fleetVehicleHeightUiMode(bt)==='open') map.loadingFloorHeightM=`[data-vfloor="${i}"]`;
  return map;
}
function assertFleetVehicleRequired(v, fieldMap, root){
  const miss=typeof vehicleMissingRequiredParams==='function'?vehicleMissingRequiredParams(v):[];
  if(!miss.length) return true;
  const msg=typeof vehicleRequiredParamsMessage==='function'?vehicleRequiredParamsMessage(miss):('Заполните: '+miss.join(', '));
  highlightFleetVehicleMissing(miss, fieldMap, root);
  alert(msg);
  return false;
}
function flashOwnVehAddError(message, isErr){
  const el=$('own-veh-add-err');
  if(!el){
    if(isErr&&message) alert(message);
    return;
  }
  const text=String(message||'').trim();
  if(!text){
    el.hidden=true;
    el.textContent='';
    el.classList.remove('is-err');
    return;
  }
  el.hidden=false;
  el.textContent=text;
  el.classList.toggle('is-err', !!isErr);
}
function fleetApiFailureMessage(res, fallback){
  if(!res) return fallback||'Не удалось сохранить на сервере';
  if(res.message) return String(res.message);
  if(res.err==='vehicle_params_required') return 'Заполните обязательные поля машины (тип кузова, тоннаж, размеры).';
  return fallback||String(res.err||'Не удалось сохранить на сервере');
}
/** 16.12 (Евгений: «Погрузочная высота не сохраняется»): сохранить машину из карточки ТС сразу в entity API
 *  и пометить локальную правку pending, чтобы пришедший в это время полный remote-payload (ответ по другой
 *  машине/смене, pull, reconcile) не затёр её до подтверждения PATCH. Возвращает {ok, ...} как API-хелперы. */
async function saveVehicleCardNow(v){
  if(!v||!v.id) return { ok:false, err:'no_vehicle' };
  if(typeof markLocalVehiclePending==='function') markLocalVehiclePending(v.id);
  if(typeof persistAdminFleetEntityImmediate==='function'){
    try{
      return await persistAdminFleetEntityImmediate('vehicle', v.id);
    }catch(err){
      return { ok:false, err:'fleet_save_failed', message:String(err&&err.message||err) };
    }
  }
  if(typeof persist==='function') persist();
  return { ok:true, local:true };
}
function readFleetVehicleRowFromDom(i, prev){
  const v=prev||((state.vehicles||[])[i]);
  if(!v) return null;
  let cons=+(String((($('veh-'+i)||{}).value||'')).replace(',','.'));
  if(!(cons>0)) cons=(+v.consumptionPer100Km>0)?+v.consumptionPer100Km:20;
  const trailer=readFleetTrailerFromDom(
    document.getElementById('veh-trailer-'+i),
    document.getElementById('veh-trailer-plate-'+i)
  );
  if(!validateFleetTrailer(trailer)) return null;
  // 16.12: «Погрузочная высота» в инлайн-строке (если поле отрисовано) — читаем; если поля нет, значение из prev не теряем.
  const floorEl=document.getElementById('veh-floor-'+i);
  const floorPart=floorEl?{loadingFloorHeightM:numOrNull(floorEl.value)}:{};
  return normalizeFleetVehicle(Object.assign({}, v, {
    consumptionPer100Km:cons,
    bodyTypeId:(($('veh-body-'+i)||{}).value||'').trim()||null,
    payloadTons:numOrNull(($('veh-pay-'+i)||{}).value),
    hasTrailer:trailer.hasTrailer,
    trailerPlate:trailer.trailerPlate,
    bodyLengthM:numOrNull(($('veh-l-'+i)||{}).value),
    bodyWidthM:numOrNull(($('veh-w-'+i)||{}).value),
    bodyHeightM:numOrNull(($('veh-h-'+i)||{}).value)
  }, floorPart));
}
async function saveFleetVehicleRow(i){
  const updated=readFleetVehicleRowFromDom(i);
  if(!updated) return false;
  if(!assertFleetVehicleRequired(updated, fleetVehicleFieldIdsCatalog(i), $('catalogs-form'))) return false;
  state.vehicles[i]=updated;
  bumpDataEpoch('save-vehicle');
  if(typeof saveVehicleCardNow==='function'){
    const r=await saveVehicleCardNow(updated);
    if(!(r&&(r.ok||r.offline||r.local))){
      alert(fleetApiFailureMessage(r, 'Не удалось сохранить машину на сервере'));
      return false;
    }
  } else persist();
  flashCatOk();
  openCatalogs();
  return true;
}
