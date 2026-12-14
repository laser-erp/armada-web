/* Функции из epd-sign.js (ensureEpdSignState, epdOperatorId, epdOperatorInfo, epdSignProfileKey …) — перенесено без изменений, фаза 7.4. Грузится ДО epd-sign.js. */

function ensureEpdSignState(){
  if(!state) return;
  if(!state.epdSignProfiles||typeof state.epdSignProfiles!=='object') state.epdSignProfiles={};
}

function epdOperatorId(){
  const op=state&&state.settings&&state.settings.epdOperator;
  return String(op||'kontur').trim().toLowerCase()||'kontur';
}

function epdOperatorInfo(){
  return EPD_OPERATOR_LINKS[epdOperatorId()]||EPD_OPERATOR_LINKS.kontur;
}

function epdSignProfileKey(role, entityId){
  return `${String(role||'').trim()}:${String(entityId||'').trim()}`;
}

function getEpdSignProfile(role, entityId){
  ensureEpdSignState();
  return state.epdSignProfiles[epdSignProfileKey(role, entityId)]||null;
}

function upsertEpdSignProfile(role, entityId, patch){
  ensureEpdSignState();
  const key=epdSignProfileKey(role, entityId);
  const prev=state.epdSignProfiles[key]||{};
  const meta=EPD_SIGN_ROLES[role]||{};
  state.epdSignProfiles[key]=Object.assign({
    role, entityId:String(entityId||''), signKind:meta.kind||'kep',
    status:'none', operatorId:epdOperatorId(), externalUserId:'',
    issuedAt:'', expiresAt:'', lastCheckedAt:'', pendingUrl:''
  }, prev, patch||{});
  if(typeof persist==='function') persist();
  return state.epdSignProfiles[key];
}

function epdSignStatusLabel(st){
  const m={ none:'не оформлена', pending:'ожидает подтверждения', active:'активна', expired:'истекла' };
  return m[st]||st||'—';
}

function epdSignStatusCls(st){
  if(st==='active') return 'signed';
  if(st==='pending') return 'sent';
  if(st==='expired') return 'closed';
  return 'draft';
}

function epdRoleForTitul(titul){
  const t=String(titul||'').toLowerCase();
  if(t==='t1') return 'customer'; // грузоотправитель
  if(t==='t2') return 'carrier'; // перевозчик (приём); водитель — ПЭП от лица перевозчика
  if(t==='t3') return 'customer'; // грузополучатель
  if(t==='t4') return 'carrier'; // перевозчик (выдача)
  return 'driver';
}

function epdReturnUrl(extra){
  const base=(typeof location!=='undefined'&&location.origin)?location.origin:'https://app.armada.sx';
  const path=(typeof location!=='undefined'&&location.pathname)?location.pathname:'/';
  const q=new URLSearchParams(Object.assign({ 'epd-sign':'ok' }, extra||{}));
  return `${base}${path}?${q.toString()}`;
}

function epdSignContextForRole(role){
  if(role==='customer'&&typeof currentCustomer!=='undefined'&&currentCustomer){
    const co=typeof findCompanyById==='function'?findCompanyById(currentCustomer.companyId):null;
    return { entityId:currentCustomer.companyId, name:co&&co.name||currentCustomer.name||'', inn:co&&co.inn||'', phone:currentCustomer.phone||co&&co.portalPhone||'' };
  }
  if(role==='carrier'){
    if(typeof currentAdmin!=='undefined'&&currentAdmin){
      const ownId=typeof currentAdminOwnCompanyId==='function'?currentAdminOwnCompanyId():'';
      const co=ownId&&typeof findCompanyById==='function'?findCompanyById(ownId):null;
      return { entityId:ownId||currentAdmin.id, name:co&&co.name||currentAdmin.name||'', inn:co&&co.inn||'', phone:currentAdmin.phone||'' };
    }
    if(typeof DRIVER!=='undefined'&&DRIVER&&typeof DRIVER_COMPANY_ID!=='undefined'){
      const co=DRIVER_COMPANY_ID&&typeof findCompanyById==='function'?findCompanyById(DRIVER_COMPANY_ID):null;
      const rec=(state&&state.drivers||[]).find(d=>d.id===DRIVER)||{};
      if(co) return { entityId:co.id, name:co.name||'', inn:co.inn||'', phone:rec.phone||'' };
    }
  }
  if(role==='driver'&&typeof DRIVER!=='undefined'&&DRIVER){
    const rec=(state&&state.drivers||[]).find(d=>d.id===DRIVER)||{};
    return { entityId:DRIVER, name:rec.name||'', inn:'', phone:rec.phone||'' };
  }
  return { entityId:'', name:'', inn:'', phone:'' };
}

function epdSignFallbackUrl(role, ctx){
  const op=epdOperatorInfo();
  const q=new URLSearchParams();
  if(ctx&&ctx.inn) q.set('inn', ctx.inn);
  if(ctx&&ctx.phone) q.set('phone', String(ctx.phone).replace(/\D/g,''));
  q.set('utm_source','armada'); q.set('utm_medium','app'); q.set('utm_campaign','epd-inapp'); q.set('role', role||'');
  const base=op.signup;
  return base+(base.includes('?')?'&':'?')+q.toString();
}

function epdApiHeaders(){
  return typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{ Accept:'application/json', 'Content-Type':'application/json' };
}

async function fetchEpdSignUpUrl(role, ctx){
  if(typeof API_BASE==='undefined'||!API_BASE) return null;
  try{
    const r=await fetch(`${API_BASE}/epd/sign-up-url`, {
      method:'POST', headers:epdApiHeaders(),
      body:JSON.stringify({ role, entityId:ctx.entityId, inn:ctx.inn, phone:ctx.phone, name:ctx.name, returnUrl:epdReturnUrl({ role }) })
    });
    if(!r.ok) return null;
    const data=await r.json();
    return data&&data.url?String(data.url):null;
  }catch(_){ return null; }
}

async function fetchEpdTitulSignUrl(orderId, titul, role){
  if(typeof API_BASE==='undefined'||!API_BASE) return null;
  try{
    const r=await fetch(`${API_BASE}/epd/titul-sign-url`, {
      method:'POST', headers:epdApiHeaders(),
      body:JSON.stringify({ orderId, titul, role, returnUrl:epdReturnUrl({ orderId, titul, role }) })
    });
    if(!r.ok) return null;
    const data=await r.json();
    return data&&data.url?String(data.url):null;
  }catch(_){ return null; }
}

async function fetchEpdSignStatus(role, entityId){
  if(typeof API_BASE==='undefined'||!API_BASE||!entityId) return null;
  try{
    const r=await fetch(`${API_BASE}/epd/sign-status?role=${encodeURIComponent(role)}&entityId=${encodeURIComponent(entityId)}`, { headers:epdApiHeaders() });
    if(!r.ok) return null;
    return await r.json();
  }catch(_){ return null; }
}

async function syncEpdSignProfileFromApi(role, entityId){
  const data=await fetchEpdSignStatus(role, entityId);
  if(!data) return null;
  return upsertEpdSignProfile(role, entityId, {
    status:data.status||'pending',
    externalUserId:data.externalUserId||'',
    issuedAt:data.issuedAt||'',
    expiresAt:data.expiresAt||'',
    lastCheckedAt:new Date().toISOString()
  });
}

function ensureEpdOperatorShell(){
  let shell=$('epd-operator-shell');
  if(shell) return shell;
  shell=document.createElement('div');
  shell.id='epd-operator-shell';
  shell.className='epd-operator-shell';
  shell.hidden=true;
  shell.innerHTML=`<div class="epd-operator-panel" role="dialog" aria-modal="true" aria-labelledby="epd-operator-title">
      <header class="epd-operator-head">
        <button type="button" class="form-back" id="epd-operator-close">← Назад</button>
        <h2 id="epd-operator-title">Подпись · оператор ЭПД</h2>
        <button type="button" class="hint epd-operator-ext" id="epd-operator-ext" type="button">В браузере</button>
      </header>
      <p class="hint epd-operator-lead" id="epd-operator-lead">Ключ и юридическая сила — у аккредитованного оператора. АРМАДА показывает его окно здесь; статус подписи сохраняется в вашем профиле.</p>
      <div class="epd-operator-body">
        <iframe id="epd-operator-frame" class="epd-operator-frame" title="Оператор ЭПД" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"></iframe>
        <div class="epd-operator-sandbox" id="epd-operator-sandbox" hidden></div>
      </div>
      <div class="epd-operator-fallback" id="epd-operator-fallback" hidden>
        <p class="hint">Контур и другие операторы не открываются во встроенном окне. Откройте ссылку в браузере. Для ЭТрН T1 на заявке используйте «Подписать T1» — тест без Контура.</p>
        <button type="button" class="primary" id="epd-operator-fallback-open">Открыть в браузере</button>
        <button type="button" class="secondary" id="epd-operator-fallback-done">Подпись выпущена</button>
      </div>
      <footer class="epd-operator-foot" id="epd-operator-foot" hidden>
        <button type="button" class="primary" id="epd-operator-confirm">Подпись выпущена</button>
        <p class="hint">Нажимайте только после завершения у оператора. «Назад» — выход без смены статуса.</p>
      </footer>
    </div>`;
  document.body.appendChild(shell);
  $('epd-operator-close').onclick=()=>{
    if(epdShellOpts&&epdShellOpts.kind==='signup') closeEpdOperatorShell({ abort:true });
    else closeEpdOperatorShell({ refresh:true });
  };
  $('epd-operator-fallback-open').onclick=()=>{
    if(epdShellOpts&&epdShellOpts.url) window.open(epdShellOpts.url, '_blank', 'noopener');
  };
  $('epd-operator-fallback-done').onclick=()=>closeEpdOperatorShell({ confirmed:true });
  $('epd-operator-confirm').onclick=()=>closeEpdOperatorShell({ confirmed:true });
  $('epd-operator-ext').onclick=()=>{
    if(epdShellOpts&&epdShellOpts.url) window.open(epdShellOpts.url, '_blank', 'noopener');
  };
  return shell;
}
