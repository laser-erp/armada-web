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
  const r=typeof orderCarrierAmountRub==='function'?orderCarrierAmountRub(o):(typeof selectedRate==='function'?selectedRate(o):(o.rateCash!=null?o.rateCash:null));
  if(!(r>0)) return '—';
  return typeof fmt==='function'?`${fmt(r)} ₽`:String(r);
}


/* ===== Единый стиль /o (Вариант 1): иконки меню, топбар, крошка, шапка страницы ===== */
function ownerDriverNavIco(inner) {
  return `<span class="tab-ico od-nav-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg></span>`;
}
function ownerDriverNavHtml() {
  return `<span class="owner-driver-nav-cap" aria-hidden="true">Работа</span>
      <button type="button" id="od-nav-home" class="on" aria-current="page">${ownerDriverNavIco('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>')}Главная</button>
      <button type="button" id="od-nav-trips">${ownerDriverNavIco('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>')}Рейсы</button>
      <button type="button" id="od-nav-create">${ownerDriverNavIco('<path d="M12 5v14M5 12h14"/>')}Создать</button>
      <button type="button" id="od-nav-exchange">${ownerDriverNavIco('<path d="m8 3-4 4 4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>')}Биржа</button>
      <span class="owner-driver-nav-cap" aria-hidden="true">Кабинет</span>
      <button type="button" id="od-nav-vehicle" class="owner-driver-nav-in-more" hidden>${ownerDriverNavIco('<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>')}Машина</button>
      <button type="button" id="od-nav-counterparties" class="owner-driver-nav-in-more" hidden>${ownerDriverNavIco('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>')}Контрагенты</button>
      <button type="button" id="od-nav-tariff" class="owner-driver-nav-in-more owner-driver-only-desktop">${ownerDriverNavIco('<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>')}Мой тариф</button>
      <button type="button" id="od-nav-profile">${ownerDriverNavIco('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>')}Профиль</button>
      <button type="button" id="od-nav-more" class="owner-driver-only-mobile" aria-expanded="false">${ownerDriverNavIco('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>')}Ещё</button>`;
}
function ownerDriverTopbarHtml() {
  const help = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`;
  const prof = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
  const plus = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
  const logo = `<span class="od-mhead-logo" aria-hidden="true"><img src="/brand/armada-mark.svg" alt="" width="22" height="22" /></span>`;
  return `<header class="od-topbar" aria-label="Верхняя панель">
      <div class="od-crumb"><span class="od-crumb-root">Кабинет</span><span class="od-crumb-sep">/</span><b id="owner-driver-crumb">Главная</b></div>
      <div class="od-topbar-actions">
        <a class="od-topbtn" href="/help.html" target="_blank" rel="noopener" title="Помощь" aria-label="Помощь">${help}</a>
        <button type="button" class="od-topbtn" id="od-top-profile" title="Профиль" aria-label="Профиль">${prof}</button>
        <button type="button" class="primary od-top-create" id="od-top-create">${plus}<span>Создать заказ</span></button>
      </div>
    </header>
    <header class="od-mhead" aria-label="Кабинет частного перевозчика">
      ${logo}
      <div class="od-mhead-text"><div class="od-mhead-firm" id="od-m-firm">Частный перевозчик</div><div class="od-mhead-sub" id="od-m-sub">Частный перевозчик</div></div>
      <span class="od-mhead-bell" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg></span>
    </header>`;
}
function ownerDriverWireTopbar() {
  const createBtn = $('od-top-create');
  if (createBtn && !createBtn.onclick) createBtn.onclick = () => ownerDriverShowView('create');
  const profBtn = $('od-top-profile');
  if (profBtn && !profBtn.onclick) profBtn.onclick = () => ownerDriverShowView('profile');
}
function ownerDriverEnsureTopbar(main) {
  if (!main) return;
  if (!main.querySelector('.od-topbar')) {
    const view = main.querySelector('#owner-driver-view');
    const wrap = document.createElement('div');
    wrap.innerHTML = ownerDriverTopbarHtml();
    const frag = document.createDocumentFragment();
    while (wrap.firstChild) frag.appendChild(wrap.firstChild);
    if (view && view.parentNode === main) main.insertBefore(frag, view);
    else main.appendChild(frag);
  }
  ownerDriverWireTopbar();
}
const OWNER_DRIVER_VIEW_META = {
  home: { title: 'Главная', sub: 'Смена, показатели дня и активные рейсы.' },
  trips: { title: 'Рейсы', sub: 'Рейсы вашей фирмы: активные и закрытые, документы и продолжение рейса.' },
  create: { title: 'Создать заказ', sub: 'Заказчик, цена и адреса загрузки и выгрузки.' },
  exchange: { title: 'Биржа', sub: 'Чужие заявки — «Взять». Свои открытые рейсы — «Выставить на биржу».' },
  vehicle: { title: 'Машина', sub: 'Параметры ТС, топливо, ТО и документы.' },
  counterparties: { title: 'Контрагенты', sub: 'Только ваша фирма. Чужие кабинеты не показываются.' },
  tariff: { title: 'Мой тариф', sub: 'Текущий тариф, оплата и подключённые модули.' },
  profile: { title: 'Профиль', sub: 'Настройки кабинета, реквизиты и почта для восстановления PIN.' },
  requisites: { title: 'Реквизиты', sub: 'Реквизиты вашей фирмы для документов.' },
  settings: { title: 'Настройки расчёта', sub: 'Параметры расчёта и ставок.' },
  theme: { title: 'Оформление кабинета', sub: 'Оформление и брендирование кабинета.' },
  'doc-expiry': { title: 'Сроки документов', sub: 'Напоминания об истечении сроков документов.' },
  'counterparty-edit': { title: 'Контрагент', sub: 'Карточка контрагента вашей фирмы.' },
};
function ownerDriverViewMeta(view) {
  return OWNER_DRIVER_VIEW_META[view] || { title: '', sub: '' };
}
function ownerDriverDecorateView(view) {
  const el = $('owner-driver-view');
  if (!el) return;
  const key = view || el.dataset.odView || 'home';
  el.dataset.odView = key;
  if (el.querySelector(':scope > .od-page-head')) return;
  const h2 = el.querySelector(':scope > .owner-driver-h2');
  if (!h2) return;
  const co = typeof ownerDriverOwnCompany === 'function' ? ownerDriverOwnCompany() : null;
  const firm = co && co.name ? esc(co.name) : '';
  const meta = ownerDriverViewMeta(key);
  const wrap = document.createElement('div');
  wrap.className = 'od-page-head';
  const left = document.createElement('div');
  left.className = 'od-page-head-l';
  left.innerHTML = `<div class="od-eyebrow"><span class="od-eyebrow-dot" aria-hidden="true"></span>Кабинет${firm ? ' · ' + firm : ''}</div>`;
  h2.parentNode.insertBefore(wrap, h2);
  left.appendChild(h2);
  h2.classList.add('od-page-title');
  if (meta.sub) {
    const p = document.createElement('p');
    p.className = 'od-page-sub';
    p.textContent = meta.sub;
    left.appendChild(p);
  }
  wrap.appendChild(left);
}
function ownerDriverUpdateChrome(view) {
  const meta = ownerDriverViewMeta(view);
  const crumb = $('owner-driver-crumb');
  if (crumb && meta.title) crumb.textContent = meta.title;
  ownerDriverDecorateView(view);
}
function ownerDriverEnsureViewObserver() {
  const el = $('owner-driver-view');
  if (!el || el.dataset.odObs === '1') return;
  el.dataset.odObs = '1';
  try {
    const mo = new MutationObserver(() => {
      if (!el.querySelector(':scope > .od-page-head')) ownerDriverDecorateView(el.dataset.odView || 'home');
    });
    mo.observe(el, { childList: true });
  } catch (_) {}
}
function upgradeOwnerDriverNavIfNeeded(){
  const nav=document.querySelector('.owner-driver-nav');
  if(!nav) return;
  if($('od-nav-exchange')&&$('od-nav-profile')&&$('od-nav-more')) return;
  delete nav.dataset.odWired;
  nav.innerHTML=ownerDriverNavHtml();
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
      if(open){
        ownerDriverNavIds().forEach((id)=>{ if(id!=='od-nav-more'){ const b=$(id); if(b) b.classList.remove('on'); } });
        more.classList.add('on');
      } else {
        ownerDriverSyncMoreMenuActive();
      }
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
    foot.innerHTML=`<a class="owner-driver-sidefoot-link" id="od-nav-help" href="/help.html" target="_blank" rel="noopener"><span class="od-foot-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg></span>Помощь</a><button type="button" class="secondary owner-driver-logout" id="od-nav-logout"><span class="od-foot-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></span>Выход</button>`;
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
      main.innerHTML=ownerDriverTopbarHtml()+'<div id="owner-driver-view" class="owner-driver-view"></div>';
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
  ownerDriverEnsureTopbar($('owner-driver-main'));
  ownerDriverEnsureViewObserver();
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
    nav.innerHTML=ownerDriverNavHtml();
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

function ownerDriverSyncMoreMenuActive(){
  const view=($('owner-driver-view')||{}).dataset?$('owner-driver-view').dataset.odView:'home';
  const map={home:'od-nav-home',trips:'od-nav-trips',create:'od-nav-create',exchange:'od-nav-exchange',vehicle:'od-nav-vehicle',counterparties:'od-nav-counterparties',tariff:'od-nav-tariff',profile:'od-nav-profile'};
  ownerDriverSetNav(map[view]||'od-nav-home');
  ownerDriverSyncMobileNav(view);
}

function ownerDriverSyncMobileNav(view){
  if(typeof ownerDriverIsDesktop==='function'&&ownerDriverIsDesktop()) return;
  const inMore=view==='vehicle'||view==='counterparties'||view==='tariff';
  const more=$('od-nav-more');
  if(more){
    more.classList.toggle('on',inMore);
    if(inMore) more.setAttribute('aria-current','page'); else more.removeAttribute('aria-current');
  }
  if(inMore){
    ['od-nav-vehicle','od-nav-counterparties','od-nav-tariff','od-nav-profile'].forEach((id)=>{const b=$(id); if(b) b.classList.remove('on');});
  }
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
  ownerDriverEnsureTopbar(main);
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

