/* «Справочники»: добавление своего авто и водителя (кнопки own-veh-add / own-drv-add) — вынесено из openCatalogs (admin.js), фаза 7.4.
   Из внешних переменных openCatalogs нужна только fleetCo — параметр. */
function catalogWireFleetAdd(fleetCo){
  const ownVehBox=$('own-veh-add-box');
  const vcatAdd=typeof window!=='undefined'?window.armadaVehicleCatalog:null;
  if(ownVehBox&&vcatAdd&&vcatAdd.wireOwnVehicleAddForm){
    vcatAdd.wireOwnVehicleAddForm(ownVehBox).catch(err=>console.warn('own-veh-catalog', err));
    wireOwnVehicleAddHeightFields();
  }
  if(typeof vehicleStsMassBind==='function') vehicleStsMassBind($('own-veh-sts-max'), $('own-veh-sts-curb'), $('own-veh-pay'), $('own-veh-sts-err'));
  $('own-veh-add')&&($('own-veh-add').onclick=async ()=>{
    flashOwnVehAddError('');
    if(!currentAdmin){ alert('Войдите как администратор'); return; }
    const g=await billingGuardCurrentAdminWithServer('add_vehicle');
    if(!g.ok){ alert(g.message); return; }
    let plate=(($('own-veh-plate')||{}).value||'').trim();
    let cons=+((($('own-veh-cons')||{}).value||'').replace(',','.'));
    if(!plate){ alert('Укажите госномер'); return; }
    const pr=parseRuPlateFromForm(plate, 'Госномер');
    if(!pr.ok){ alert(pr.message); return; }
    plate=pr.plate;
    if($('own-veh-plate')) $('own-veh-plate').value=plate;
    if(!(cons>0)) cons=20;
    const owner=resolveAdminOwner(currentAdmin.id);
    if(!owner.companyId&&!fleetCo){ alert('Выберите компанию с парком'); return; }
    const companyId=(fleetCo&&fleetCo.id)||owner.companyId;
    const companyName=(fleetCo&&fleetCo.name)||owner.companyName;
    const fleetSpace=(fleetCo&&fleetCo.spaceId)||owner.spaceId;
    // масса по СТС → грузоподъёмность (cabinets/shared/vehicle-sts-mass.js); ошибка — под полем
    const stsRes=typeof vehicleStsMassRead==='function'?vehicleStsMassRead($('own-veh-sts-max'), $('own-veh-sts-curb'), $('own-veh-pay'), $('own-veh-sts-err'), $('own-veh-axles')):{ok:true};
    if(!stsRes.ok) return;
    const payloadTons=numOrNull(($('own-veh-pay')||{}).value);
    const bodyTypeId=(($('own-veh-body')||{}).value||'').trim()||null;
    const trailer=readFleetTrailerFromDom($('own-veh-trailer'), $('own-veh-trailer-plate'));
    const bodyLengthM=numOrNull(($('own-veh-l')||{}).value);
    const bodyWidthM=numOrNull(($('own-veh-w')||{}).value);
    const bodyHeightM=numOrNull(($('own-veh-h')||{}).value);
    const loadingFloorHeightM=numOrNull(($('own-veh-floor')||{}).value);
    const modelCode=(($('own-veh-model-code')||{}).value||'').trim();
    let draft={plate, consumptionPer100Km:cons, payloadTons, bodyTypeId, hasTrailer:trailer.hasTrailer, trailerPlate:trailer.trailerPlate, bodyLengthM, bodyWidthM, bodyHeightM, loadingFloorHeightM, makeModel:''};
    const catalogDraft=ownVehBox&&ownVehBox._ownVehCatalogDraft?ownVehBox._ownVehCatalogDraft():null;
    if(catalogDraft&&catalogDraft.buildVehicle) draft=catalogDraft.buildVehicle(draft);
    else if(modelCode) draft.modelId=modelCode;
    if(typeof vehicleStsMassApplyToVehicle==='function') vehicleStsMassApplyToVehicle(draft, stsRes);
    const hasCatalog=modelCode||draft.modelId;
    const manualOk=catalogDraft&&(catalogDraft.manual||catalogDraft.customMode);
    if(!hasCatalog&&!manualOk){
      const filled=bodyTypeId&&payloadTons&&bodyLengthM&&bodyWidthM&&bodyHeightM;
      if(!filled){
        alert('Выберите модель из справочника или включите ручной ввод / свою модель');
        return;
      }
    }
    if(!assertFleetVehicleRequired(draft, fleetVehicleFieldIdsAdd(), $('catalogs-form'))) return;
    if(!validateFleetTrailer(trailer)) return;
    const vehNorm=normalizeFleetVehicle(Object.assign({}, draft, {
      spaceId:fleetSpace, companyId, companyName,
      serviceIntervals:[], maintenanceLogs:[]
    }));
    const vehDupOk=await guardVehicleDuplicateBeforeSave(vehNorm, { companyId });
    if(!vehDupOk) return;
    state.vehicles.push(vehNorm);
    // 16.12: новая машина не должна потеряться, пока идёт PATCH (полный remote-payload в это время её не знает).
    if(typeof markLocalVehiclePending==='function') markLocalVehiclePending(vehNorm.id);
    bumpDataEpoch('add-vehicle');
    persistLocalOnly();
    const addBtn=$('own-veh-add');
    if(addBtn){ addBtn.disabled=true; }
    let savedOk=true;
    if(typeof persistAdminFleetEntityImmediate==='function'){
      const saveRes=await persistAdminFleetEntityImmediate('vehicle', vehNorm.id);
      savedOk=!!(saveRes&&saveRes.ok);
      if(!savedOk){
        const msg=fleetApiFailureMessage(saveRes, 'Сервер не принял машину — проверьте тип кузова и размеры');
        flashOwnVehAddError(msg, true);
        highlightFleetVehicleMissing(['тип кузова'], fleetVehicleFieldIdsAdd(), $('catalogs-form'));
        if(addBtn) addBtn.disabled=false;
        return;
      }
    }else{
      persist();
    }
    if(addBtn) addBtn.disabled=false;
    fleetVehAddFormOpen=false;
    openCatalogs();
    if(savedOk) flashCatOk();
  });
  document.querySelectorAll('[data-open-drv]').forEach(b=>b.onclick=()=>openDriverCard(b.dataset.openDrv));
  $('own-drv-add')&&($('own-drv-add').onclick=async ()=>{
    if(!currentAdmin){ alert('Войдите как администратор'); return; }
    const g=await billingGuardCurrentAdminWithServer('add_driver');
    if(!g.ok){ alert(g.message); return; }
    const name=(($('own-drv-name')||{}).value||'').trim();
    let pct=+((($('own-drv-pct')||{}).value||'').replace(',','.'));
    const phone=formatPhone((($('own-drv-phone')||{}).value||'').trim());
    let pin=(($('own-drv-pin')||{}).value||'').trim();
    const exchangeEnabled=!!(($('own-drv-ex')||{}).checked);
    if(!name){ alert('Укажите ФИО водителя'); return; }
    if(!phone){ alert('Укажите телефон — по нему водитель входит'); return; }
    if(pin&&pin.length<4){ alert('PIN от 4 цифр'); return; } // №18: без PIN — водитель задаст сам по приглашению (не 4 цифры телефона)
    if(Number.isNaN(pct) || pct<0) pct=30;
    const owner=resolveAdminOwner(currentAdmin.id);
    const drvCo=typeof catalogFleetCompany==='function'?catalogFleetCompany():null;
    const companyId=(drvCo&&drvCo.id)||owner.companyId;
    const companyName=(drvCo&&drvCo.name)||owner.companyName;
    if(!companyId){ alert('Выберите фирму (парк) для водителя'); return; }
    const dupOk=await guardDriverDuplicateBeforeSave({ name, phone }, { companyId });
    if(!dupOk) return;
    const newId=uuid();
    state.drivers.push({
      name, salaryPercent:pct, phone, ...(pin?{pin}:{}), exchangeEnabled,
      id:newId,
      ownerAdminId:owner.ownerAdminId, ownerAdminName:owner.ownerAdminName,
      spaceId:owner.spaceId||null,
      companyId, companyName
    });
    bumpDataEpoch('add-driver');
    persistLocalOnly();
    let drvSaved=true;
    if(typeof persistAdminFleetEntityImmediate==='function'){
      const saveRes=await persistAdminFleetEntityImmediate('driver', newId);
      drvSaved=!!(saveRes&&saveRes.ok);
      if(!drvSaved){
        alert(fleetApiFailureMessage(saveRes, 'Не удалось сохранить водителя на сервере'));
        return;
      }
    }else{
      persist();
    }
    openDriverCard(newId);
    if(!pin&&drvSaved) setTimeout(()=>{ const inv=$('dc-invite'); if(inv) inv.click(); }, 0); // №18: сразу ссылка-приглашение
  });
}
