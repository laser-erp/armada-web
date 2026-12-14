/* Хранилище (store.js): migrateMarketingSocial, isPlausibleMaxBotToken, migrateMarketingMax … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function migrateMarketingSocial(){
  const ms=state.marketingSocial;
  if(!ms||typeof ms!=='object'){
    state.marketingSocial={ telegramChannelUrl:'', vkGroupUrl:'' };
    return;
  }
  ms.telegramChannelUrl=String(ms.telegramChannelUrl||'').trim();
  ms.vkGroupUrl=String(ms.vkGroupUrl||'').trim();
  state.marketingSocial=ms;
}
/** Канал MAX (бот + chat_id) — хранится в облаке, посты через armada-api /marketing/max/* */
function isPlausibleMaxBotToken(t){
  const s=String(t||'').trim();
  if(!s||s.length<16) return false;
  if(/[^\x21-\x7E]/.test(s)) return false;
  if(/max\.ru|^https?:/i.test(s)) return false;
  if(/•/.test(s)||/\u2022/.test(s)) return false;
  return true;
}
function migrateMarketingMax(){
  const mm=state.marketingMax;
  if(!mm||typeof mm!=='object'){
    state.marketingMax={ bot:{ token:'', chatId:'', enabled:false }, queue:[] };
    return;
  }
  if(!mm.bot||typeof mm.bot!=='object') mm.bot={ token:'', chatId:'', enabled:false };
  mm.bot.token=String(mm.bot.token||'');
  if(mm.bot.token&&!isPlausibleMaxBotToken(mm.bot.token)) mm.bot.token='';
  mm.bot.chatId=String(mm.bot.chatId||'');
  mm.bot.enabled=!!mm.bot.enabled;
  if(!Array.isArray(mm.queue)) mm.queue=[];
  mm.queue=mm.queue.filter(Boolean).map(item=>{
    if(!item||typeof item!=='object') return null;
    return {
      id:String(item.id||uuid()),
      text:String(item.text||'').slice(0,4000),
      status:['draft','scheduled','published','failed','cancelled'].includes(item.status)?item.status:'draft',
      scheduledAt:item.scheduledAt?String(item.scheduledAt):'',
      publishedAt:item.publishedAt?String(item.publishedAt):'',
      maxMessageId:item.maxMessageId!=null?String(item.maxMessageId):'',
      error:String(item.error||''),
      title:String(item.title||'').slice(0,120),
      createdAt:item.createdAt?String(item.createdAt):(new Date().toISOString()),
      updatedAt:item.updatedAt?String(item.updatedAt):''
    };
  }).filter(Boolean);
  state.marketingMax=mm;
}
async function postMarketingMaxApi(action, body){
  if(!API_BASE) throw new Error('API недоступен');
  await ensureArmadaApiToken({});
  const res=await fetchWithTimeout(`${API_BASE}/marketing/max/${action}`, {
    method:'POST',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body||{})
  }, 20000);
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error||data.message||('HTTP '+res.status));
  return data;
}
async function marketingMaxTestPost(){
  return postMarketingMaxApi('test', {});
}
async function marketingMaxDiscoverChat(){
  return postMarketingMaxApi('discover-chat', {});
}
async function marketingMaxPublishScheduled(){
  return postMarketingMaxApi('tick', {});
}
async function marketingMaxPublishPost(postId, text){
  return postMarketingMaxApi('publish', { postId:String(postId||''), text:String(text||'') });
}
function companyOwnRole(c){
  return !!(c&&Array.isArray(c.roles)&&c.roles.includes('own'));
}
function companyHasRole(c, role){
  return !!(c&&Array.isArray(c.roles)&&c.roles.includes(role));
}
function contactPhone(contact){
  if(!contact) return '';
  if(typeof contact==='string') return formatPhone(contact);
  if(contact.phone) return formatPhone(contact.phone);
  const ph=(contact.phones||[])[0];
  if(ph) return formatPhone(ph.number||ph.phone||ph);
  return '';
}
function driverPercent(name, companyId){
  const list=state.drivers||[];
  if(companyId){
    const hit=list.find(d=>samePersonName(d.name,name) && d.companyId===companyId);
    if(hit) return hit.salaryPercent??30;
  }
  return (list.find(d=>samePersonName(d.name,name))||{salaryPercent:30}).salaryPercent;
}
/** Минимальный upsert для order.html (полная версия в app.js на /a). */
function upsertCompany(raw){
  if(!raw) return null;
  const name=String(raw.name||'').trim();
  if(!name) return null;
  const spaceId=raw.spaceId||null;
  const roles=Array.isArray(raw.roles)?raw.roles.slice():[];
  const idx=(state.companies||[]).findIndex(x=>{
    if(raw.id && x.id===raw.id) return true;
    return String(x.name).toLowerCase()===name.toLowerCase() && (x.spaceId||null)===(spaceId||null);
  });
  const base={
    name,
    roles,
    note:String(raw.note||'').trim(),
    contacts:raw.contacts||[],
    phones:raw.phones||[],
    loadingAddresses:raw.loadingAddresses||[],
    unloadingAddresses:raw.unloadingAddresses||[],
    vehicles:raw.vehicles||[],
    drivers:raw.drivers||[],
    spaceId,
    inn:raw.inn||'',
    ogrn:raw.ogrn||'',
    kpp:raw.kpp||'',
    address:raw.address||''
  };
  if(idx>=0){
    const prev=state.companies[idx];
    const merged=Object.assign({}, prev, base, {
      id:prev.id,
      roles:[...new Set([...(prev.roles||[]), ...roles])]
    });
    state.companies[idx]=merged;
    state.companies.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
    return merged;
  }
  const created=Object.assign({id:raw.id||uuid()}, base);
  state.companies.push(created);
  state.companies.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  return created;
}
function findArmadaLogistCompany(){
  if(typeof migrateSpaces==='function') migrateSpaces();
  const companies=state.companies||[];
  let hit=companies.find(c=>companyOwnRole(c)&&String(c.name||'').toLowerCase().includes('армада'));
  if(hit) return hit;
  const sp=(state.spaces||[]).find(s=>String(s.name||'').toLowerCase().includes('армада'));
  if(sp){
    hit=companies.find(c=>companyOwnRole(c)&&c.spaceId===sp.id);
    if(hit) return hit;
  }
  return null;
}
function ownerAdminRecordForSpace(spaceId){
  const sid=String(spaceId||'').trim();
  if(!sid) return null;
  return (state.admins||[]).find(a=>a&&a.spaceId===sid&&!a.isSuper)
    ||(state.admins||[]).find(a=>a&&a.spaceId===sid)
    ||null;
}
/** Кабинет перевозчика для публичной заявки (order.html ?z=slug или дефолт ООО «Армада»). */
function findPublicTransportLogistCompany(){
  if(typeof migrateSpaces==='function') migrateSpaces();
  const scope=typeof resolvePortalScope==='function'
    ?resolvePortalScope(typeof readPortalScopeFromUrl==='function'?readPortalScopeFromUrl():null)
    :null;
  if(scope&&scope.spaceId){
    const co=(state.companies||[]).find(c=>companyOwnRole(c)&&c.spaceId===scope.spaceId);
    if(co) return co;
    const sp=findSpaceById(scope.spaceId);
    if(sp&&sp.ownCompanyId){
      const own=findCompanyById(sp.ownCompanyId);
      if(own) return own;
    }
  }
  if(scope&&scope.portalSlug){
    const sp=findSpaceByPortalSlug(scope.portalSlug);
    if(sp){
      const co=(state.companies||[]).find(c=>companyOwnRole(c)&&c.spaceId===sp.id);
      if(co) return co;
      if(sp.ownCompanyId){
        const own=findCompanyById(sp.ownCompanyId);
        if(own) return own;
      }
    }
  }
  const arm=findArmadaLogistCompany();
  if(arm) return arm;
  // 14.12 БАГИ №220: на staging нет «ООО Армада» — берём перевозчика (own) текущего пространства,
  // иначе гостевая заявка с order.html не создаёт заказ.
  const own=(state.companies||[]).filter(c=>companyOwnRole(c));
  const withSpace=own.find(c=>c.spaceId&&(state.spaces||[]).some(sp=>sp&&sp.id===c.spaceId));
  return withSpace||own[0]||null;
}
function newGuestTrackCode(){
  try{
    const bytes=new Uint8Array(6);
    if(typeof crypto!=='undefined'&&crypto.getRandomValues) crypto.getRandomValues(bytes);
    else bytes.forEach((_,i)=>{ bytes[i]=Math.floor(Math.random()*256); });
    let s='';
    if(typeof btoa==='function'){
      s=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    }else{
      s=Array.from(bytes).map(b=>b.toString(16).padStart(2,'0')).join('');
    }
    return String(s).slice(0,10).toLowerCase();
  }catch(_){
    return String(Date.now()).slice(-10);
  }
}
