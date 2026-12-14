/* Функции из epd-sign.js (epdShowOperatorFallback, epdUrlMustOpenExternally, openEpdOperatorShell, openEpdSandboxPanel …) — перенесено без изменений, фаза 7.4. Грузится ДО epd-sign.js. */

function epdShowOperatorFallback(show){
  const fb=$('epd-operator-fallback');
  const frame=$('epd-operator-frame');
  if(fb) fb.hidden=!show;
  if(frame) frame.hidden=!!show;
}

function epdUrlMustOpenExternally(url){
  const s=String(url||'').trim();
  if(!s||s.startsWith('sandbox://')) return false;
  try{
    const u=new URL(s, location.origin);
    if(u.origin!==location.origin) return true;
    if(/kontur\.|diadoc|sbis\.|astral\./i.test(u.hostname)) return true;
  }catch(_){ return true; }
  return false;
}

function openEpdOperatorShell(url, opts){
  opts=opts||{};
  epdShellOpts=Object.assign({
    url,
    title:opts.title||'Подпись · оператор ЭПД',
    onClose:opts.onClose,
    mode:opts.mode||'iframe',
    kind:opts.kind||'titul',
    prevStatus:opts.prevStatus||'none',
    pollRole:opts.pollRole||'',
    pollEntityId:opts.pollEntityId||''
  }, opts);
  const shell=ensureEpdOperatorShell();
  const title=$('epd-operator-title');
  const lead=$('epd-operator-lead');
  const frame=$('epd-operator-frame');
  const sandbox=$('epd-operator-sandbox');
  const foot=$('epd-operator-foot');
  if(title) title.textContent=epdShellOpts.title;
  const external=epdUrlMustOpenExternally(url);
  if(lead){
    lead.textContent=external
      ?(opts.leadExternal||'Контур и другие операторы не открываются во встроенном окне (политика безопасности). Нажмите «Открыть оператора» — откроется браузер. Для ЭТрН T1 на погрузке можно подписать тестовой кнопкой на заявке без Контура.')
      :(opts.lead||'Ключ и юридическая сила — у оператора ЭПД. Окно открыто внутри АРМАДА.');
  }
  if(foot) foot.hidden=(epdShellOpts.kind!=='signup');
  if(sandbox) sandbox.hidden=true;
  if(external){
    epdShowOperatorFallback(true);
    if(frame){ frame.hidden=true; frame.removeAttribute('src'); }
  }else{
    epdShowOperatorFallback(false);
    if(frame){
      frame.hidden=false;
      frame.removeAttribute('srcdoc');
      frame.onload=()=>{ epdShowOperatorFallback(false); };
      frame.onerror=()=>{ epdShowOperatorFallback(true); };
      clearTimeout(openEpdOperatorShell._frameTimer);
      openEpdOperatorShell._frameTimer=setTimeout(()=>{
        try{
          const doc=frame.contentDocument;
          if(doc&&doc.body&&doc.body.childElementCount===0) epdShowOperatorFallback(true);
        }catch(_){
          /* cross-origin — iframe likely loaded */
        }
      }, 4500);
      frame.src=url;
    }
  }
  shell.hidden=false;
  document.body.classList.add('epd-operator-open');
  clearInterval(epdShellPollTimer);
  epdShellPollTimer=setInterval(()=>{
    if(shell.hidden) return;
    if(opts.pollRole&&opts.pollEntityId) syncEpdSignProfileFromApi(opts.pollRole, opts.pollEntityId);
  }, 12000);
  return true;
}

function openEpdSandboxPanel(html, opts){
  opts=opts||{};
  epdShellOpts={ mode:'sandbox', kind:'sandbox', onClose:opts.onClose, title:opts.title||'Подпись (тест)' };
  const shell=ensureEpdOperatorShell();
  const title=$('epd-operator-title');
  const lead=$('epd-operator-lead');
  const frame=$('epd-operator-frame');
  const sandbox=$('epd-operator-sandbox');
  const foot=$('epd-operator-foot');
  if(title) title.textContent=epdShellOpts.title;
  if(lead) lead.textContent=opts.lead||'Тестовая подпись в АРМАДА (без окна оператора).';
  if(foot) foot.hidden=true;
  epdShowOperatorFallback(false);
  if(frame){ frame.hidden=true; frame.removeAttribute('src'); }
  if(sandbox){ sandbox.hidden=false; sandbox.innerHTML=html; }
  shell.hidden=false;
  document.body.classList.add('epd-operator-open');
  return true;
}

async function epdMarkSignUpComplete(role, entityId){
  if(!role||!entityId) return;
  const synced=await syncEpdSignProfileFromApi(role, entityId);
  if(synced&&synced.status==='active') return;
  if(!confirm('Вы завершили выпуск подписи у оператора?\n\nНажмите «ОК» только если регистрация действительно пройдена.')) return;
  upsertEpdSignProfile(role, entityId, { status:'active', issuedAt:new Date().toISOString(), lastCheckedAt:new Date().toISOString() });
}

function epdSignUpAbort(role, entityId, prevStatus){
  if(!role||!entityId) return;
  if(prevStatus==='active'){
    upsertEpdSignProfile(role, entityId, { lastCheckedAt:new Date().toISOString() });
    return;
  }
  upsertEpdSignProfile(role, entityId, { status:'none', pendingUrl:'', lastCheckedAt:new Date().toISOString() });
}

async function closeEpdOperatorShell(opts){
  if(typeof opts==='boolean') opts={ refresh:opts };
  opts=opts||{};
  const shell=$('epd-operator-shell');
  const saved=epdShellOpts;
  if(shell) shell.hidden=true;
  document.body.classList.remove('epd-operator-open');
  clearInterval(epdShellPollTimer);
  epdShellPollTimer=null;
  const frame=$('epd-operator-frame');
  if(frame){ frame.removeAttribute('src'); frame.hidden=false; }
  const sandbox=$('epd-operator-sandbox');
  if(sandbox){ sandbox.hidden=true; sandbox.innerHTML=''; }
  const foot=$('epd-operator-foot');
  if(foot) foot.hidden=true;
  epdShellOpts=null;
  if(saved){
    if(opts.confirmed&&saved.kind==='signup'){
      await epdMarkSignUpComplete(saved.pollRole, saved.pollEntityId);
    }else if(opts.abort&&saved.kind==='signup'){
      epdSignUpAbort(saved.pollRole, saved.pollEntityId, saved.prevStatus);
    }else if(opts.refresh){
      if(saved.pollRole&&saved.pollEntityId) await syncEpdSignProfileFromApi(saved.pollRole, saved.pollEntityId);
      if(typeof saved.onClose==='function') await saved.onClose();
    }
    epdRefreshUi(saved);
  }
}

function epdRefreshUi(opts){
  opts=opts||{};
  if(typeof renderCustomerPortal==='function'&&(typeof currentCustomer!=='undefined'&&currentCustomer)) renderCustomerPortal();
  if(typeof renderAdminEpdSignCard==='function') renderAdminEpdSignCard();
  if(typeof renderAdminProfile==='function'&&typeof currentAdmin!=='undefined'&&currentAdmin) renderAdminProfile();
  if(typeof renderDriverBanner==='function') renderDriverBanner();
  if(typeof showCabinet==='function'&&opts.refreshDriverCabinet) showCabinet();
  if(typeof renderAdminDetail==='function'&&state&&state.detailId) renderAdminDetail();
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('epd-sign');
}

async function openEpdSignUp(role, entityId, opts){
  opts=opts||{};
  const ctx=opts.ctx||epdSignContextForRole(role);
  if(entityId) ctx.entityId=entityId;
  if(!ctx.entityId){ alert('Не удалось определить профиль'); return false; }
  const prof=getEpdSignProfile(role, ctx.entityId);
  const prevStatus=(prof&&prof.status)||'none';
  let url=await fetchEpdSignUpUrl(role, ctx);
  if(!url) url=epdSignFallbackUrl(role, ctx);
  upsertEpdSignProfile(role, ctx.entityId, { pendingUrl:url, lastCheckedAt:new Date().toISOString() });
  const op=epdOperatorInfo();
  return openEpdOperatorShell(url, {
    kind:'signup',
    prevStatus,
    title:`Выпустить подпись · ${op.name}`,
    lead:`Оформление ${EPD_SIGN_ROLES[role].kind==='pep'?'ПЭП':'КЭП'} через ${op.name}. После выпуска нажмите «Подпись выпущена». «Назад» — без смены статуса.`,
    pollRole:role, pollEntityId:ctx.entityId
  });
}
