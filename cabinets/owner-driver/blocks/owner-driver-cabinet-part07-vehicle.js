/* АРМАДА owner-driver-cabinet — вспомогательные функции машины и форма «Параметры ТС». Фаза 7.4: деление owner-driver-cabinet-part07.js, перенос без изменений. */
function ownerDriverVehicleStateIndex(vehicleId){
  const list=ownerDriverFleetVehicles();
  const v=list.find(x=>x.id===vehicleId);
  if(!v) return -1;
  return (state.vehicles||[]).findIndex(x=>x.id===v.id||(x.plate===v.plate&&x.companyId===v.companyId));
}

function ownerDriverBodyTypeOptionsHtml(selectedId){
  const sel=selectedId?String(selectedId):'';
  const list=(typeof ATI_BODY_TYPES!=='undefined'&&ATI_BODY_TYPES.length)?ATI_BODY_TYPES
    :((typeof BODY_TYPES!=='undefined')?BODY_TYPES:[]);
  return ['<option value="">— тип кузова —</option>']
    .concat(list.map(t=>`<option value="${esc(t.id)}"${t.id===sel?' selected':''}>${esc(t.label||t.id)}</option>`))
    .join('');
}

function ownerDriverHighlightVehicleFields(missing, root){
  (root||document).querySelectorAll('.field-invalid').forEach(el=>el.classList.remove('field-invalid'));
  const map={
    'госномер':'od-veh-plate',
    'тип кузова':'od-veh-body',
    'грузоподъёмность':'od-veh-pay',
    'длина кузова':'od-veh-l',
    'ширина кузова':'od-veh-w',
    'высота кузова':'od-veh-h',
    'внутренняя высота кузова':'od-veh-h',
    'высота бортов':'od-veh-h',
    'высота пола от земли':'od-veh-floor',
    'погрузочная высота':'od-veh-floor'
  };
  (missing||[]).forEach(label=>{
    const id=map[label];
    if(!id) return;
    const el=(root||document).querySelector('#'+id);
    if(el) el.classList.add('field-invalid');
  });
}

function ownerDriverLinkVehicleToSessionDriver(vehicleId){
  const rec=typeof ownerDriverSessionRecord==='function'?ownerDriverSessionRecord():null;
  if(!rec||!vehicleId) return;
  const idx=(state.drivers||[]).findIndex(d=>d&&d.id===rec.id);
  if(idx>=0) state.drivers[idx]={...state.drivers[idx], vehicleId};
}

function ownerDriverVehicleDimLabels(bodyTypeId){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  if(bh&&bh.fleetVehicleBodyDimLabels) return bh.fleetVehicleBodyDimLabels(bodyTypeId);
  return {
    lengthM:'Длина кузова внутри, м',
    widthM:'Ширина кузова внутри, м',
    heightM:'Высота кузова внутри, м',
  };
}

function ownerDriverVehicleIdFieldsRead(){
  const val=id=>String((($(id)||{}).value)||'').trim();
  return { makeModel:val('od-veh-model'), vin:val('od-veh-vin').toUpperCase(), stsSeries:val('od-veh-sts-series'), stsNumber:val('od-veh-sts-number'), osagoValidUntil:val('od-veh-osago') };
}

function ownerDriverVehicleSpecsFormHtml(v, vi){
  const bodyTypeId=v&&v.bodyTypeId;
  const odDimLbl=ownerDriverVehicleDimLabels(bodyTypeId);
  const odOpen=(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.fleetBodyHeightMode)
    ?armadaFleetBodyHeight.fleetBodyHeightMode(bodyTypeId)==='open':false;
  const odFloorLbl=(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.FLEET_LOADING_FLOOR_LABEL)
    ?armadaFleetBodyHeight.FLEET_LOADING_FLOOR_LABEL:'Погрузочная высота, м';
  const odFloorHint=(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.FLEET_LOADING_FLOOR_HINT)
    ?armadaFleetBodyHeight.FLEET_LOADING_FLOOR_HINT:'высота от земли до уровня пола кузова';
  const vv=v||{};
  return `<section class="owner-driver-section" id="od-veh-specs" data-vi="${vi}">
      <h3 class="owner-driver-h3">Параметры ТС</h3>
      <div class="owner-driver-form">
        <label class="fld"><span>Госномер</span><input id="od-veh-plate" value="${esc(vv.plate||'')}" autocomplete="off" placeholder="А102КК 198" /></label>
        <label class="fld"><span>Марка и модель</span><input id="od-veh-model" value="${esc(vv.makeModel||'')}" autocomplete="off" placeholder="ГАЗель NEXT" /></label>
        <label class="fld"><span>VIN</span><input id="od-veh-vin" value="${esc(vv.vin||'')}" autocomplete="off" maxlength="17" /></label>
        <label class="fld"><span>СТС — серия</span><input id="od-veh-sts-series" value="${esc(vv.stsSeries||'')}" autocomplete="off" /></label>
        <label class="fld"><span>СТС — номер</span><input id="od-veh-sts-number" value="${esc(vv.stsNumber||'')}" autocomplete="off" /></label>
        <label class="fld"><span>ОСАГО действует до</span><input id="od-veh-osago" type="date" value="${esc(vv.osagoValidUntil||'')}" /></label>
        <label class="fld"><span>Тип кузова</span><select id="od-veh-body">${ownerDriverBodyTypeOptionsHtml(vv.bodyTypeId)}</select></label>
        <label class="fld"><span>Грузоподъёмность, т</span><input id="od-veh-pay" inputmode="decimal" value="${vv.payloadTons??''}" /></label>
        <label class="fld"><span>Разрешённая максимальная масса, кг (СТС п. F.1)</span><input id="od-veh-sts-max" inputmode="decimal" value="${vv.stsMaxMassKg??''}" /></label>
        <label class="fld"><span>Масса без нагрузки (в снаряжённом состоянии), кг — СТС п. G / ЭПТС</span><input id="od-veh-sts-curb" inputmode="decimal" value="${vv.stsCurbMassKg??''}" /></label>
        <label class="fld"><span>Число осей</span><input id="od-veh-axles" inputmode="numeric" value="${vv.axles??''}" /></label>
        <p class="error" id="od-veh-sts-err" hidden></p>
        ${typeof vehicleLoadMethodsFieldsHtml==='function'?vehicleLoadMethodsFieldsHtml('od-veh', vv):''}
        <label class="fld"><span id="od-veh-l-label">${esc(odDimLbl.lengthM)}</span><input id="od-veh-l" inputmode="decimal" value="${vv.bodyLengthM??''}" /></label>
        <label class="fld"><span id="od-veh-w-label">${esc(odDimLbl.widthM)}</span><input id="od-veh-w" inputmode="decimal" value="${vv.bodyWidthM??''}" /></label>
        <label class="fld" id="od-veh-h-wrap"><span id="od-veh-h-label">${esc(odDimLbl.heightM)}</span><input id="od-veh-h" inputmode="decimal" value="${vv.bodyHeightM??''}" /></label>
        <label class="fld" id="od-veh-floor-wrap"${odOpen?'':' hidden'}><span id="od-veh-floor-label">${esc(odFloorLbl)}</span><input id="od-veh-floor" inputmode="decimal" value="${vv.loadingFloorHeightM??''}" placeholder="1.2" /><span class="hint">${esc(odFloorHint)}</span></label>
        <button type="button" class="primary" id="od-veh-save">Сохранить машину</button>
      </div>
    </section>`;
}

