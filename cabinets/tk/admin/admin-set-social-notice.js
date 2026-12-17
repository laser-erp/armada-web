/* Кабинет ТК (admin): setSocialNotice, ensureMaxAutoTick, openAdminSocial … — перенесено из admin.js без изменений, фаза 7.4. */
function setSocialNotice(msg,isErr){
  adminSocialNotice=msg?{msg:String(msg), err:!!isErr}:null;
  const el=$('social-notice');
  if(!el) return;
  el.hidden=!msg;
  el.textContent=msg||'';
  el.className='hint max-status-banner'+(isErr?' err-hint':' ok');
}
function ensureMaxAutoTick(){
  if(window.__armadaMaxTick) return;
  window.__armadaMaxTick=setInterval(async()=>{
    try{
      if(typeof adminSuperUiActive!=='function'||!adminSuperUiActive()) return;
      if(typeof marketingMaxPublishScheduled!=='function') return;
      const mm=state.marketingMax;
      if(!mm||!mm.bot||!mm.bot.enabled||!mm.bot.token||!mm.bot.chatId) return;
      const due=(mm.queue||[]).filter(p=>p&&p.status==='scheduled'&&p.scheduledAt&&new Date(p.scheduledAt).getTime()<=Date.now());
      if(!due.length) return;
      const r=await marketingMaxPublishScheduled();
      if(r&&r.published){
        const now=Date.now();
        due.forEach(p=>{ if(new Date(p.scheduledAt).getTime()<=now){ p.status='published'; p.publishedAt=new Date().toISOString(); p.error=''; } });
        setSocialNotice('В канал ушло отложенных: '+r.published, false);
        if($('social-form')) renderAdminSocial();
      }else if(r&&r.failed){
        setSocialNotice('Отложенный пост не ушёл. В очереди будет текст ошибки.', true);
        if($('social-form')) renderAdminSocial();
      }
    }catch(e){
      setSocialNotice(String(e.message||e), true);
    }
  }, 20000);
}
function openAdminSocial(){
  if(!adminSuperUiActive()){ alert('Доступно только супер админу'); return; }
  if(!['max','tg','vk','settings'].includes(adminSocialTab)) adminSocialTab='max';
  ensureMaxAutoTick();
  renderAdminSocial();
  show('admin-social-screen');
}
function renderAdminSocial(){
  const form=$('social-form');
  if(!form) return;
  const tab=adminSocialTab||'max';
  const tabBtn=(id,label)=>`<button type="button" data-social-tab="${id}" class="${tab===id?'on':''}">${label}</button>`;
  let body='';
  if(tab==='max') body=marketingMaxPostsPanelHtml();
  else if(tab==='tg') body=marketingSocialTelegramBlockHtml();
  else if(tab==='vk') body=marketingSocialVkBlockHtml();
  else body=marketingSocialSettingsPanelHtml();
  form.innerHTML=`
    <p class="cat-panel-hint sup-social-intro">Входящие лиды — «Заявки на подключение»; перевозки — канбан «Входящие».</p>
    <div class="cat-tabs sup-tabs" id="social-tabs" role="tablist" aria-label="Соцсети">
      ${tabBtn('max','MAX')}
      ${tabBtn('tg','Telegram')}
      ${tabBtn('vk','VK')}
      ${tabBtn('settings','Настройки')}
    </div>
    <p class="hint max-status-banner ${adminSocialNotice&&adminSocialNotice.err?'err-hint':'ok'}" id="social-notice" ${adminSocialNotice?'':'hidden'}>${esc(adminSocialNotice?adminSocialNotice.msg:'')}</p>
    <div class="sup-social-body">${body}</div>`;
  $('social-back').onclick=()=>{ show('admin'); renderAdmin(); };
  document.querySelectorAll('#social-tabs [data-social-tab]').forEach(btn=>{
    btn.onclick=()=>{
      adminSocialTab=btn.getAttribute('data-social-tab')||'max';
      renderAdminSocial();
    };
  });
  if(tab==='max'){
    wireMaxPostEditorControls(renderAdminSocial);
    $('max-bot-tick')&&($('max-bot-tick').onclick=async()=>{
      if(typeof marketingMaxPublishScheduled!=='function'){ setMaxPostEditorStatus('API недоступен', true); return; }
      setMaxPostEditorStatus('Отправка отложенных…');
      try{
        const r=await marketingMaxPublishScheduled();
        setMaxPostEditorStatus(`Готово · опубликовано: ${r.published||0}, ошибок: ${r.failed||0}${r.skipped?(' · '+r.skipped):''}`);
        renderAdminSocial();
      }catch(e){ setMaxPostEditorStatus(String(e.message||e), true); }
    });
  }
  if(tab==='settings'){
    wireMarketingMaxControls(renderAdminSocial);
    wireMarketingSocialRefs(renderAdminSocial);
  }
}
function isTestSpaceForSuperAdmin(sp){
  if(!sp) return false;
  if(sp.isTest===true) return true;
  const id=String(sp.id||'');
  const name=String(sp.name||'').trim();
  const nameLow=name.toLowerCase();
  const blob=(id+' '+name).toLowerCase();
  if(/армада|armada/.test(blob) && !/тест/.test(blob)) return false;
  if(id.startsWith('chain-par-')||/^chain-par/i.test(name)) return true;
  if(id.startsWith('load-1015-')||/load-1015/i.test(id)||/load-1015/i.test(name)) return true;
  if(id==='staging-space'||name==='Тестовое пространство') return true;
  if(/^ип\s+тест/i.test(name)) return true;
  if(/^тест\s+qa/i.test(name)) return true;
  if(/^qa\s/i.test(name)) return true;
  if(/^тестовое/i.test(name)) return true;
  if(/^ип\s+[a-zа-яё]$/i.test(name)) return true;
  if(/^ип\s+(сар|dbg|тест)/i.test(name)) return true;
  if(/^ип\s+сар\d*/i.test(name)) return true;
  if(/^ип\s+5а$/i.test(name)) return true;
  if(/^ип\s+[a-zа-яё0-9]{1,4}$/i.test(name) && !/^ип\s+нечаев/i.test(name)) return true;
  if(/\bdbg\b/i.test(blob) || /\bqa[-_]/i.test(blob)) return true;
  if(/тест/i.test(name)||/тест/i.test(id)) return true;
  return false;
}
function splitSpacesForSuperAdmin(spaces){
  const list=(spaces||[]).filter(Boolean).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ru'));
  const real=[];
  const test=[];
  for(const sp of list){
    (isTestSpaceForSuperAdmin(sp)?test:real).push(sp);
  }
  return { real, test };
}
function renderOpsLogHtml(ops){
  const all=Array.isArray(ops)?ops:[];
  if(!all.length) return '';
  const list=all.slice(0,12);
  const brief=(d)=>String(d||'').replace(/\s+/g,' ').trim().slice(0,120);
  return `
    <details class="activity-log-fold">
      <summary class="activity-log-summary">Технический журнал ЭТрН / API · ${all.length}</summary>
      <div class="activity-log-compact">
        <p class="hint activity-log-fold-hint">Для разбора ошибок ЭТрН и обмена с сервером.</p>
        ${list.map(e=>`
          <div class="activity-log-line activity-log-line--ops">
            <span class="activity-log-when">${esc(activityLogWhen(e.at))}</span>
            <span class="activity-log-who">${esc(e.kind||'info')}</span>
            <span class="activity-log-act">${esc(brief(e.detail))}</span>
          </div>`).join('')}
        ${all.length>12?`<p class="hint activity-log-more">Показаны последние 12 из ${all.length}</p>`:''}
      </div>
    </details>`;
}
function renderEpdSpaceBoxCardHtml(sp){
  const rec=typeof epdSpaceForSpaceId==='function'?epdSpaceForSpaceId(sp.id):{};
  const stLbl=typeof epdSpaceStatusLabel==='function'?epdSpaceStatusLabel(rec.status):'';
  const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(sp.id):null;
  const inn=rec.orgInn||(co&&co.inn)||sp.inn||'';
  return `<div class="item-card" data-epd-space="${esc(sp.id)}">
    <div class="item-top">
      <div class="item-name">${esc(sp.name||'—')}</div>
      <span class="hint ${rec.status==='connected'?'ok':''}">${esc(stLbl)}</span>
    </div>
    <div class="hint">${inn?`ИНН ${esc(inn)}`:''}${rec.connectedAt?` · с ${esc(typeof dateTime==='function'?dateTime(rec.connectedAt):rec.connectedAt)}`:''}</div>
    <label>Номер ящика</label>
    <div class="row epd-space-box-row" style="gap:8px">
      <input class="epd-space-box-input" data-space-id="${esc(sp.id)}" value="${esc(rec.boxId||'')}" placeholder="UUID ящика Контура" style="flex:1" />
      <button type="button" class="primary epd-space-box-save" data-space-id="${esc(sp.id)}" style="width:auto;flex:0 0 auto;padding:8px 12px">OK</button>
    </div>
    ${rec.lastError?`<p class="error">${esc(rec.lastError)}</p>`:''}
  </div>`;
}
/* director-admin-card: renderSuperAdminAdminCardHtml → cabinets/tk/roles/director/blocks/staff-roles/director-admin-card.js */
function renderAdminActivity(){
  migrateAdmins();
  migrateCustomerPortalLeads();
  if(typeof syncAllEpdSpacesFromServer==='function'){
    syncAllEpdSpacesFromServer().catch(()=>{});
  }
  const online=onlineAdmins();
  const log=(state.adminLogins||[]).slice(0,40);
  const spacesSplit=splitSpacesForSuperAdmin(state.spaces||[]);
  const adminRows=state.admins.map((a,idx)=>({ a, idx })).sort((x,y)=>(y.a.isSuper?1:0)-(x.a.isSuper?1:0) || String(x.a.name).localeCompare(String(y.a.name),'ru'));
  const realAdminRows=adminRows.filter(({ a })=>!isTestSpaceForSuperAdmin(findSpaceById(a.spaceId)));
  const testAdminRows=adminRows.filter(({ a })=>isTestSpaceForSuperAdmin(findSpaceById(a.spaceId)));
  const leads=typeof pendingCustomerPortalLeads==='function'?pendingCustomerPortalLeads():[];
  const transportLeads=typeof pendingTransportOrders==='function'?pendingTransportOrders():leads.filter(l=>l.kind==='transport');
  const transportLeadFailures=transportLeads.filter(l=>!l.orderId);
  const selfSignupLeads=typeof pendingSelfSignupLeads==='function'?pendingSelfSignupLeads():[];
  $('activity-form').innerHTML=superActivityFormHtml({online, log, spacesSplit, realAdminRows, testAdminRows, transportLeadFailures, selfSignupLeads}); /* → super-activity-html.js (фаза 7.4) */
  superActivityWireKeys();   /* → cabinets/tk/shared/super-activity/super-activity-keys.js (фаза 7.4) */
  superActivityWireAdmins(); /* → cabinets/tk/shared/super-activity/super-activity-admins.js (фаза 7.4) */
  wireCustomerPortalLeadButtons($('activity-form'), renderAdminActivity);
  updateAdminConnectLeadsBadge();
}
