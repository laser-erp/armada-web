/* Карточки списков «Справочников» (компании, заказчики, водители, авто) — вынесены из openCatalogs (admin.js), фаза 7.4.
   Внешние переменные openCatalogs (allCabinets, scopeCoId) — параметры. */
function catalogCompanyCardsHtml(companies, allCabinets, scopeCoId){
  return companies.map(c=>{
    const roles=roleLabels(c);
    const spLbl=typeof companySpaceLabel==='function'?companySpaceLabel(c):'';
    const showSpaceChip=allCabinets;
    const chips=[
      showSpaceChip&&spLbl?`<span class="chip">${esc(spLbl)}</span>`:'',
      companyHasRole(c,'own')?'<span class="chip hot">наша</span>':'',
      companyHasRole(c,'own')?(typeof isDispatcherCompany==='function' && isDispatcherCompany(c)?'<span class="chip">диспетчер</span>':''):'',
      companyHasRole(c,'customer')?'<span class="chip">заказчик</span>':'',
      companyHasRole(c,'carrier')?'<span class="chip">перевозчик</span>':''
    ].join('');
    const nContacts=(c.contacts||[]).length;
    const nAddr=((c.loadingAddresses||[]).length+(c.unloadingAddresses||[]).length);
    const prim=primaryContact(c);
    const primPhone=prim?contactPhone(prim):'';
    const fleetPhones=companyHasRole(c,'own')
      ? fleetDriversForCompany(c.id).map(d=>d.phone).filter(Boolean)
      : [];
    const phoneHint=primPhone || fleetPhones[0] || ((c.drivers||[]).find(d=>d.phone)||{}).phone || '';
    const metaBits=[
      phoneHint?`☎ ${phoneHint}`:null,
      nContacts?`${nContacts} конт.`:null,
      companyHasRole(c,'own')?`вод. ${fleetDriversForCompany(c.id).length}`:null,
      companyHasRole(c,'customer')&&nAddr?`${nAddr} адр.`:null,
      companyHasRole(c,'carrier')?`ТС ${typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(c.id).length:(c.vehicles||[]).length}`:null
    ].filter(Boolean).join(' · ');
    return `<div class="dense-row" data-co-row="${esc(c.id)}">
      <button type="button" class="grow" data-edit-co="${esc(c.id)}">
        <div class="name">${esc(c.name)}</div>
        <div class="meta inn">${c.inn?`ИНН ${esc(c.inn)}`:''}</div>
        <div class="meta">${chips}${metaBits?` · ${esc(metaBits)}`:''}${!chips&&!metaBits?esc(roles||'—'):''}</div>
      </button>
      <button type="button" class="icon-btn danger" data-del-co="${esc(c.id)}" title="Удалить">×</button>
    </div>`;
  }).join('') || `<div class="hint">Пока пусто — нажмите «+ Компания»</div>`;
}

function catalogCustomerCardsHtml(customers, allCabinets, scopeCoId){
  return customers.map(c=>{
    const nAddr=((c.loadingAddresses||[]).length+(c.unloadingAddresses||[]).length);
    const prim=primaryContact(c);
    const primPhone=prim?contactPhone(prim):'';
    const fcSt=typeof customerFrameworkContractStatus==='function'?customerFrameworkContractStatus(c):null;
    const fcBadge=fcSt==='signed'?'<span class="chip ok">договор</span>':fcSt==='pending'?'<span class="chip">договор…</span>':'';
    const metaBits=[
      c.inn?`ИНН ${esc(c.inn)}`:null,
      primPhone?`☎ ${primPhone}`:null,
      nAddr?`${nAddr} адр.`:null,
      c.portalEnabled?'портал':null
    ].filter(Boolean).join(' · ');
    return `<div class="dense-row" data-cust-row="${esc(c.id)}">
      <button type="button" class="grow" data-edit-co="${esc(c.id)}">
        <div class="name">${esc(c.name)} ${fcBadge}</div>
        <div class="meta">${esc(metaBits||'заказчик')}</div>
      </button>
      <button type="button" class="icon-btn danger" data-del-co="${esc(c.id)}" title="Удалить">×</button>
    </div>`;
  }).join('') || `<div class="hint">Пока нет заказчиков — нажмите «+»</div>`;
}

function catalogDriverCardsHtml(drivers, allCabinets, scopeCoId){
  return drivers.map(({d,i})=>{
    const firm=typeof driverCompanyLabel==='function'?driverCompanyLabel(d):(d.companyName||(d.companyId&&(findCompanyById(d.companyId)||{}).name)||'');
    const veh=typeof vehicleForDriver==='function'?vehicleForDriver(d):null;
    const miss=typeof driverDocsMissingItems==='function'?driverDocsMissingItems(d):[];
    const openKey=d.id||String(i);
    const meta=[firm||null, formatPhone(d.phone||''), d.licenseNo?`ВУ ${d.licenseNo}`:null, veh?`🚛 ${veh.plate}`:null].filter(Boolean).join(' · ');
    const docExpBadge=typeof docExpiryDriverBadgeHtml==='function'?docExpiryDriverBadgeHtml(d, typeof docExpiryConfigForCurrentSpace==='function'?docExpiryConfigForCurrentSpace():null):'';
    return `<div class="item-card drv-list-card">
      <button type="button" class="drv-list-open" data-open-drv="${esc(openKey)}">
        <div class="item-top" style="pointer-events:none">
          <div class="item-name">${esc(d.name)}${firm?` <span class="drv-firm">${esc(firm)}</span>`:''} ${docExpBadge}</div>
          ${typeof driverDocsBadgeHtml==='function'?driverDocsBadgeHtml(miss):''}
        </div>
        <div class="meta">${esc(meta||'Телефон и документы не заполнены')}</div>
      </button>
      <button type="button" class="primary cat-add-btn" data-open-drv="${esc(openKey)}" style="margin-top:6px">Документы и профиль</button>
    </div>`;
  }).join('') || `<div class="hint">Нет водителей — добавьте ниже</div>`;
}

function catalogVehicleCardsHtml(vehicles, allCabinets, scopeCoId){
  return vehicles.map(({v,i})=>{
    const coName=v.companyName||(v.companyId&&(findCompanyById(v.companyId)||{}).name)||(allCabinets&&v.spaceId?((findSpaceById(v.spaceId)||{}).name||''):'');
    const spec=vehicleSpecText(v);
    const bodyLbl=(typeof BODY_TYPES!=='undefined'?BODY_TYPES.find(t=>t.id===v.bodyTypeId):null);
    const typeName=bodyLbl?(bodyLbl.label||bodyLbl.id):'';
    const dims=[v.bodyLengthM,v.bodyWidthM,v.bodyHeightM].filter(x=>x!=null&&x!=='').length===3
      ?`${v.bodyLengthM}×${v.bodyWidthM}×${v.bodyHeightM} м`:'';
    const ivs=v.serviceIntervals||[];
    const overs=ivs.filter(iv=>serviceIntervalStatus(v,iv).level==='over').length;
    const soons=ivs.filter(iv=>serviceIntervalStatus(v,iv).level==='soon').length;
    const svcHint=overs?`<span class="svc-badge svc-over" title="Просрочено ТО">ТО</span>`
      :(soons?`<span class="svc-badge svc-soon" title="Скоро ТО">ТО</span>`:'');
    const docExpBadge=typeof docExpiryVehicleBadgeHtml==='function'?docExpiryVehicleBadgeHtml(v, typeof docExpiryConfigForCurrentSpace==='function'?docExpiryConfigForCurrentSpace():null):'';
    const vid=v.id||('idx-'+i);
    const driverLine=vehicleCrewSummary(v)||'';
    const incomplete=typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v);
    const metaBits=[typeName,v.payloadTons!=null?`${v.payloadTons} т`:null,dims,driverLine,coName&&!scopeCoId?coName:null].filter(Boolean).join(' · ');
    const metaLine=incomplete?'Заполните параметры':(metaBits||'Укажите тип, тоннаж и габариты');
    const searchBlob=[v.plate,typeName,spec,driverLine,coName].join(' ').toLowerCase();
    return `<div class="dense-row catalog-veh-row" data-veh-search="${esc(searchBlob)}" data-veh-body="${esc(v.bodyTypeId||'')}" data-veh-index="${i}">
      <button type="button" class="grow catalog-veh-open" data-open-veh="${esc(vid)}">
        <div class="name">${esc(v.plate||'—')} ${docExpBadge}${svcHint}${incomplete?'<span class="fleet-params-badge" title="Заполните параметры">Заполните параметры</span>':''}</div>
        <div class="meta${incomplete?' fleet-params-incomplete-meta':''}">${esc(metaLine)}</div>
      </button>
      <button type="button" class="icon-btn danger" data-del-veh="${i}" title="Удалить">×</button>
    </div>`;
  }).join('') || `<div class="hint">Нет авто — добавьте ниже</div>`;
}
