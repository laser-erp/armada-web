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
    <div class="od-more-cap">Ещё</div>
    <button type="button" data-od-more-view="vehicle" id="od-nav-more-vehicle" hidden><span class="od-more-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg></span><span class="od-more-tx"><b>Машина</b><i>Параметры ТС, топливо и ТО</i></span><span class="od-more-chev" aria-hidden="true">›</span></button>
    <button type="button" data-od-more-view="counterparties" id="od-nav-more-counterparties" hidden><span class="od-more-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span><span class="od-more-tx"><b>Контрагенты</b><i>Справочник вашей фирмы</i></span><span class="od-more-chev" aria-hidden="true">›</span></button>
    <button type="button" data-od-more-view="tariff" id="od-nav-more-tariff"><span class="od-more-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/></svg></span><span class="od-more-tx"><b>Мой тариф</b><i>Модули и оплата</i></span><span class="od-more-chev" aria-hidden="true">›</span></button>`;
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

