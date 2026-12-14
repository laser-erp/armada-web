/* АРМАДА owner-driver-cabinet — блок 03 */
function ownerDriverParseNum(raw){
  const n=+String(raw||'').replace(',','.').trim();
  return n>0&&!Number.isNaN(n)?n:null;
}

function ownerDriverMyOrders(){
  const list=typeof allOrders==='function'?allOrders():[];
  return list.filter(o=>o&&typeof orderBelongsToDriver==='function'&&orderBelongsToDriver(o)&&!o.onExchange);
}

function ownerDriverOrderKm(o){
  if(!o) return null;
  if(o.loadedKm!=null) return o.loadedKm;
  if(o.startOdometer!=null&&o.endOdometer!=null) return Math.max(0,o.endOdometer-o.startOdometer);
  if(o.departOdometer!=null&&o.endOdometer!=null) return Math.max(0,o.endOdometer-o.departOdometer);
  return null;
}

function ownerDriverOrderPriceLabel(o){
  const r=typeof selectedRate==='function'?selectedRate(o):(o.rateCash!=null?o.rateCash:null);
  if(r==null||r==='') return '—';
  return typeof fmt==='function'?`${fmt(r)} ₽`:String(r);
}

function upgradeOwnerDriverNavIfNeeded(){
  const nav=document.querySelector('.owner-driver-nav');
  if(!nav) return;
  if($('od-nav-exchange')&&$('od-nav-profile')&&$('od-nav-more')) return;
  delete nav.dataset.odWired;
  nav.innerHTML=`
      <button type="button" id="od-nav-home" class="on" aria-current="page"><span class="tab-ico" aria-hidden="true">●</span>Главная</button>
      <button type="button" id="od-nav-trips"><span class="tab-ico" aria-hidden="true">☰</span>Рейсы</button>
      <button type="button" id="od-nav-create"><span class="tab-ico" aria-hidden="true">＋</span>Создать</button>
      <button type="button" id="od-nav-exchange"><span class="tab-ico" aria-hidden="true">⇄</span>Биржа</button>
      <button type="button" id="od-nav-vehicle" class="owner-driver-nav-in-more" hidden><span class="tab-ico" aria-hidden="true">🚛</span>Машина</button>
      <button type="button" id="od-nav-counterparties" class="owner-driver-nav-in-more" hidden><span class="tab-ico" aria-hidden="true">◎</span>Контр.</button>
      <button type="button" id="od-nav-tariff" class="owner-driver-nav-in-more owner-driver-only-desktop"><span class="tab-ico" aria-hidden="true">★</span>Тариф</button>
      <button type="button" id="od-nav-profile"><span class="tab-ico" aria-hidden="true">👤</span>Профиль</button>
      <button type="button" id="od-nav-more" class="owner-driver-only-mobile" aria-expanded="false"><span class="tab-ico" aria-hidden="true">⋯</span>Ещё</button>`;
  ownerDriverWireNavButtons(nav);
  ownerDriverEnsureMoreMenu(nav);
  ownerDriverSyncModuleNav();
}

function ownerDriverWireNavButtons(nav){
  if(!nav) return;
  nav.dataset.odWired='1';
  $('od-nav-home').onclick=()=>ownerDriverShowView('home');
  $('od-nav-trips').onclick=()=>ownerDriverShowView('trips');
  $('od-nav-create').onclick=()=>ownerDriverShowView('create');
  $('od-nav-exchange').onclick=()=>ownerDriverShowView('exchange');
  $('od-nav-vehicle').onclick=()=>ownerDriverShowView('vehicle');
  $('od-nav-counterparties').onclick=()=>ownerDriverShowView('counterparties');
  $('od-nav-tariff').onclick=()=>ownerDriverShowView('tariff');
  $('od-nav-profile').onclick=()=>ownerDriverShowView('profile');
  const more=$('od-nav-more');
  const menu=ownerDriverEnsureMoreMenu(nav);
  if(more&&menu){
    more.onclick=(e)=>{
      e.stopPropagation();
      const open=menu.hidden;
      menu.hidden=!open;
      more.setAttribute('aria-expanded',open?'true':'false');
    };
  }
  ownerDriverSyncMoreMenuModules();
}

function ownerDriverEnsureSidebarFoot(sidebar){
  if(!sidebar) return;
  let foot=sidebar.querySelector('.owner-driver-sidebar-foot');
  if(!foot){
    foot=document.createElement('div');
    foot.className='owner-driver-sidebar-foot';
    foot.innerHTML='<button type="button" class="secondary owner-driver-logout" id="od-nav-logout">Выход</button>';
    sidebar.appendChild(foot);
  }
  // кнопку берём из самого foot: пока sidebar не в документе, $('od-nav-logout') = null и «Выход» оставался без обработчика (№171)
  const btn=foot.querySelector('#od-nav-logout');
  if(btn&&!btn.onclick) btn.onclick=()=>{ if(typeof leaveDriverMode==='function') leaveDriverMode(); };
}

function ownerDriverEnsureLayoutShell(driver){
  let shell=$('owner-driver-shell');
  if(!shell){
    shell=document.createElement('div');
    shell.id='owner-driver-shell';
    shell.className='owner-driver-shell';
    const sidebar=document.createElement('aside');
    sidebar.className='owner-driver-sidebar';
    sidebar.setAttribute('aria-label','Меню частного перевозчика');
    const head=document.createElement('div');
    head.id='owner-driver-sidebar-head';
    head.className='owner-driver-sidebar-head';
    sidebar.appendChild(head);
    ownerDriverEnsureSidebarFoot(sidebar);
    shell.appendChild(sidebar);
    let main=$('owner-driver-main');
    if(!main){
      main=document.createElement('div');
      main.id='owner-driver-main';
      main.className='owner-driver-main';
      main.hidden=true;
      main.innerHTML='<div id="owner-driver-view" class="owner-driver-view"></div>';
    }
    shell.appendChild(main);
    const chat=$('chat');
    if(chat&&chat.parentNode) chat.parentNode.insertBefore(shell, chat);
    else driver.appendChild(shell);
  } else {
    const sidebar=shell.querySelector('.owner-driver-sidebar');
    ownerDriverEnsureSidebarFoot(sidebar);
    const main=$('owner-driver-main');
    if(main&&main.parentElement!==shell) shell.appendChild(main);
  }
  const sidebar=shell.querySelector('.owner-driver-sidebar');
  const nav=driver.querySelector('.owner-driver-nav');
  if(sidebar&&nav&&nav.parentElement!==sidebar){
    const foot=sidebar.querySelector('.owner-driver-sidebar-foot');
    sidebar.insertBefore(nav, foot);
  }
  ownerDriverSyncSidebarHead();
}

function ensureOwnerDriverShellDom(){
  const driver=$('driver');
  if(!driver) return;
  upgradeOwnerDriverNavIfNeeded();
  ownerDriverEnsureLayoutShell(driver);

  let nav=driver.querySelector('.owner-driver-nav');
  if(!nav){
    nav=document.createElement('nav');
    nav.className='driver-tabbar driver-nav owner-driver-nav';
    nav.setAttribute('aria-label','Частный перевозчик');
    nav.hidden=true;
    nav.innerHTML=`
      <button type="button" id="od-nav-home" class="on" aria-current="page"><span class="tab-ico" aria-hidden="true">●</span>Главная</button>
      <button type="button" id="od-nav-trips"><span class="tab-ico" aria-hidden="true">☰</span>Рейсы</button>
      <button type="button" id="od-nav-create"><span class="tab-ico" aria-hidden="true">＋</span>Создать</button>
      <button type="button" id="od-nav-exchange"><span class="tab-ico" aria-hidden="true">⇄</span>Биржа</button>
      <button type="button" id="od-nav-vehicle" class="owner-driver-nav-in-more" hidden><span class="tab-ico" aria-hidden="true">🚛</span>Машина</button>
      <button type="button" id="od-nav-counterparties" class="owner-driver-nav-in-more" hidden><span class="tab-ico" aria-hidden="true">◎</span>Контр.</button>
      <button type="button" id="od-nav-tariff" class="owner-driver-nav-in-more owner-driver-only-desktop"><span class="tab-ico" aria-hidden="true">★</span>Тариф</button>
      <button type="button" id="od-nav-profile"><span class="tab-ico" aria-hidden="true">👤</span>Профиль</button>
      <button type="button" id="od-nav-more" class="owner-driver-only-mobile" aria-expanded="false"><span class="tab-ico" aria-hidden="true">⋯</span>Ещё</button>`;
    const sidebar=$('owner-driver-shell')?.querySelector('.owner-driver-sidebar');
    if(sidebar){
      const foot=sidebar.querySelector('.owner-driver-sidebar-foot');
      sidebar.insertBefore(nav, foot);
    } else driver.appendChild(nav);
  }
  ownerDriverWireNavButtons(nav);
  ownerDriverEnsureMoreMenu(nav);
  ownerDriverSyncModuleNav();
}

function ownerDriverSetNav(activeId){
  ownerDriverNavIds().forEach(id=>{
    const b=$(id); if(!b) return;
    const on=id===activeId;
    b.classList.toggle('on', on);
    if(on) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
}

function ownerDriverActivateUi(){
  const driver=$('driver');
  if(!driver) return;
  ensureOwnerDriverShellDom();
  driver.classList.add('owner-driver-active');
  ownerDriverSetHandoffClass(false);
  const nav=driver.querySelector('.owner-driver-nav');
  if(nav) nav.hidden=false;
  const main=$('owner-driver-main');
  if(main) main.hidden=false;
  ownerDriverSyncModuleNav();
  ownerDriverSyncSidebarHead();
  ownerDriverShowView('home');
}

function ownerDriverDeactivateUi(){
  const driver=$('driver');
  if(!driver) return;
  driver.classList.remove('owner-driver-active');
  const nav=driver.querySelector('.owner-driver-nav');
  if(nav) nav.hidden=true;
  const main=$('owner-driver-main');
  if(main) main.hidden=true;
}

