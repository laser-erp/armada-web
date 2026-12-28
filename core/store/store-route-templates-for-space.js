/* Хранилище (store.js): routeTemplatesForSpace, upsertRouteTemplate, deleteRouteTemplate … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function routeTemplatesForSpace(spaceId){
  const sp=findSpaceById(spaceId);
  if(!sp) return [];
  return (Array.isArray(sp.routeTemplates)?sp.routeTemplates:[])
    .map(normalizeRouteTemplate).filter(Boolean)
    .sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
}
function upsertRouteTemplate(spaceId, raw){
  const sp=findSpaceById(spaceId);
  if(!sp) return {ok:false, message:'Нет пространства фирмы'};
  const tpl=normalizeRouteTemplate(Object.assign({}, raw, {id:raw&&raw.id||uuid()}));
  if(!tpl) return {ok:false, message:'Укажите название и оба адреса'};
  const list=routeTemplatesForSpace(spaceId).filter(t=>t.id!==tpl.id);
  list.push(tpl);
  sp.routeTemplates=list;
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('route-template');
  if(typeof persist==='function') persist();
  return {ok:true, template:tpl};
}
function deleteRouteTemplate(spaceId, templateId){
  const sp=findSpaceById(spaceId);
  if(!sp) return {ok:false, message:'Нет пространства фирмы'};
  const before=routeTemplatesForSpace(spaceId).length;
  sp.routeTemplates=routeTemplatesForSpace(spaceId).filter(t=>t.id!==templateId);
  if(sp.routeTemplates.length===before) return {ok:false, message:'Шаблон не найден'};
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('route-template');
  if(typeof persist==='function') persist();
  return {ok:true};
}
function normalizeSpace(s){
  if(!s||typeof s!=='object') return null;
  const id=s.id||uuid();
  const name=String(s.name||'').trim(); if(!name) return null;
  let portalSlug=String(s.portalSlug||'').trim().toLowerCase()
    .replace(/[^a-z0-9-]/g,'').replace(/^-+|-+$/g,'').slice(0,32);
  if(!portalSlug) portalSlug=slugifyPortalSlug(name, id);
  const portalLogo=String(s.portalLogo||'').trim();
  const routeTemplates=(Array.isArray(s.routeTemplates)?s.routeTemplates:[])
    .map(normalizeRouteTemplate).filter(Boolean);
  const out={
    id, name,
    portalSlug,
    portalLogo:portalLogo.startsWith('data:image')?portalLogo:'',
    inn:String(s.inn||'').trim(),
    ogrn:String(s.ogrn||'').trim(),
    kpp:String(s.kpp||'').trim(),
    address:String(s.address||'').trim(),
    director:String(s.director||'').trim(),
    adminId:s.adminId||null,
    adminName:String(s.adminName||'').trim(),
    ownCompanyId:s.ownCompanyId||null,
    routeTemplates,
    createdAt:s.createdAt||new Date().toISOString()
  };
  const ck=String(s.cabinetKind||'').trim();
  if(ck) out.cabinetKind=ck;
  if(s.productTariffId) out.productTariffId=s.productTariffId;
  if(s.ownerDriverTariffId) out.ownerDriverTariffId=s.ownerDriverTariffId;
  // 28.12.2026: сервер в /state отдаёт флаги модулей кабинета в `modules` (напр. {payroll:true}).
  // Раньше normalizeSpace их терял → после migrateSpaces допуск/модули считались по дефолту.
  if(s.modules&&typeof s.modules==='object') out.modules=s.modules;
  if(s.moduleOverrides&&typeof s.moduleOverrides==='object') out.moduleOverrides=s.moduleOverrides;
  if(s.moduleFunctions&&typeof s.moduleFunctions==='object') out.moduleFunctions=s.moduleFunctions;
  if(s.ownerPaidUntil) out.ownerPaidUntil=s.ownerPaidUntil;
  if(s.overloadLogistMode==='confirm') out.overloadLogistMode='confirm'; // по умолчанию — запрещать
  if(s.ownerPilotEndsAt) out.ownerPilotEndsAt=s.ownerPilotEndsAt;
  // 17.12 P0: сохраняем маркер hub-проекции (slim space из super-hub) — по нему пропускаются
  // ensureOwnCompanyForSpace / PATCH /spaces / push (см. armadaSuperMergeHub, migrateSpaces, tenant-sync).
  if(s._hubSlim) out._hubSlim=true;
  if(s.theme&&typeof s.theme==='object'&&typeof normalizeSpaceThemeConfig==='function'){
    const th=normalizeSpaceThemeConfig(s.theme);
    if(th) out.theme=th;
  }else if(s.theme===null) out.theme=null;
  if(s.docExpiryReminders&&typeof s.docExpiryReminders==='object'){
    let warn=+s.docExpiryReminders.warnDays, urgent=+s.docExpiryReminders.urgentDays;
    if(!Number.isFinite(warn)||warn<1) warn=30;
    if(!Number.isFinite(urgent)||urgent<1) urgent=7;
    if(urgent>warn) urgent=warn;
    out.docExpiryReminders={warnDays:warn, urgentDays:urgent};
  }
  return out;
}
function findCompanyById(id){
  return (state.companies||[]).find(c=>c.id===id)||null;
}
function findSpaceById(id){ return (state.spaces||[]).find(s=>s.id===id)||null; }
/** JWT есть spaceId, а записи в state.spaces ещё нет (новый кабинет до hydrate) — иначе оформление не сохраняется. */
function armadaEnsureAdminSpaceInState(){
  const sid=armadaAdminSessionSpaceId();
  if(!sid) return null;
  let sp=findSpaceById(sid);
  if(sp) return sp;
  // 17.12 P0 (инцидент staging 01:06): НЕ пересоздаём существующий кабинет stub-ом
  // (имя = имя текущего админа, inn='', ownCompanyId=null) и НЕ кладём его в state/persist:
  // такой stub затем уходил PATCH /spaces/:id на сервер, затирал реальный space (b713 → «ТЕСТ QA Механик»)
  // и ломал вход по ИНН. Если space не найден в state — только подтягиваем с сервера и возвращаем null.
  if(typeof armadaHydrateAdminTenantFromApi==='function'){
    try{ armadaHydrateAdminTenantFromApi(sid).catch(()=>{}); }catch(_){}
  }
  return null;
}
function armadaAdminSessionSpaceId(){
  try{
    const jwtPr=typeof armadaVerifiedAdminJwtPrincipal==='function'?armadaVerifiedAdminJwtPrincipal():null;
    if(jwtPr&&jwtPr.spaceId) return String(jwtPr.spaceId).trim();
  }catch(_){}
  return (currentAdmin&&currentAdmin.spaceId)?String(currentAdmin.spaceId).trim():'';
}
function currentSpaceId(){ return armadaAdminSessionSpaceId()||null; }
function bindFleetItemToAdminSpace(item){
  if(!item||typeof item!=='object') return item;
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()) return item;
  const sid=armadaAdminSessionSpaceId();
  if(sid) item.spaceId=sid;
  return item;
}
function fleetSpaceMismatchUserMessage(){
  return 'Не удалось сохранить: кабинет в браузере устарел. Обновите страницу (F5) и нажмите «Сохранить» снова — черновик останется в справочнике.';
}
function personSurnameKey(name){
  const parts=String(name||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!parts.length) return '';
  return parts[0].replace(/\./g,'');
}
function personInitials(name){
  const parts=String(name||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(parts.length<2) return '';
  return parts.slice(1).map(p=>p.replace(/\./g,'').charAt(0)).join('');
}
/** «Нечаев» и «Нечаев А.С.» — один человек (PIN админа ↔ водитель). */
function samePersonName(a,b){
  const na=String(a||'').trim().toLowerCase();
  const nb=String(b||'').trim().toLowerCase();
  if(!na||!nb) return false;
  if(na===nb) return true;
  const sa=personSurnameKey(na);
  const sb=personSurnameKey(nb);
  if(sa.length<3||sb.length<3||sa!==sb) return false;
  const ia=personInitials(na);
  const ib=personInitials(nb);
  if(!ia||!ib) return true;
  return ia.charAt(0)===ib.charAt(0);
}
function adminMirrorDriverBlocked(adm, co){
  if(!adm||!co) return true;
  if(adm.skipDriverMirror) return true;
  return isDriverDeleted(adm.name, co.id);
}
/** PIN админа → водительские профили; при восстановлении доступа — сразу на сервер. */
function syncAdminAuthToDrivers(adm){
  if(!adm||!adm.id) return false;
  if(typeof migrateSpaces==='function') migrateSpaces();
  let changed=false;
  const pin=String(adm.pin||'').trim();
  const co=typeof ownCompanyForAdminId==='function'?ownCompanyForAdminId(adm.id):null;
  const sp=findSpaceById(adm.spaceId);
  const existing=(state.drivers||[]).find(d=>samePersonName(d.name, adm.name));
  const driverName=existing?existing.name:adm.name;
  if(co && !adminMirrorDriverBlocked(adm, co) && ensureDriverInCompany({
    name:driverName, companyId:co.id, companyName:co.name,
    spaceId:adm.spaceId||co.spaceId||null,
    ownerAdminId:adm.id, ownerAdminName:adm.name,
    pin:pin.length>=4?pin:'',
    phone:adm.phone||'',
    allowSoftDuplicate:true,
  })) changed=true;
  (state.drivers||[]).forEach(d=>{
    if(!samePersonName(d.name, adm.name)) return;
    if(pin.length>=4 && String(d.pin||'').trim()!==pin){ d.pin=pin; changed=true; }
    if(adm.phone && formatPhone(d.phone||'')!==formatPhone(adm.phone)){ d.phone=formatPhone(adm.phone); changed=true; }
    if(!d.ownerAdminId){ d.ownerAdminId=adm.id; d.ownerAdminName=adm.name; changed=true; }
    if(adm.spaceId && co && (!d.companyId || d.companyId===co.id || d.ownerAdminId===adm.id)){
      if(d.spaceId!==adm.spaceId){ d.spaceId=adm.spaceId; changed=true; }
      if(d.companyId!==co.id){ d.companyId=co.id; d.companyName=co.name; changed=true; }
    }
  });
  if(existing && existing.name.length>String(adm.name||'').length && existing.name!==adm.name){
    adm.name=existing.name;
    if(sp) sp.adminName=existing.name;
    changed=true;
  }
  if(changed && typeof bumpDataEpoch==='function') bumpDataEpoch('admin-driver-sync');
  return changed;
}
