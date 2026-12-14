/* АРМАДА owner-driver-cabinet — своя фирма, контрагенты, навигация и меню «Ещё». Фаза 7.4: деление owner-driver-cabinet-part01.js, перенос без изменений. */
function ownerDriverOwnCompany(){
  const sid=ownerDriverSpaceId();
  if(!sid) return null;
  if(typeof ownCompanyForSpaceId==='function'){
    const co=ownCompanyForSpaceId(sid);
    if(co) return co;
  }
  return (state.companies||[]).find(c=>c.spaceId===sid&&typeof companyHasRole==='function'&&companyHasRole(c,'own'))||null;
}

function ownerDriverCanManageCounterparty(c){
  if(!c||!c.id) return false;
  const sid=ownerDriverSpaceId();
  if(!sid||c.spaceId!==sid) return false;
  if(typeof companyHasRole==='function'&&companyHasRole(c,'own')) return false;
  return true;
}

/** Контрагенты только своего space (без «нашей фирмы»). */
function ownerDriverCounterparties(){
  if(!ownerDriverCounterpartyModuleEnabled()) return [];
  const sid=ownerDriverSpaceId();
  if(!sid) return [];
  return (state.companies||[]).filter(c=>{
    if(!c||c.spaceId!==sid) return false;
    if(typeof companyHasRole==='function'&&companyHasRole(c,'own')) return false;
    return true;
  }).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ru'));
}

function ownerDriverSyncModuleNav(){
  const cp=$('od-nav-counterparties');
  if(cp) cp.hidden=!ownerDriverCounterpartyModuleEnabled();
  const veh=$('od-nav-vehicle');
  if(veh) veh.hidden=!ownerDriverVehicleNavEnabled();
  const ex=$('od-nav-exchange');
  if(ex) ex.hidden=false;
  ownerDriverSyncMoreMenuModules();
}

function ownerDriverNavIds(){
  return ['od-nav-home','od-nav-trips','od-nav-create','od-nav-exchange','od-nav-vehicle','od-nav-counterparties','od-nav-tariff','od-nav-profile','od-nav-more'];
}

function ownerDriverEnsureMoreMenu(anchor){
  let menu=$('od-nav-more-menu');
  if(menu) return menu;
  menu=document.createElement('div');
  menu.id='od-nav-more-menu';
  menu.className='owner-driver-nav-more-menu';
  menu.hidden=true;
  menu.innerHTML=`
    <button type="button" data-od-more-view="vehicle" id="od-nav-more-vehicle" hidden>Машина</button>
    <button type="button" data-od-more-view="counterparties" id="od-nav-more-counterparties" hidden>Контрагенты</button>
    <button type="button" data-od-more-view="tariff" id="od-nav-more-tariff">Тариф</button>`;
  const host=anchor&&anchor.parentElement?anchor.parentElement:document.body;
  host.appendChild(menu);
  menu.querySelectorAll('[data-od-more-view]').forEach(btn=>{
    btn.onclick=()=>{
      menu.hidden=true;
      const v=btn.getAttribute('data-od-more-view');
      if(v&&typeof ownerDriverShowView==='function') ownerDriverShowView(v);
    };
  });
  return menu;
}

