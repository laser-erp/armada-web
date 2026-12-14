/* АРМАДА owner-driver-cabinet — блок 09 */
function renderOwnerDriverVehicle(){
  const el=$('owner-driver-view');
  if(!el) return;
  const fleet=ownerDriverFleetVehicles();
  if(!ownerDriverVehicleNavEnabled()&&!fleet.length){
    if(!ownerDriverOwnCompany()||!ownerDriverSpaceId()){
      el.innerHTML='<h2 class="owner-driver-h2">Машина</h2><p class="hint">Данные кабинета загружаются, подождите несколько секунд…</p>';
      return;
    }
    el.innerHTML=`<h2 class="owner-driver-h2">Машина</h2>
      <p class="hint"><strong>Добавьте машину</strong> — заполните параметры ниже.</p>
      ${ownerDriverVehicleSpecsFormHtml(null, -1)}`;
    ownerDriverWireVehicleSpecsForm(-1);
    return;
  }
  if(!ownerDriverVehicleNavEnabled()){
    el.innerHTML='<h2 class="owner-driver-h2">Машина</h2><p class="hint">Раздел недоступен в вашем тарифе.</p>';
    return;
  }
  const vid=ownerDriverResolveVehicleId();
  ownerDriverSelectedVehicleId=vid;
  const vi=vid?ownerDriverVehicleStateIndex(vid):-1;
  const v=vi>=0?state.vehicles[vi]:null;
  const pickOpts=fleet.map(f=>`<option value="${esc(f.id)}" ${f.id===vid?'selected':''}>${esc(f.plate)}${f.makeModel?' · '+esc(f.makeModel):''}</option>`).join('');
  const today=ownerDriverFuelDayIso();
  const from=ownerDriverFuelPeriodFrom||today;
  const to=ownerDriverFuelPeriodTo||today;
  const dayAgg=ownerDriverFuelAggregate(today, today);
  const periodAgg=ownerDriverFuelAggregate(from, to);
  const fmtN=typeof fmt==='function'?fmt:x=>String(x);
  const fuelBlock=ownerDriverFuelModuleEnabled()?`
    <section class="owner-driver-section">
      <h3 class="owner-driver-h3">Топливо по рейсам</h3>
      <p class="hint">Из данных при закрытии заказа (литры и сумма заправки).</p>
      <div class="owner-driver-fuel-summary">
        <div class="m"><span>Сегодня</span><b>${fmtN(dayAgg.liters)} л · ${fmtN(dayAgg.cost)} ₽</b><span class="meta">${dayAgg.trips} рейс.</span></div>
      </div>
      <div class="owner-driver-form owner-driver-fuel-period">
        <label class="fld"><span>Период с</span><input type="date" id="od-fuel-from" value="${esc(from)}"/></label>
        <label class="fld"><span>по</span><input type="date" id="od-fuel-to" value="${esc(to)}"/></label>
        <button type="button" class="secondary" id="od-fuel-apply">Показать</button>
      </div>
      <p class="meta">За период: <b>${fmtN(periodAgg.liters)} л</b> · <b>${fmtN(periodAgg.cost)} ₽</b> (${periodAgg.trips} рейс.)</p>
      <div class="owner-driver-table-wrap owner-driver-only-desktop">${ownerDriverFuelTableHtml(from, to)}</div>
    </section>`:'';
  const maintBlock=ownerDriverMaintenanceModuleEnabled()&&v?`
    <section class="owner-driver-section">
      <h3 class="owner-driver-h3">ТО и ремонт</h3>
      <div class="owner-driver-svc-logs owner-driver-only-mobile">${ownerDriverMaintenanceLogHtml(v)}</div>
      <div class="owner-driver-table-wrap owner-driver-only-desktop">${ownerDriverMaintenanceTableHtml(v)}</div>
      <div class="owner-driver-form" id="od-maint-form">
        <label class="fld"><span>Тип</span>
          <select id="od-log-kind"><option value="repair">Ремонт</option><option value="service" selected>ТО</option><option value="parts">Материалы</option></select></label>
        <label class="fld"><span>Дата</span><input id="od-log-date" type="date" value="${new Date().toISOString().slice(0,10)}"/></label>
        <label class="fld"><span>Что сделали</span><input id="od-log-title" placeholder="ТО-1, замена масла…"/></label>
        <label class="fld"><span>Одометр</span><input id="od-log-odo" inputmode="numeric" value="${v.currentOdometer??''}"/></label>
        <label class="fld"><span>Стоимость работ, ₽</span><input id="od-log-work" inputmode="decimal" placeholder="0"/></label>
        <label class="fld"><span>Материалы (название; кол-во; цена)</span>
          <textarea id="od-log-mats" rows="2" placeholder="Масло; 1; 4500"></textarea></label>
        <label class="fld"><span>Заметка</span><input id="od-log-note" placeholder="необязательно"/></label>
        <button type="button" class="primary" id="od-log-add">Добавить запись</button>
      </div>
    </section>`:(ownerDriverMaintenanceModuleEnabled()?'<p class="hint">Нет своих ТС в парке.</p>':'');
  el.classList.remove('owner-driver-narrow');
  const incomplete=v&&typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v);
  const vv=v||{}; // 14.12 БАГИ №216: при пустом парке v=null — не падать на v.bodyTypeId
  const odDimLbl=(function(){
    const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
    if(bh&&bh.fleetVehicleBodyDimLabels) return bh.fleetVehicleBodyDimLabels(vv.bodyTypeId);
    return {
      lengthM:'Длина кузова внутри, м',
      widthM:'Ширина кузова внутри, м',
      heightM:'Высота кузова внутри, м',
    };
  })();
  const odOpen=(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.fleetBodyHeightMode)
    ?armadaFleetBodyHeight.fleetBodyHeightMode(vv.bodyTypeId)==='open':false;
  const odFloorLbl=(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.FLEET_LOADING_FLOOR_LABEL)
    ?armadaFleetBodyHeight.FLEET_LOADING_FLOOR_LABEL:'Погрузочная высота, м';
  const odFloorHint=(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.FLEET_LOADING_FLOOR_HINT)
    ?armadaFleetBodyHeight.FLEET_LOADING_FLOOR_HINT:'высота от земли до уровня пола кузова';
  const specsBlock=v?`${incomplete?'<p class="hint" style="color:var(--danger,#c00)">Заполните параметры — без них машину не подберут под заявку.</p>':''}${ownerDriverVehicleSpecsFormHtml(v, vi)}`:'';
  const docExpBlock=v&&typeof vehicleDocExpiryItems==='function'&&typeof docExpiryListHtml==='function'?(function(){
    const cfg=typeof docExpiryRemindersForSpace==='function'&&typeof ownerDriverSpaceId==='function'
      ?docExpiryRemindersForSpace(findSpaceById(ownerDriverSpaceId()))
      :{warnDays:30,urgentDays:7};
    const items=vehicleDocExpiryItems(v, cfg);
    if(!items.some(it=>it.iso)) return '';
    return `<section class="owner-driver-section"><h3 class="owner-driver-h3">Сроки документов</h3>${docExpiryListHtml(items)}</section>`;
  })():'';
  const emptyFleetAdd=!fleet.length?`<p class="hint"><strong>Добавьте машину</strong></p>${ownerDriverVehicleSpecsFormHtml(null, -1)}`:'';
  el.innerHTML=`
    <h2 class="owner-driver-h2">Машина</h2>
    ${fleet.length?`<label class="fld"><span>Автомобиль</span><select id="od-vehicle-pick">${pickOpts}</select></label>`:emptyFleetAdd}
    ${specsBlock}
    ${v&&typeof vehicleOwnershipFieldsHtml==='function'?vehicleOwnershipFieldsHtml(v):''}
    ${docExpBlock}
    ${fuelBlock}
    ${maintBlock}`;
  $('od-vehicle-pick')&&($('od-vehicle-pick').onchange=()=>{
    ownerDriverSelectedVehicleId=$('od-vehicle-pick').value;
    renderOwnerDriverVehicle();
  });
  if(v&&incomplete) ownerDriverHighlightVehicleFields(
    typeof vehicleMissingRequiredParams==='function'?vehicleMissingRequiredParams(v):[],
    $('od-veh-specs')
  );
  ownerDriverWireVehicleSpecsForm(vi>=0?vi:-1);
  if(v&&typeof vehicleOwnershipBind==='function') vehicleOwnershipBind(v, ()=>renderOwnerDriverVehicle(), { plainPersist:true });
  $('od-fuel-apply')&&($('od-fuel-apply').onclick=()=>{
    ownerDriverFuelPeriodFrom=($('od-fuel-from')||{}).value||today;
    ownerDriverFuelPeriodTo=($('od-fuel-to')||{}).value||today;
    renderOwnerDriverVehicle();
  });
  $('od-log-add')&&($('od-log-add').onclick=()=>ownerDriverAddMaintenanceLog(vi));
  el.querySelectorAll('.od-del-log').forEach(b=>{
    b.onclick=()=>ownerDriverDeleteMaintenanceLog(vi, b.dataset.logId);
  });
}
