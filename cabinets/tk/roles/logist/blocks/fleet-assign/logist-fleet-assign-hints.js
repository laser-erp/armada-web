/* АРМАДА logist / fleet-assign — подсказки, выбор номера, привязка водителя к номеру. Фаза 7.4: деление logist-fleet-assign.js, перенос без изменений. */
function adminFleetVehicleAssignHintsHtml(vehicles){
  const lines=(vehicles||[]).map(v=>{
    if(!v||!v.plate) return '';
    const miss=typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams(v):[];
    if(!miss.length) return '';
    const hint=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(v):vehicleRequiredParamsMessage(miss);
    const vid=v.id?esc(v.id):'';
    const fillBtn=vid?`<button type="button" class="secondary veh-fill-params" data-open-veh="${vid}">Заполнить</button>`:'';
    return `<p class="veh-assign-block-hint fleet-params-incomplete"><b>${esc(v.plate)}</b> — ${esc(hint)} ${fillBtn}</p>`;
  }).filter(Boolean).join('');
  return lines?`<div class="veh-assign-hints">${lines}</div>`:'';
}
function wireFleetAssignFillButtons(root){
  const scope=root||document;
  scope.querySelectorAll('.veh-fill-params[data-open-veh]').forEach(btn=>{
    if(btn._fleetFillWired) return;
    btn._fleetFillWired=1;
    btn.onclick=(e)=>{
      e.preventDefault();
      e.stopPropagation();
      const vid=btn.getAttribute('data-open-veh');
      if(vid&&typeof openVehicleCard==='function') openVehicleCard(vid);
    };
  });
}
function adminConfirmVehicleFleetMismatch(plate, o, veh){
  if(!veh||typeof vehicleFitsOrder!=='function'||vehicleFitsOrder(veh, o)) return true;
  const req=typeof orderReqText==='function'?orderReqText(o):'';
  if(typeof confirm!=='function') return false;
  const why=typeof vehicleMismatchReasons==='function'?vehicleMismatchReasons(veh, o):[];
  return confirm(`${plate} не полностью подходит под требования заявки №${o.sequentialNumber||'—'}${req?` (${req})`:''}.${why.length?`\nПричины: ${why.join('; ')}.`:''}\n\nВсё равно назначить?`);
}
function adminFleetPlateOptionsForOrder(o, firmId, opts){
  opts=opts||{};
  const booked=String(opts.bookedPlate||'').trim();
  const currentPlate=String(opts.currentPlate||'').trim();
  const pickPlate=currentPlate||booked;
  const showAll=!!opts.showAllMismatched;
  const all=firmId?fleetVehiclesForCompany(firmId):[];
  const fitO=typeof orderForVehicleFitCheck==='function'?orderForVehicleFitCheck(o):o;
  const pool=typeof adminFleetPoolForOrder==='function'?adminFleetPoolForOrder(all, fitO):null;
  const ok=pool?pool.matched:(typeof fleetVehiclesMatchingOrder==='function'?fleetVehiclesMatchingOrder(all, fitO):all.filter(v=>vehicleFitsOrder(v, fitO)));
  let list=showAll?sortFleetVehiclesByClosestPayload(all):ok;
  if(showAll&&ok.length){
    const okSet=new Set(ok.map(v=>v.plate));
    const rest=sortFleetVehiclesByClosestPayload(all.filter(v=>!okSet.has(v.plate)));
    list=[...ok, ...rest];
  }
  if(pickPlate){
    const pinned=all.find(v=>v.plate===pickPlate);
    if(pinned&&!list.some(v=>v.plate===pickPlate)) list=[pinned,...list];
  }
  const weightUnknown=typeof orderVehicleWeightUnknown==='function'&&orderVehicleWeightUnknown(fitO);
  const incomplete=all.filter(v=>typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v));
  const hintHtml=adminFleetVehicleAssignHintsHtml(incomplete);
  const html=list.length?list.map(v=>{
    const blockMiss=typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams(v):[];
    const sel=pickPlate&&v.plate===pickPlate?' selected':'';
    const bookTag=booked&&v.plate===booked&&!currentPlate?' · бронь':'';
    const spec=vehicleSpecText(v)?' · '+esc(vehicleSpecText(v)):'';
    if(blockMiss.length){
      const block=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(v):('нет обязательных параметров: '+blockMiss.join(', '));
      return `<option value="${esc(v.plate)}" disabled title="${esc(block)}">${esc(v.plate)}${spec} · ${esc(block)}</option>`;
    }
    const fits=vehicleFitsOrder(v, fitO);
    const warnBits=[];
    const whyList=!fits&&typeof vehicleMismatchReasons==='function'?vehicleMismatchReasons(v, fitO):[];
    if(!fits) warnBits.push(whyList.length?whyList.join(', '):'не по требованиям');
    else if(typeof vehicleLoadMethodsNote==='function'&&vehicleLoadMethodsNote(v, fitO)) warnBits.push('способы погрузки не подтверждены — уточнить у перевозчика');
    const warn=warnBits.length?' · ⚠ '+esc(warnBits.join(' · ')):'';
    return `<option value="${esc(v.plate)}"${sel}${!fits?' data-fleet-mismatch="1"':''}>${esc(v.plate)}${spec}${bookTag}${warn}</option>`;
  }).join(''):'';
  let emptyHint='';
  if(!all.length) emptyHint='В парке нет авто — Настройки кабинета → Свой автопарк (госномер, тоннаж, тип кузова).';
  else if(!ok.length&&!showAll) emptyHint='Нет подходящих машин по тоннажу и параметрам';
  else if(weightUnknown) emptyHint='Вес не указан — подбор по тоннажу не применяется';
  const canShowAll=!!(all.length&&!showAll);
  return {allCount:all.length, okCount:ok.length, html, emptyHint, hintHtml, canShowAll, weightUnknown};
}
function orderCanBulkAssign(o){
  if(!o||looksClosedOrder(o)||o.cancelledAt||o.startOdometer!=null) return false;
  if(o.executorType==='partner') return false;
  if(typeof adminOrderUsesMyFleet==='function'&&!adminOrderUsesMyFleet(o)) return false;
  if(!adminSuperUiActive()&&!isMyFirmOrder(o)) return false;
  return true;
}
function defaultPlateForFleetDriver(driverName, firmId){
  const drv=typeof findDriverRecord==='function'?findDriverRecord(driverName, firmId):null;
  if(!drv||!drv.vehicleId) return '';
  const veh=(typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(firmId):[]).find(v=>v&&v.id===drv.vehicleId);
  return veh&&veh.plate?String(veh.plate).trim():'';
}
function resolveAssignPlate(driverName, plate, firmId){
  const p=String(plate||'').trim();
  if(p) return p;
  return defaultPlateForFleetDriver(driverName, firmId);
}
function wireAssignDriverPlateSync(orderId, firmId){
  const drvSel=document.getElementById('ex-drv-'+orderId);
  const plateSel=document.getElementById('ex-plate-'+orderId);
  if(!drvSel||!plateSel||drvSel.dataset.plateSync==='1') return;
  drvSel.dataset.plateSync='1';
  drvSel.addEventListener('change', ()=>{
    const nm=(drvSel.value||'').trim();
    if(!nm) return;
    const sug=defaultPlateForFleetDriver(nm, firmId);
    if(!sug) return;
    const has=[...plateSel.options].some(o=>o&&o.value===sug);
    if(has) plateSel.value=sug;
  });
}
