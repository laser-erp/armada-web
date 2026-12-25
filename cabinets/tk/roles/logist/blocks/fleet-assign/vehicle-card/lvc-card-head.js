/* Карточка ТС: шапка-сводка и секции-аккордеон (вариант 1, как у карточки компании).
   Поля, их id и обработчики остаются прежними — меняется только оформление и группировка. */
function vccCompanyLabel(companyId){
  const co=typeof findCompanyById==='function'?findCompanyById(companyId):null;
  if(!co) return 'фирма не указана';
  return typeof companyHasRole==='function'&&companyHasRole(co,'own')?'своя фирма':'партнёр';
}
function vccVehicleAvailability(v){
  if(typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v))
    return {label:'не хватает параметров',cls:'warn'};
  if(typeof vehicleBusyAt==='function'&&vehicleBusyAt(v.plate,new Date().toISOString()))
    return {label:'на заказе',cls:'busy'};
  return {label:'свободна',cls:'ok'};
}
function vccDimsText(v){
  const dims=[v.bodyLengthM,v.bodyWidthM,v.bodyHeightM];
  return dims.every(x=>x>0)?`${v.bodyLengthM}×${v.bodyWidthM}×${v.bodyHeightM} м`:'';
}
function vccBodyTypeLabel(id){
  return id&&typeof bodyTypeInputLabel==='function'?bodyTypeInputLabel(id):'';
}
function vccChip(label,cls){
  return label?`<span class="vcc-chip${cls?' '+cls:''}">${esc(label)}</span>`:'';
}
function vccHeadHtml(v,d){
  const firm=(d&&d.firm)||'';
  const type=vccBodyTypeLabel(v.bodyTypeId);
  const payload=v.payloadTons>0?`${v.payloadTons} т`:'';
  const dims=vccDimsText(v);
  const crew=typeof vehicleCrewSummary==='function'?vehicleCrewSummary(v):'';
  const avail=vccVehicleAvailability(v);
  const chips=[
    vccChip(type),
    vccChip([payload,dims].filter(Boolean).join(' · ')),
    vccChip(crew||'водитель не указан'),
    vccChip(vccCompanyLabel(v.companyId)),
    vccChip('доступность: '+avail.label,avail.cls==='ok'?'ok':'warn')
  ].filter(Boolean).join('');
  const warn=d&&d.assignWarn?`<p class="veh-assign-block-hint warn">${esc(d.assignWarn)}</p>`:'';
  return `<div class="vcc-head">
    <div class="vcc-head-top">
      <div class="vcc-head-main">
        <h3 class="vcc-title" data-vcc-title>${esc(v.plate||'Авто')}</h3>
        <div class="vcc-sub" data-vcc-sub>${esc([firm,v.makeModel].filter(Boolean).join(' · ')||'Карточка автомобиля')}</div>
      </div>
      <div class="vcc-head-actions">
        <button type="button" class="vcc-save-btn" id="vc-save-head" title="Сохраняет «Основное» и «Параметры / габариты»">Сохранить</button>
      </div>
    </div>
    <div class="vcc-chips">${chips}</div>
    ${warn}
  </div>`;
}
function vccSecOpen(key,title,open,summary){
  return `<details class="vcc-sec" id="vcc-sec-${key}" data-vcc-sec="${key}"${open?' open':''}><summary><span class="vcc-sec-t">${title}</span><span class="vcc-sec-s" data-vcc-sum="${key}">${esc(summary||'')}</span></summary><div class="vcc-body">`;
}
function vccSecClose(){ return '</div></details>'; }
