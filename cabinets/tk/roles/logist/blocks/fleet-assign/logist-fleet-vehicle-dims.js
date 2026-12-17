/* Парк: поля размеров и высоты авто — перенесено из admin.js без изменений, фаза 7.4. */
function fleetVehicleFieldIdsCatalog(i){
  const map={plate:null, bodyTypeId:'veh-body-'+i, payloadTons:'veh-pay-'+i, bodyLengthM:'veh-l-'+i, bodyWidthM:'veh-w-'+i, bodyHeightM:'veh-h-'+i};
  const bt=(($('veh-body-'+i)||{}).value)||'';
  if(fleetVehicleHeightUiMode(bt)==='open') map.loadingFloorHeightM='veh-floor-'+i;
  return map;
}
function fleetVehicleHeightUiMode(bodyTypeId){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  if(!bh) return 'closed';
  return bh.fleetBodyHeightMode(bodyTypeId)==='open'?'open':'closed';
}
function fleetVehicleHeightLabelFor(bodyTypeId){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  if(bh&&bh.fleetVehicleBodyHeightLabel) return bh.fleetVehicleBodyHeightLabel(bodyTypeId||'');
  return fleetVehicleHeightUiMode(bodyTypeId)==='open'?'Высота бортов, м':'Высота кузова внутри, м';
}
function fleetVehicleLengthLabelFor(bodyTypeId){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  if(bh&&bh.fleetVehicleBodyLengthLabel) return bh.fleetVehicleBodyLengthLabel(bodyTypeId);
  return 'Длина кузова внутри, м';
}
function fleetVehicleWidthLabelFor(bodyTypeId){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  if(bh&&bh.fleetVehicleBodyWidthLabel) return bh.fleetVehicleBodyWidthLabel(bodyTypeId);
  return 'Ширина кузова внутри, м';
}
function syncFleetVehicleDimLabels(bodyTypeId, ids){
  const bt=bodyTypeId||'';
  const map=ids||{};
  const lEl=map.lengthLabel?$(map.lengthLabel):null;
  const wEl=map.widthLabel?$(map.widthLabel):null;
  const hEl=map.heightLabel?$(map.heightLabel):null;
  if(lEl) lEl.textContent=fleetVehicleLengthLabelFor(bt);
  if(wEl) wEl.textContent=fleetVehicleWidthLabelFor(bt);
  if(hEl) hEl.textContent=fleetVehicleHeightLabelFor(bt);
}
function fleetLoadingFloorLabel(){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  return bh&&bh.FLEET_LOADING_FLOOR_LABEL?bh.FLEET_LOADING_FLOOR_LABEL:'Погрузочная высота, м';
}
function fleetLoadingFloorHint(){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  return bh&&bh.FLEET_LOADING_FLOOR_HINT?bh.FLEET_LOADING_FLOOR_HINT:'высота от земли до уровня пола кузова';
}
function fleetVehicleMaxCargoHeightText(v){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  if(!bh||!bh.vehicleMaxCargoHeightM) return '—';
  const m=bh.vehicleMaxCargoHeightM(v);
  return m>0?`${m} м`:'—';
}
function fleetVehicleFieldIdsCard(){
  const mode=fleetVehicleHeightUiMode((($('vc-body-type')||{}).value)||'');
  const map={plate:null, bodyTypeId:'vc-body-type', payloadTons:'vc-payload', bodyLengthM:'vc-l', bodyWidthM:'vc-w', bodyHeightM:'vc-h'};
  if(mode==='open') map.loadingFloorHeightM='vc-floor-h';
  return map;
}
function refreshVehicleCardMaxCargoLine(v){
  const line=$('vc-max-cargo-line');
  if(!line) return;
  const draft=Object.assign({}, v||{}, {
    bodyTypeId:(($('vc-body-type')||{}).value||'').trim()||null,
    bodyHeightM:numOrNull(($('vc-h')||{}).value),
    loadingFloorHeightM:numOrNull(($('vc-floor-h')||{}).value),
  });
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  const lim=bh?bh.ROAD_VEHICLE_MAX_HEIGHT_M:4;
  line.innerHTML=`Макс. высота груза: <b>${esc(fleetVehicleMaxCargoHeightText(draft))}</b> <span class="meta">(габарит ${lim} м — ПП РФ № 2200, см. legal/notes)</span>`;
}
function wireVehicleCardHeightFields(v, box){
  const sync=()=>{
    const mode=fleetVehicleHeightUiMode((($('vc-body-type')||{}).value)||'');
    const wrap=$('vc-floor-wrap');
    const hint=$('vc-height-board-hint');
    if(wrap) wrap.hidden=mode!=='open';
    if(hint) hint.hidden=mode!=='open';
    const bt=(($('vc-body-type')||{}).value)||'';
    syncFleetVehicleDimLabels(bt, {lengthLabel:'vc-l-label', widthLabel:'vc-w-label', heightLabel:'vc-h-label'});
    const floorLbl=$('vc-floor-label');
    if(floorLbl) floorLbl.textContent=fleetLoadingFloorLabel();
    const floorHint=$('vc-floor-hint');
    if(floorHint) floorHint.textContent=fleetLoadingFloorHint();
    refreshVehicleCardMaxCargoLine(v);
  };
  $('vc-body-type')&&($('vc-body-type').onchange=sync);
  ['vc-h','vc-floor-h'].forEach(id=>{ const el=$(id); if(el) el.oninput=sync; });
  sync();
}
function fleetVehicleFieldIdsAdd(){
  const mode=fleetVehicleHeightUiMode((($('own-veh-body')||{}).value)||'');
  const map={plate:'own-veh-plate', bodyTypeId:'own-veh-body', payloadTons:'own-veh-pay', bodyLengthM:'own-veh-l', bodyWidthM:'own-veh-w', bodyHeightM:'own-veh-h'};
  if(mode==='open') map.loadingFloorHeightM='own-veh-floor';
  return map;
}
function wireOwnVehicleAddHeightFields(){
  const sync=()=>{
    const mode=fleetVehicleHeightUiMode((($('own-veh-body')||{}).value)||'');
    const wrap=$('own-veh-floor-wrap');
    if(wrap) wrap.hidden=mode!=='open';
    const bt=(($('own-veh-body')||{}).value)||'';
    const hLbl=$('own-veh-h-label');
    const lLbl=document.querySelector('label[for="own-veh-l"]');
    const wLbl=document.querySelector('label[for="own-veh-w"]');
    const hShort=fleetVehicleHeightLabelFor(bt).replace(', м','');
    const lShort=fleetVehicleLengthLabelFor(bt).replace('Длина кузова внутри, м','Д внутр., м').replace(', м','');
    const wShort=fleetVehicleWidthLabelFor(bt).replace('Ширина кузова внутри, м','Ш внутр., м').replace(', м','');
    if(lLbl) lLbl.innerHTML=`${esc(lShort)} <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span>`;
    if(wLbl) wLbl.innerHTML=`${esc(wShort)} <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span>`;
    if(hLbl) hLbl.innerHTML=`${esc(hShort)} <span class="catalog-ref-mark" title="Эталон из справочника" hidden>◎</span>`;
    const lIn=$('own-veh-l');
    const wIn=$('own-veh-w');
    const hIn=$('own-veh-h');
    if(lIn) lIn.title=fleetVehicleLengthLabelFor(bt);
    if(wIn) wIn.title=fleetVehicleWidthLabelFor(bt);
    if(hIn) hIn.title=fleetVehicleHeightLabelFor(bt);
    const floorLbl=$('own-veh-floor-label');
    if(floorLbl) floorLbl.textContent=fleetLoadingFloorLabel();
    const floorHint=$('own-veh-floor-hint');
    if(floorHint){
      floorHint.textContent=fleetLoadingFloorHint();
      floorHint.hidden=mode!=='open';
    }
  };
  const body=$('own-veh-body');
  if(body&&!body._fleetHeightUiWired){
    body._fleetHeightUiWired=true;
    body.addEventListener('change', sync);
  }
  sync();
}
