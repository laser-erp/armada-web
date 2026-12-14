/* Функции из store.js (isGaz33104Valdai, gaz33104LubeTableHtml, generateAdminPin, normalizeLoginInn …) — перенесено без изменений, фаза 7.4. Грузится ДО store.js. */
function isGaz33104Valdai(v){
  if(!v) return false;
  return normPlateKey(v.plate)===normPlateKey('В 603 СА 47')
    || /33104|валдай/i.test(v.makeModel||'');
}
function gaz33104LubeTableHtml(){
  return `<details style="margin-top:10px" open>
    <summary style="cursor:pointer;color:var(--accent);font-weight:700;font-size:.82rem">Таблица смазки — что купить сегодня</summary>
    <div class="svc-buy-list">
      <strong>Список в магазин (современные аналоги)</strong>
      <ul>${GAZ_33104_BUY_LIST.map(x=>`<li><b>${esc(x.need)}:</b> ${esc(x.buy)}</li>`).join('')}</ul>
    </div>
    <div style="overflow-x:auto;margin-top:8px">
      <table class="svc-lube">
        <thead><tr><th>Узел</th><th>Точ. / объём</th><th>Что купить / лить</th></tr></thead>
        <tbody>
          ${GAZ_33104_LUBE_TABLE.map(r=>`<tr>
            <td>${esc(r.point)}</td>
            <td>${esc(r.places)} · ${esc(r.amount)}</td>
            <td><div class="buy">${esc(r.buy||r.grease)}</div>${r.grease?`<div class="old">${esc(r.grease)}</div>`:''}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div class="meta" style="margin-top:4px">Через пресс-маслёнки — до появления свежей смазки. Серым — название из руководства ГАЗ-33104 (табл. 2.4).</div>
  </details>`;
}
function generateAdminPin(){
  let s="";
  for(let i=0;i<6;i++) s+=String(Math.floor(Math.random()*10));
  return s;
}
function normalizeLoginInn(raw){
  return String(raw||'').replace(/\D/g,'');
}
function dayKeyFromIso(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function armadaMail(kind){ return ARMADA_MAIL[kind]||ARMADA_MAIL.info; }
function armadaMailto(kind, subject){
  const addr=armadaMail(kind);
  if(!subject) return 'mailto:'+addr;
  return 'mailto:'+addr+'?subject='+encodeURIComponent(String(subject));
}
function normalizeEntryMode(v){
  const x=String(v||'').trim().toLowerCase();
  return ENTRY_MODES.includes(x)?x:null;
}
function readEntryFromUrl(){
  try{
    const q=(typeof URLSearchParams!=='undefined')
      ?new URLSearchParams(location.search||'')
      :{get:()=>null};
    const fromQ=normalizeEntryMode(q.get('entry'));
    if(fromQ) return fromQ;
    const path=(location.pathname||'').toLowerCase();
    if(/driver\.html$/i.test(path)||/^\/v(?:\/|$)/.test(path)) return 'driver';
    if(/^\/o(?:\/|$)/.test(path)) return 'owner';
    if(/admin\.html$/i.test(path)||/^\/a(?:\/|$)/.test(path)) return 'admin';
    if(/zakaz\.html$/i.test(path)||/^\/z(?:\/|$)/.test(path)) return 'customer';
  }catch(_){}
  return null;
}
function setEntryMode(mode){
  const m=normalizeEntryMode(mode);
  try{
    if(m) sessionStorage.setItem(ENTRY_SESSION_KEY,m);
    else sessionStorage.removeItem(ENTRY_SESSION_KEY);
  }catch(_){}
}
function getEntryMode(){
  try{
    const fromUrl=readEntryFromUrl();
    if(fromUrl){
      setEntryMode(fromUrl);
      return fromUrl;
    }
    if(typeof isDedicatedEntryUrl==='function'&&isDedicatedEntryUrl()) return null;
    return normalizeEntryMode(sessionStorage.getItem(ENTRY_SESSION_KEY));
  }catch(_){ return null; }
}
function initEntryFromPage(){
  const fromUrl=readEntryFromUrl();
  if(fromUrl) setEntryMode(fromUrl);
}
function readPortalScopeFromUrl(){
  try{
    const path=(location.pathname||'').toLowerCase();
    const slugM=path.match(/\/z\/([a-z0-9][a-z0-9_-]{2,31})\/?$/i);
    if(slugM) return {portalSlug:slugM[1].toLowerCase()};
    const q=new URLSearchParams(location.search||'');
    const companyId=String(q.get('c')||q.get('company')||'').trim();
    const spaceId=String(q.get('s')||q.get('space')||'').trim();
    const portalSlug=String(q.get('z')||'').trim().toLowerCase();
    if(companyId) return {companyId};
    if(spaceId) return {spaceId};
    if(portalSlug) return {portalSlug};
  }catch(_){}
  return null;
}
function resolvePortalScope(scope){
  const sc=scope||getPortalScope();
  if(!sc) return null;
  if(sc.companyId||sc.spaceId) return sc;
  if(sc.portalSlug){
    const sp=findSpaceByPortalSlug(sc.portalSlug);
    if(sp) return {spaceId:sp.id, portalSlug:sp.portalSlug};
  }
  return sc;
}
function initPortalScopeFromPage(){
  const scope=readPortalScopeFromUrl();
  if(scope){
    try{ sessionStorage.setItem(PORTAL_SCOPE_KEY, JSON.stringify(scope)); }catch(_){}
  }
}
function getPortalScope(){
  try{
    const fromUrl=readPortalScopeFromUrl();
    if(fromUrl) return fromUrl;
    const raw=sessionStorage.getItem(PORTAL_SCOPE_KEY);
    return raw?JSON.parse(raw):null;
  }catch(_){ return null; }
}
function portalScopeCarrierLabel(scope){
  const sc=resolvePortalScope(scope);
  if(!sc) return '';
  if(sc.companyId){
    const co=typeof findCompanyById==='function'?findCompanyById(sc.companyId):null;
    if(co){
      const sp=co.spaceId?findSpaceById(co.spaceId):null;
      return sp?sp.name:(co.name||'');
    }
  }
  if(sc.spaceId){
    const sp=findSpaceById(sc.spaceId);
    return sp?sp.name:'';
  }
  if(sc.portalSlug){
    const sp=findSpaceByPortalSlug(sc.portalSlug);
    return sp?sp.name:'';
  }
  return '';
}
function isDedicatedEntryUrl(){
  try{
    const path=(location.pathname||'').toLowerCase();
    return /^\/(v|a|z|o)(?:\/|$)/.test(path)
      || /(driver|admin|zakaz)\.html$/i.test(path);
  }catch(_){ return false; }
}
/** Корень app (/ или /index.html): гость → landing; сессия → tryRestoreRoleHubSession в boot. */
function isRoleHubUrl(){
  try{
    if(isDedicatedEntryUrl()) return false;
    const path=(location.pathname||'').toLowerCase();
    return path==='/' || path==='/index.html';
  }catch(_){ return false; }
}
function dedicatedEntryMode(){
  if(!isDedicatedEntryUrl()) return null;
  return readEntryFromUrl();
}
function adminEntryRequiresPin(){
  return dedicatedEntryMode()==='admin';
}
function markAdminPinOk(){
  try{ sessionStorage.setItem(ADMIN_PIN_OK_KEY,'1'); }catch(_){}
}
function isAdminPinOk(){
  try{ return sessionStorage.getItem(ADMIN_PIN_OK_KEY)==='1'; }catch(_){ return false; }
}
function clearAdminPinOk(){
  try{ sessionStorage.removeItem(ADMIN_PIN_OK_KEY); }catch(_){}
}
function setDriverFromAdmin(on){
  try{
    if(on) sessionStorage.setItem(DRIVER_FROM_ADMIN_KEY,'1');
    else sessionStorage.removeItem(DRIVER_FROM_ADMIN_KEY);
  }catch(_){}
}
function isDriverFromAdmin(){
  try{ return sessionStorage.getItem(DRIVER_FROM_ADMIN_KEY)==='1'; }catch(_){ return false; }
}
function goEntryLanding(mode){
  const page=entryLandingPage(mode);
  try{
    const u=new URL(page, location.href);
    location.href=u.href;
  }catch(_){
    location.href=page;
  }
}
