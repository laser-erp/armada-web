/* Хранилище (store.js): migrateSpaces, isValidInn, lookupPartyByInnDaData … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function migrateSpaces(){
  state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:''}, state.settings||{});
  state.spaces=(state.spaces||[]).map(normalizeSpace).filter(Boolean);
  let changed=false;
  const slugUsed=new Set();
  (state.spaces||[]).forEach(sp=>{
    let slug=String(sp.portalSlug||'').toLowerCase();
    if(!slug || slugUsed.has(slug)){
      slug=slugifyPortalSlug(sp.name, sp.id);
      let n=0;
      while(slugUsed.has(slug)){
        n++;
        slug=slugifyPortalSlug(sp.name, sp.id)+'-'+n;
      }
      sp.portalSlug=slug;
      changed=true;
    }
    slugUsed.add(slug);
  });
  (state.admins||[]).forEach(a=>{
    if(!a) return;
    // 17.12 P0 (инцидент staging 00:18): у админа УЖЕ есть spaceId — новый space не создаём,
    // даже если его нет в текущем state.spaces. В super-режиме state.spaces может быть неполным
    // срезом (slim hub / один кабинет / пустой monolith) — это не повод плодить dup-пространства
    // и переписывать админам spaceId. Новый space — только для legacy-админов без spaceId.
    if(String(a.spaceId||'').trim()) return;
    const byAdmin=state.spaces.find(s=>s.adminId===a.id);
    if(byAdmin){ a.spaceId=byAdmin.id; changed=true; return; }
    createSpaceForAdmin(a, {name:defaultFirmNameForAdmin(a.name)});
    changed=true;
  });
  (state.spaces||[]).forEach(sp=>{
    if(sp&&String(sp.cabinetKind||'')==='owner_driver'&&!sp.ownerPaidUntil&&sp.ownerPilotEndsAt){
      sp.ownerPaidUntil=sp.ownerPilotEndsAt;
      changed=true;
    }
  });
  (state.spaces||[]).forEach(sp=>{
    if(!sp || sp._hubSlim) return; // 17.12 P0: hub-проекция — не трогаем own-компанию/ИНН
    const before=sp.ownCompanyId;
    ensureOwnCompanyForSpace(sp);
    if(sp.ownCompanyId!==before) changed=true;
    const co=ownCompanyForSpaceId(sp.id);
    const coInn=co&&normalizeLoginInn(co.inn);
    if(coInn && normalizeLoginInn(sp.inn)!==coInn){
      sp.inn=coInn;
      changed=true;
    }
  });
  const sessionSpace=(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.spaceId)
    ?currentAdmin.spaceId
    :(typeof armadaVerifiedAdminJwtPrincipal==='function'?(armadaVerifiedAdminJwtPrincipal()||{}).spaceId:null);
  const superAdm=(state.admins||[]).find(a=>a.isSuper);
  const fallbackSpace=sessionSpace||(superAdm&&superAdm.spaceId);
  (state.companies||[]).forEach(c=>{
    if(c.spaceId) return;
    const nm=(c.name||'').toLowerCase();
    const hit=(state.spaces||[]).find(s=>(s.name||'').toLowerCase()===nm);
    if(hit){ c.spaceId=hit.id; changed=true; }
  });
  (state.drivers||[]).forEach(d=>{
    if(!d.spaceId){
      const adm=(state.admins||[]).find(x=>x.id===d.ownerAdminId);
      if(adm&&adm.spaceId){ d.spaceId=adm.spaceId; changed=true; }
      else if(fallbackSpace){ d.spaceId=fallbackSpace; changed=true; }
    }
    if(!d.companyId && d.spaceId){
      const co=ownCompanyForSpaceId(d.spaceId);
      if(co){ d.companyId=co.id; d.companyName=co.name; changed=true; }
    }
  });
  (state.vehicles||[]).forEach(v=>{
    if(!v) return;
    if(!v.spaceId && v.companyId){
      const co=findCompanyById(v.companyId);
      if(co&&co.spaceId){ v.spaceId=co.spaceId; changed=true; }
    }
    if(!v.spaceId && fallbackSpace){ v.spaceId=fallbackSpace; changed=true; }
    if(!v.companyId && v.spaceId){
      const co=ownCompanyForSpaceId(v.spaceId);
      if(co){ v.companyId=co.id; v.companyName=co.name; changed=true; }
    }
  });
  (state.orders||[]).forEach(o=>{
    if(o.spaceId) return;
    const adm=(state.admins||[]).find(x=>x.id===o.ownerAdminId);
    if(adm&&adm.spaceId){ o.spaceId=adm.spaceId; changed=true; }
    else if(fallbackSpace){ o.spaceId=fallbackSpace; changed=true; }
  });
  if(ensureFleetPerSpaces()) changed=true;
  if(migrateRemoveAutoSeedVehicles()) changed=true;
  if(migrateAdminSkipDriverMirror()) changed=true;
  if(migratePurgeCrossTenantGhostDrivers()) changed=true;
  if(migrateStripSpuriousOwnRoles()) changed=true;
  return changed;
}
function isValidInn(inn){
  const s=String(inn||'').replace(/\D/g,'');
  if(s.length===10){
    const n=s.split('').map(Number);
    const c=((2*n[0]+4*n[1]+10*n[2]+3*n[3]+5*n[4]+9*n[5]+4*n[6]+6*n[7]+8*n[8])%11)%10;
    return c===n[9];
  }
  if(s.length===12){
    const n=s.split('').map(Number);
    const c1=((7*n[0]+2*n[1]+4*n[2]+10*n[3]+3*n[4]+5*n[5]+9*n[6]+4*n[7]+6*n[8]+8*n[9])%11)%10;
    const c2=((3*n[0]+7*n[1]+2*n[2]+4*n[3]+10*n[4]+3*n[5]+5*n[6]+9*n[7]+4*n[8]+6*n[9]+8*n[10])%11)%10;
    return c1===n[10] && c2===n[11];
  }
  return false;
}
async function lookupPartyByInnDaData(inn, token){
  const clean=String(inn||'').replace(/\D/g,'');
  const res=await fetch('https://suggestions.dadata.ru/suggestions/api/4_1/rs/findById/party',{
    method:'POST',
    headers:{
      'Content-Type':'application/json',
      'Accept':'application/json',
      'Authorization':'Token '+token
    },
    body:JSON.stringify({query:clean})
  });
  if(!res.ok) throw new Error('DaData: ошибка '+res.status);
  const data=await res.json();
  const s=(data.suggestions&&data.suggestions[0])||null;
  if(!s||!s.data) throw new Error('По ИНН ничего не найдено (DaData)');
  const d=s.data;
  return {
    name:s.value||d.name?.short_with_opf||d.name?.full_with_opf||'',
    inn:d.inn||clean,
    ogrn:d.ogrn||'',
    kpp:d.kpp||'',
    address:(d.address&& (d.address.value||d.address.unrestricted_value))||'',
    director:(d.management&&d.management.name)|| (d.fio? [d.fio.surname,d.fio.name,d.fio.patronymic].filter(Boolean).join(' '):'')
  };
}
function egrulNalogBase(){
  const h=(location.hostname||'').toLowerCase();
  if(isArmadaProdHost(h)||h==='localhost'||h==='127.0.0.1')
    return location.origin.replace(/\/$/,'')+'/egrul-api';
  return ARMADA_LIVE_ORIGIN+'/egrul-api';
}
function parseEgrulDirectorField(g){
  const s=String(g||'').trim();
  if(!s) return '';
  const m=s.match(/:\s*(.+)$/);
  return m?m[1].trim():s;
}
async function lookupPartyByInnEgrul(inn){
  const clean=String(inn||'').replace(/\D/g,'');
  const base=egrulNalogBase();
  const body=new URLSearchParams({
    vyp3CaptchaToken:'', page:'', query:clean, region:'', PreventChromeAutocomplete:''
  });
  const postRes=await fetch(`${base}/`, {
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:body.toString()
  });
  if(!postRes.ok) throw new Error('ФНС ЕГРЮЛ: ошибка '+postRes.status);
  const postData=await postRes.json();
  if(postData.captchaRequired) throw new Error('ФНС: нужна капча на egrul.nalog.ru — попробуйте позже');
  if(!postData.t) throw new Error('ФНС ЕГРЮЛ: пустой ответ');
  await new Promise(r=>setTimeout(r, 2500));
  const res=await fetch(`${base}/search-result/${encodeURIComponent(postData.t)}`);
  if(!res.ok) throw new Error('ФНС ЕГРЮЛ: ошибка '+res.status);
  const data=await res.json();
  const row=(data.rows&&data.rows[0])||null;
  if(!row) throw new Error('По ИНН ничего не найдено в ЕГРЮЛ');
  const isIp=row.k==='ip';
  const director=isIp?(row.n||row.c||''):parseEgrulDirectorField(row.g);
  const name=row.c||row.n||'';
  return {
    name:isIp && name && !/^ИП\s/i.test(name)?'ИП '+name:name,
    inn:row.i||clean,
    ogrn:row.o||'',
    kpp:row.p||'',
    address:row.rn?String(row.rn).replace(/^Г\.\s*/,''):'',
    director
  };
}
function pickApiFnsAddress(addr){
  if(!addr) return '';
  if(typeof addr==='string') return addr.trim();
  if(addr.АдресПолн && typeof addr.АдресПолн==='string') return addr.АдресПолн.trim();
  const parts=[];
  const push=v=>{ if(v&&String(v).trim()) parts.push(String(v).trim()); };
  if(addr.АдресПолнФИАС && typeof addr.АдресПолнФИАС==='object'){
    Object.values(addr.АдресПолнФИАС).forEach(push);
  }
  if(addr.АдресДетали && typeof addr.АдресДетали==='object'){
    ['Регион','Город','Район','НаселПункт','Улица'].forEach(k=>{
      const x=addr.АдресДетали[k];
      if(x&&typeof x==='object'&&x.Наим) push(x.Наим);
      else push(x);
    });
    push(addr.АдресДетали.Дом);
    push(addr.АдресДетали.Корпус);
    push(addr.АдресДетали.Кварт);
  }
  return parts.join(', ');
}
