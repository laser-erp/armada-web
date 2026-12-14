/* Форма заявки: списки выбора (парк, фирмы) — перенесено из admin.js без изменений, фаза 7.4. */
function createOrderFleetReqDraft(){
  const reqs=typeof readOrderRequirementsFromCreate==='function'?readOrderRequirementsFromCreate():{};
  const body=(($('create-body-type')||{}).value||'').trim();
  if(body) reqs.reqBodyType=body;
  const vtype=(($('create-vehicle-vtype')||{}).value||'').trim();
  if(vtype) reqs.vehicleTypeIds=[vtype];
  return typeof orderForVehicleFitCheck==='function'?orderForVehicleFitCheck(reqs):reqs;
}
function fillCreateFleetSelects(){
  const coId=(($('create-own-company')||{}).value)||'';
  const co=findCompanyById(coId);
  const firm=co?co.name:'фирмы';
  let vehList=fleetVehiclesForCompany(coId);
  const reqDraft=createOrderFleetReqDraft();
  if(typeof orderHasVehicleRequirements==='function'&&orderHasVehicleRequirements(reqDraft)&&typeof fleetVehiclesMatchingOrder==='function'){
    vehList=fleetVehiclesMatchingOrder(vehList, reqDraft);
  }else if(typeof sortFleetVehiclesByClosestPayload==='function'){
    vehList=sortFleetVehiclesByClosestPayload(vehList);
  }
  const drvList=fleetDriversForCompany(coId);
  const plateEl=$('create-plate');
  const drvEl=$('create-driver');
  if(plateEl){
    plateEl.innerHTML=vehList.length
      ? vehList.map(v=>`<option value="${esc(v.plate)}">${esc(v.plate)}</option>`).join('')
      : `<option value="">— нет авто у «${esc(firm)}» —</option>`;
  }
  if(drvEl){
    drvEl.innerHTML=drvList.length
      ? drvList.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}${d.phone?' · '+esc(d.phone):''}</option>`).join('')
      : `<option value="">— нет водителя у «${esc(firm)}» —</option>`;
  }
  const hint=$('create-fleet-hint');
  if(hint){
    hint.textContent=co
      ? `Парк «${firm}»: авто ${vehList.length}, водителей ${drvList.length}`
      : 'Сначала выберите нашу фирму — затем авто и водителя из её парка';
  }
}
function fillCreateSelects(){
  const preferred=(currentOwnCompany()||{}).id;
  fillOwnCompanySelect('create-own-company', preferred);
  const ownEl=$('create-own-company');
  if(ownEl){
    ownEl.onchange=()=>{
      fillCreateFleetSelects();
      fillCreateRouteTemplateSelect('');
      if(typeof fillExecutorUI==='function') fillExecutorUI();
      if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
    };
  }
  fillCreateFleetSelects();
}
function ownCompanies(o){
  return typeof ownCompaniesInSpace==='function'
    ?ownCompaniesInSpace(typeof orderFormSpaceId==='function'?orderFormSpaceId(o):null)
    :companiesByRole('own');
}
function fillOwnCompanySelect(elId, selectedId){
  const el=$(elId); if(!el) return;
  const list=ownCompanies();
  if(!list.length){
    el.innerHTML=`<option value="">— заполните «Профиль компании» в Настройках кабинета —</option>`;
    return;
  }
  const sel=selectedId||adminOrderOwnCompanySelectedId(null, list);
  el.innerHTML=list.map(c=>`<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${esc(c.name)}</option>`).join('');
}
function roleLabels(c){
  return [
    companyHasRole(c,'own')?'Наша фирма':'',
    companyHasRole(c,'customer')?'Заказчик':'',
    companyHasRole(c,'carrier')?'Перевозчик':''
  ].filter(Boolean).join(' · ');
}
