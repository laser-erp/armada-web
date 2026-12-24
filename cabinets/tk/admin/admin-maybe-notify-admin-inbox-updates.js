/* Кабинет ТК (admin): maybeNotifyAdminInboxUpdates, openAdminSidebar, syncAdminNav … — перенесено из admin.js без изменений, фаза 7.4. */
function maybeNotifyAdminInboxUpdates(force){
  if(!currentAdmin) return;
  if(!adminInboxNotifySnapshot) seedAdminInboxNotifySnapshot();
  const seen=loadAdminInboxSeen();
  const snap=adminInboxNotifySnapshot||{};
  const msgs=[];
  adminInboxOrders().forEach(o=>{
    if(!o||!o.id) return;
    const tag=adminInboxOrderTag(o);
    const prev=snap[o.id];
    const unread=seen[o.id]!==tag;
    if(unread && prev!==tag){
      msgs.push(adminInboxNotifyLine(o, prev));
    }
    snap[o.id]=tag;
  });
  adminInboxNotifySnapshot=snap;
  updateAdminInboxBadge();
  updateAdminInboxBanner();
  if(!msgs.length) return;
  const showPush=adminNotifyActive() && (force || document.hidden || (state.adminFilter||'all')!=='inbox' || !document.querySelector('#admin.show'));
  if(showPush && msgs.length && typeof armadaShowNotification==='function'){
    armadaShowNotification('АРМАДА · входящие', msgs.slice(0,2).join(' · '), 'admin-inbox', 'admin');
  }
}
function openAdminSidebar(){
  const sb=$('admin-sidebar');
  const bd=$('admin-sidebar-backdrop');
  if(sb) sb.classList.add('open');
  if(bd){ bd.hidden=false; bd.classList.add('show'); }
}
function syncAdminNav(){
  const f=state.adminFilter||'all';
  const dispatcher=typeof isDispatcherCompany==='function' && isDispatcherCompany(typeof currentOwnCompany==='function'?currentOwnCompany():null);
  // единый кабинет (Вариант 1): активную вкладку и пункт меню синхронизирует cabinet-frame.js (window.__cabFrameNav)
  const cabBaseOverlay=!!document.querySelector('#admin-cabinet-settings-screen.show, #admin-catalogs-screen.show, #admin-profile-screen.show');
  // Карточки водителя/ТС, открытые из кабинета: активный раздел меню («Сотрудники»/«Свой автопарк»)
  // должен сохраняться, а не сбрасываться на «Рабочий стол». С «Рабочего стола» (__cabFrameNav пуст)
  // карточка ведёт себя как раньше — активен «Рабочий стол».
  const onEntityCard=!!document.querySelector('#admin-driver-card.show, #admin-vehicle-card.show');
  const cabNavRaw=typeof window!=='undefined'?window.__cabFrameNav:null;
  const cabOverlay=cabBaseOverlay||(onEntityCard&&!!cabNavRaw);
  const onPaycal=!!document.querySelector('#admin-pay-calendar-screen.show');
  const onDayCheck=!!document.querySelector('#admin-day-check-screen.show');
  const onCabinet=!!document.querySelector('#admin-cabinet-settings-screen.show');
  const onProfile=!!document.querySelector('#admin-profile-screen.show');
  const onAdminMain=!!document.querySelector('#admin.show');
  const cabNav=cabOverlay?cabNavRaw:null;
  if(onAdminMain&&!cabOverlay){
    try{ if(typeof window!=='undefined') window.__cabFrameNav=null; }catch(_){}
    try{ if(typeof cabinetSettingsFromHub!=='undefined') cabinetSettingsFromHub=false; }catch(_){}
    try{
      const cs=document.getElementById('admin-catalogs-screen');
      if(cs&&cs.classList){ cs.classList.remove('cab-mode','cab-single-company','cab-counterparty-edit'); const sh=cs.querySelector('.admin-form-shell'); if(sh&&sh.classList) sh.classList.remove('cab-ui'); }
    }catch(_){}
  }
  const nav=onDayCheck?'day-check':(onPaycal?'payment-calendar':(cabOverlay?'orders':(onProfile?'profile':((f==='eto'||f==='exchange')?f:'orders'))));
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b=>{
    const active=cabOverlay
      ?(!!cabNav&&b.dataset.nav===cabNav)
      :(!onCabinet&&b.dataset.nav===nav&&(onProfile||onAdminMain||b.dataset.nav!=='profile'));
    b.classList.toggle('on', active);
  });
  const gear=$('admin-cabinet-settings-btn');
  if(gear) gear.classList.toggle('on', !!(cabOverlay||onCabinet));
  const filters=$('admin-filters');
  const view=typeof adminOrdersView==='function'?adminOrdersView():'list';
  const boardView=view==='kanban'||view==='timeline';
  if(filters) filters.style.display=(nav==='orders'&&!boardView)?'flex':'none';
  const cta=$('admin-new');
  if(cta) cta.style.display=(nav==='orders'||nav==='exchange')?'':'none';
  const exNav=document.querySelector('.admin-nav-item[data-nav="exchange"]');
  if(exNav) exNav.style.display=dispatcher?'':'none';
  const etrnFiltersOn=typeof adminDocsEtrnUiEnabled==='function'?adminDocsEtrnUiEnabled():true;
  document.querySelectorAll('#admin-filters button.admin-filter-etrn').forEach(b=>{
    b.style.display=etrnFiltersOn?'':'none';
  });
  const sw=$('admin-park-ex');
  const title=$('admin-title');
  const showSwitch=(nav==='orders'||nav==='exchange') && dispatcher;
  if(sw){
    sw.hidden=!showSwitch;
    sw.querySelectorAll('[data-park-ex]').forEach(b=>{
      const on=(b.dataset.parkEx==='exchange' && nav==='exchange') || (b.dataset.parkEx==='park' && nav==='orders');
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on?'true':'false');
    });
  }
  if(title) title.classList.toggle('with-park-ex', showSwitch);
}
function setAdminNav(nav){
  try{
    window.__armadaNavPerf={nav:String(nav||''),t0:performance.now()};
  }catch(_){}
  if(!currentAdmin && !canAutoRestoreAdmin()){ show('admin-pin'); return; }
  const superOnlyNav={ 'connect-leads':1, social:1, activity:1, billing:1, entitlements:1, plans:1, runs:1 };
  if(superOnlyNav[nav]&&typeof adminSuperUiActive==='function'&&!adminSuperUiActive()){
    nav='orders';
  }
  closeAdminSidebar();
  if(nav==='catalogs'){ if(typeof cabinetSettingsFromHub!=='undefined') cabinetSettingsFromHub=false; openCatalogs(); return; }
  if(nav==='settings'){ if(typeof openCabinetSettings==='function') openCabinetSettings('hub'); return; }
  if(String(nav).startsWith('cab:')){ // разделы кабинета в меню: те же функции, что и вкладки (единый каркас)
    if(typeof cabinetFrameGoNav==='function'&&cabinetFrameGoNav(nav)) return;
    const v=nav.slice(4); if(v==='profile-company') openCatalogsFromCabinet('companies'); else openCabinetSettings(v); return;
  }
  if(nav==='connect-leads'){ openAdminConnectLeads(); return; }
  if(nav==='social'){ openAdminSocial(); return; }
  if(nav==='activity'){ openAdminActivity(); return; }
  if(nav==='billing'){ openAdminBilling(); return; }
  if(nav==='entitlements'){ openAdminEntitlements(); return; }
  if(nav==='plans'){ openAdminPlans(); return; }
  if(nav==='runs'){ openAdminRuns(); return; }
  if(nav==='links'){ openAdminLinks(); return; }
  if(nav==='documents'){ openAdminDocuments(); return; }
  if(nav==='customer-debts'){ if(typeof openAdminCustomerDebts==='function') openAdminCustomerDebts(); return; }
  if(nav==='payment-calendar'){ if(typeof openAdminPaymentCalendar==='function') openAdminPaymentCalendar(); return; }
  if(nav==='day-check'){ if(typeof window.openAdminDayCheck==='function') window.openAdminDayCheck(); return; }
  if(nav==='profile'){ openAdminProfile(); return; }
  if(nav==='eto') state.adminFilter='eto';
  else if(nav==='exchange') state.adminFilter='exchange';
  else {
    if(state.adminFilter==='eto'||state.adminFilter==='exchange') state.adminFilter='all';
  }
  document.querySelectorAll('#admin-filters button').forEach(x=>{
    x.classList.toggle('on', x.dataset.filter===(state.adminFilter||'all'));
  });
  show('admin');
  renderAdmin();
}
function updateAdminChrome(){
  if(typeof applyStaffRoleChrome==='function') setTimeout(applyStaffRoleChrome, 0); // №146: вид по роли (бухгалтер)
  const act=$('admin-activity');
  const conn=$('admin-connect-leads');
  const social=$('admin-social');
  const bill=$('admin-billing');
  const ent=$('admin-entitlements');
  const plans=$('admin-plans');
  const runs=$('admin-runs');
  if(act) act.style.display=adminSuperUiActive()?'':'none';
  if(conn) conn.style.display=adminSuperUiActive()?'':'none';
  if(social) social.style.display=adminSuperUiActive()?'':'none';
  if(bill) bill.style.display=adminSuperUiActive()?'':'none';
  if(ent) ent.style.display=adminSuperUiActive()?'':'none';
  if(plans) plans.style.display=adminSuperUiActive()?'':'none';
  if(runs) runs.style.display=adminSuperUiActive()?'':'none';
  const catNav=$('admin-catalogs');
  const linksNav=$('admin-links');
  if(catNav) catNav.style.display=(typeof shouldHideAdminCatalogsNav==='function'&&shouldHideAdminCatalogsNav())?'none':'';
  if(linksNav) linksNav.style.display=(typeof shouldHideAdminLinksNav==='function'&&shouldHideAdminLinksNav())?'none':'';
  const cabGear=$('admin-cabinet-settings-btn');
  if(cabGear){
    const showGear=!!currentAdmin&&(typeof canAccessCabinetSettingsHub==='function'?canAccessCabinetSettingsHub():true);
    cabGear.hidden=!showGear; document.querySelectorAll('.cab-nav-item').forEach(b=>{ b.style.display=showGear?'':'none'; });
  }
  if(typeof updateAdminConnectLeadsBadge==='function') updateAdminConnectLeadsBadge();
  if(typeof syncAdminAsDriverNav==='function') syncAdminAsDriverNav();
  const title=$('admin-title');
  const userEl=$('admin-sidebar-user');
  if(!currentAdmin){
    if(title) title.textContent='Рабочий стол логиста';
    if(userEl) userEl.textContent='';
  } else {
    const sp=findSpaceById(currentAdmin.spaceId);
    const firm=sp?sp.name:currentAdmin.name;
    const section=state.adminFilter==='eto'?'ЕТО'
      : state.adminFilter==='exchange'?'Биржа'
      : 'Рабочий стол логиста';
    if(title){
      let t=section;
      const superCabPick=typeof isSuperAdmin==='function'&&isSuperAdmin();
      if(!superCabPick){
        if(adminSuperUiActive()&&(section==='Рабочий стол логиста'||section==='Биржа')) t=`${section} · ${adminOwnerFilterLabel()}`;
        else if(superAdminCabinetViewActive()&&(section==='Рабочий стол логиста'||section==='Биржа')) t=`${section} · ${adminOwnerFilterLabel()}`;
      }
      title.textContent=t;
    }
    syncAdminParkHintBtn();
    const kind=typeof currentLogistKind==='function'?currentLogistKind():'';
    const kindLabel=kind==='broker'?'диспетчер':'';
    if(userEl) userEl.textContent=`${currentAdmin.name}${firm&&firm!==currentAdmin.name?' · '+firm:''}${kindLabel?' · '+kindLabel:''}`;
    const topSub=$('admin-topbar-brand-sub');
    if(topSub) topSub.textContent=`${firm||'Кабинет'} · ${currentAdmin.name}`;
    syncAdminNotifyToggle();
    updateAdminInboxBadge();
    updateAdminInboxBanner();
    const etoNav=document.querySelector('.admin-nav-item[data-nav="eto"]');
    const hasPark=typeof companyHasOwnPark==='function' && companyHasOwnPark(typeof currentOwnCompany==='function'?currentOwnCompany():null);
    if(etoNav) etoNav.style.display=hasPark?'':'none';
  }
  syncAdminNav();
  paintAdminOwnerFilters();
  paintAdminSuperCabinetBanner();
  syncAdminProfileNavLabels();
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
}
