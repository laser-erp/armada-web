/* Кабинет ТК (admin): paintAdminSuperCabinetBanner, exitSuperCabinetViewMode, onSuperCabinetFilterPicked … — перенесено из admin.js без изменений, фаза 7.4. */
/* Вариант 1 (task-34): тёмный бар «Режим суперадмина» с переключателем кабинетов и кнопками
   «Войти в кабинет» / «Настроить» (paintSuperModeBar) + общие хелперы KPI/действий супер-экранов.
   Бизнес-логика не меняется: вход в кабинет — через applySuperAdminOwnerFilter (как в пикере),
   «Настроить» — через openSuperCabinetSetup (как и раньше). */
function paintAdminSuperCabinetBanner(){
  if(typeof paintRolePreviewBanner==='function'){ paintRolePreviewBanner(); }
  else if(typeof paintSuperModeBar==='function'){ paintSuperModeBar(); }
  else{
    const bar=$('admin-super-cabinet-bar');
    if(bar){ bar.hidden=true; bar.innerHTML=''; }
  }
  if(typeof syncAdminSuperElevateChrome==='function') syncAdminSuperElevateChrome();
}
function exitSuperCabinetViewMode(){
  state.adminOwnerFilter='all';
  if(document.querySelector('#admin-billing-screen.show')
    ||document.querySelector('#admin-activity-screen.show')
    ||document.querySelector('#admin-connect-leads-screen.show')
    ||document.querySelector('#admin-social-screen.show')
    ||document.querySelector('#admin-plans-screen.show')
    ||document.querySelector('#admin-runs-screen.show')
    ||document.querySelector('#admin-entitlements-screen.show')
    ||document.querySelector('#admin-profile-screen.show')){
    show('admin');
    if(typeof renderAdmin==='function') renderAdmin();
  }
  updateAdminChrome();
  if(typeof renderAdmin==='function') renderAdmin();
}
function onSuperCabinetFilterPicked(){
  if(typeof superAdminCabinetViewActive==='function'&&superAdminCabinetViewActive()){
    if(document.querySelector('#admin-billing-screen.show')
      ||document.querySelector('#admin-activity-screen.show')
      ||document.querySelector('#admin-connect-leads-screen.show')
      ||document.querySelector('#admin-social-screen.show')
      ||document.querySelector('#admin-plans-screen.show')
      ||document.querySelector('#admin-runs-screen.show')
      ||document.querySelector('#admin-entitlements-screen.show')
      ||document.querySelector('#admin-profile-screen.show')){
      show('admin');
    }
  }
  updateAdminChrome();
}
function updateAdminConnectLeadsBadge(){
  const badge=$('admin-connect-leads-badge');
  if(!badge) return;
  const n=typeof pendingConnectLeadsCount==='function'?pendingConnectLeadsCount():0;
  if(n>0){ badge.hidden=false; badge.textContent=String(n); }
  else { badge.hidden=true; badge.textContent=''; }
}
function wireCustomerPortalLeadButtons(root, rerender){
  if(!root) return;
  root.querySelectorAll('.lead-open-order-btn').forEach(b=>b.onclick=()=>{
    const id=b.dataset.orderId;
    if(!id) return;
    if(typeof openDetail==='function') openDetail(id);
  });
  root.querySelectorAll('.lead-done-btn').forEach(b=>b.onclick=()=>{
    if(!adminSuperUiActive()) return;
    const id=b.dataset.leadId;
    if(!id||typeof markCustomerPortalLeadDone!=='function') return;
    markCustomerPortalLeadDone(id);
    if(typeof rerender==='function') rerender();
    updateAdminConnectLeadsBadge();
  });
}
function openAdminConnectLeads(){
  if(!adminSuperUiActive()){ alert('Доступно только супер админу'); return; }
  renderAdminConnectLeads();
  show('admin-connect-leads-screen');
}

/* ===== Вариант 1 (task-34): общие компоненты супер-экранов ===== */

/** KPI-плитки (реальные числа): items = [{v, u, l, tone}] */
function supKpiHtml(items){
  const list=(items||[]).filter(Boolean);
  if(!list.length) return '';
  const ic=(tone)=>{
    const c=tone==='green'?'green':tone==='blue'?'blue':tone==='red'?'red':'';
    const svg=tone==='red'
      ? '<path d="M3 8h11v8H3z"/><path d="M14 10h3l3 3v3h-6v-6z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'
      : tone==='green'
        ? '<path d="M20 6L9 17l-5-5"/>'
        : tone==='blue'
          ? '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>'
          : '<path d="M4 21V6l8-3 8 3v15"/><path d="M9 21v-6h6v6"/>';
    return `<span class="kpi-ic${c?' '+c:''}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg></span>`;
  };
  return `<div class="sup-kpis" role="list">${list.map((k)=>`<div class="sup-kpi" role="listitem">${ic(k.tone)}<div class="kpi-t"><div class="kpi-v">${esc(String(k.v))} <small>${esc(k.u||'')}</small></div><div class="kpi-l">${esc(k.l||'')}</div></div></div>`).join('')}</div>`;
}

/** Реальные (не тестовые) кабинеты для бара. */
function supBarRealSpaces(){
  const list=(typeof state!=='undefined'&&state&&state.spaces||[]).filter((sp)=>sp&&!(typeof isTestSpaceForSuperAdmin==='function'&&isTestSpaceForSuperAdmin(sp)));
  const arm=typeof findArmadaSpaceForPicker==='function'?findArmadaSpaceForPicker():null;
  list.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ru'));
  if(arm&&arm.id){ const rest=list.filter((s)=>s.id!==arm.id); return [arm].concat(rest); }
  return list;
}

/** «Войти в кабинет»: ТК — существующий механизм выбора кабинета (applySuperAdminOwnerFilter,
 *  он же запускает просмотр кабинета как роль); частный перевозчик — вход /o/. */
function supEnterCabinet(spaceId){
  const sp=(state.spaces||[]).find((s)=>s&&s.id===spaceId);
  if(!sp) return;
  if(sp.cabinetKind==='owner_driver'){
    try{ window.open('/o/','_blank','noopener'); }catch(_){ location.href='/o/'; }
    return;
  }
  if(typeof applySuperAdminOwnerFilter==='function'){
    applySuperAdminOwnerFilter(spaceId, function(){
      show('admin');
      if(typeof renderAdmin==='function') renderAdmin();
    });
  }
}

/** Высота топбара+бара → отступ контента супер-экранов (--sup-content-top). */
function syncSuperBarMetrics(){
  try{
    const top=document.querySelector('#admin .admin-topbar');
    const bar=document.getElementById('admin-super-cabinet-bar');
    const tb=top?top.getBoundingClientRect():null;
    const br=bar&&!bar.hidden?bar.getBoundingClientRect():null;
    const bottom=Math.max(tb?tb.bottom:0, br?br.bottom:0, 56);
    document.documentElement.style.setProperty('--sup-content-top',Math.round(bottom)+'px');
  }catch(_){}
}

/** Тёмный бар «Режим суперадмина»: переключатель кабинетов, «Войти в кабинет», «Настроить». */
function paintSuperModeBar(){
  const bar=$('admin-super-cabinet-bar');
  if(!bar) return;
  if(typeof armadaRolePreviewActive==='function'&&armadaRolePreviewActive()) return; // полосу рисует role-preview
  if(typeof isSuperAdmin!=='function'||!isSuperAdmin()){
    bar.hidden=true; bar.innerHTML='';
    if(document.body) document.body.classList.remove('super-bar-on');
    syncSuperBarMetrics();
    return;
  }
  const cur=state.adminOwnerFilter||'all';
  const real=supBarRealSpaces();
  const total=real.length;
  const curSp=real.find((sp)=>sp.id===cur)||null;
  const pills=[`<button type="button" class="sup-pill${cur==='all'?' on':''}" data-sup-pick="all"${cur==='all'?' aria-current="true"':''}>Все кабинеты <span class="cnt">${total}</span></button>`]
    .concat(real.slice(0,7).map((sp)=>`<button type="button" class="sup-pill${cur===sp.id?' on':''}" data-sup-pick="${esc(sp.id)}" title="${esc(sp.name)}"${cur===sp.id?' aria-current="true"':''}>${esc(sp.name)}${sp.cabinetKind==='owner_driver'?' <span class="tag">частник</span>':''}</button>`));
  const enterBtns=real.slice(0,7).map((sp)=>{
    const owner=sp.cabinetKind==='owner_driver';
    return `<button type="button" class="sup-enter-btn${cur===sp.id?' on':''}" data-sup-enter="${esc(sp.id)}" title="Войти в кабинет: ${esc(sp.name)}">${esc(sp.name)} <span class="tag">${owner?'/o':'/a'}</span> <span class="arr" aria-hidden="true">→</span></button>`;
  }).join('');
  const setupTarget=cur!=='all'&&cur!=='_none'&&curSp?cur:(real[0]&&real[0].id)||'';
  const setupLabel=curSp?`Настроить`:'Настроить';
  const rightText=cur==='all'
    ? `Данные всех ${total} кабинетов · сводка платформы`
    : (curSp?`Кабинет: ${esc(curSp.name)}`:'Кабинет не выбран');
  bar.hidden=false;
  bar.innerHTML=`<div class="sup-modebar">
    <div class="sup-modebar-in">
      <div class="sup-modebar-l1">
        <span class="sup-modebar-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>Режим суперадмина</span>
        <span class="sup-modebar-what">Что смотрим:</span>
        <div class="sup-modebar-pills" role="tablist" aria-label="Кабинет для просмотра">${pills.join('')}</div>
        <span class="sup-modebar-right">${rightText}</span>
      </div>
      <div class="sup-modebar-l2">
        <span class="sup-modebar-cap">Вход в кабинет</span>
        <div class="sup-modebar-enters">${enterBtns}</div>
        <div class="sup-modebar-actions">
          ${setupTarget?`<button type="button" class="sup-setup-btn" data-sup-setup-bar="${esc(setupTarget)}">Настроить</button>`:''}
          <span class="sup-modebar-note">Права суперадмина сохраняются${cur!=='all'?` · <button type="button" class="sup-link" data-sup-pick="all">ко всем кабинетам</button>`:''}</span>
        </div>
      </div>
    </div>
  </div>`;
  if(document.body) document.body.classList.add('super-bar-on');
  syncSuperBarMetrics();
}

/** Делегированные действия супер-экранов: обновить, вкладка «Создать», «Войти в кабинет», «Настроить», пилюли бара. */
(function wireSuperVariant1(){
  if(typeof document==='undefined'||typeof window==='undefined'||window.__supV1Wired) return;
  window.__supV1Wired=true;
  document.addEventListener('click',function(e){
    const t=e.target&&e.target.closest?e.target.closest('[data-sup-refresh],[data-sup-ent-tab],[data-sup-enter],[data-sup-setup-bar],[data-sup-pick]'):null;
    if(!t) return;
    if(t.hasAttribute('data-sup-refresh')){
      e.preventDefault();
      const k=t.getAttribute('data-sup-refresh');
      if(k==='entitlements'&&typeof renderAdminEntitlements==='function') renderAdminEntitlements();
      else if(k==='connect-leads'&&typeof renderAdminConnectLeads==='function') renderAdminConnectLeads();
      else if(k==='billing'&&typeof renderAdminBilling==='function') renderAdminBilling();
      else if(k==='activity'&&typeof renderAdminActivity==='function') renderAdminActivity();
      else if(k==='social'&&typeof renderAdminSocial==='function') renderAdminSocial();
      return;
    }
    if(t.hasAttribute('data-sup-ent-tab')){
      e.preventDefault();
      const want=t.getAttribute('data-sup-ent-tab');
      const btn=document.querySelector('#entitlements-form [data-ent-tab="'+want+'"]');
      if(btn&&typeof btn.click==='function') btn.click();
      return;
    }
    if(t.hasAttribute('data-sup-enter')){
      e.preventDefault(); e.stopPropagation();
      supEnterCabinet(t.getAttribute('data-sup-enter'));
      return;
    }
    if(t.hasAttribute('data-sup-setup-bar')){
      e.preventDefault();
      if(typeof openSuperCabinetSetup==='function') openSuperCabinetSetup(t.getAttribute('data-sup-setup-bar'));
      return;
    }
    if(t.hasAttribute('data-sup-pick')){
      e.preventDefault();
      const v=t.getAttribute('data-sup-pick')||'all';
      if(typeof applySuperAdminOwnerFilter==='function'){
        applySuperAdminOwnerFilter(v,function(){
          if(typeof paintSuperModeBar==='function') paintSuperModeBar();
        });
      }
      return;
    }
  });
  window.addEventListener('resize',function(){ syncSuperBarMetrics(); });
})();
