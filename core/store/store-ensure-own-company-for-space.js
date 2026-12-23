/* Хранилище (store.js): ensureOwnCompanyForSpace, catalogDuplicateOpts, assessDriverDuplicateInCompany … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function ensureOwnCompanyForSpace(space){
  if(!space) return null;
  // 17.12 P0: hub-проекция кабинета (slim, без ownCompanyId/полей) — не создаём/не восстанавливаем
  // для неё own-компанию: иначе плодятся dup-компании и PATCH /spaces затирает реальный кабинет.
  if(space._hubSlim) return null;
  if(space.ownCompanyId){
    const existing=findCompanyById(space.ownCompanyId);
    // №179: компания чужого кабинета (справочник ТК) — не переносить к себе; ниже найдём/заведём свою в этом кабинете
    const foreign=!!(existing&&existing.spaceId&&existing.spaceId!==space.id);
    if(foreign) space.ownCompanyId=null;
    if(existing&&!foreign){
      if(existing.spaceId!==space.id) existing.spaceId=space.id;
      if(!companyHasRole(existing,'own')){
        const roles=(existing.roles||[]).slice();
        if(!roles.includes('own')) roles.push('own');
        return upsertCompany(Object.assign({}, existing, {roles, spaceId:space.id}));
      }
      return existing;
    }
    // ownCompanyId есть, а компании нет (удалили/потеряли) — восстанавливаем с тем же id
    if(!foreign){
    const restored=upsertCompany({
      id:space.ownCompanyId,
      name:space.name, roles:['own'], note:space.inn?`ИНН ${space.inn}`:'',
      contacts:[], phones:[], loadingAddresses:[], unloadingAddresses:[], vehicles:[], drivers:[],
      spaceId:space.id, inn:space.inn, ogrn:space.ogrn, kpp:space.kpp, address:space.address
    });
    if(restored) return restored;
    }
  }
  let co=(state.companies||[]).find(c=>c.spaceId===space.id && companyHasRole(c,'own'));
  if(!co){
    // Евгений 09.11: компания определяется ИНН, не названием. Сначала по ИНН; по названию — только если ИНН нет ни у кабинета, ни у компании.
    const innOf=(x)=>String(x&&x.inn||'').replace(/\D/g,'');
    const spInn=innOf(space);
    co=spInn?(state.companies||[]).find(c=>c.spaceId===space.id && innOf(c)===spInn):null;
    if(!co) co=(state.companies||[]).find(c=>c.spaceId===space.id && !spInn && !innOf(c) && (c.name||'').trim().toLowerCase()===(space.name||'').trim().toLowerCase());
    if(co){
      const roles=(co.roles||[]).slice();
      if(!roles.includes('own')) roles.push('own');
      co=upsertCompany(Object.assign({}, co, {roles, spaceId:space.id}));
    }
  }
  if(!co){
    co=upsertCompany({
      name:space.name, roles:['own'], note:space.inn?`ИНН ${space.inn}`:'',
      contacts:[], phones:[], loadingAddresses:[], unloadingAddresses:[], vehicles:[], drivers:[],
      spaceId:space.id, inn:space.inn, ogrn:space.ogrn, kpp:space.kpp, address:space.address
    });
  } else {
    if(co.spaceId!==space.id) co.spaceId=space.id;
    if(!companyHasRole(co,'own')){
      const roles=(co.roles||[]).slice();
      roles.push('own');
      co=upsertCompany(Object.assign({}, co, {roles, spaceId:space.id}));
    }
  }
  if(co) space.ownCompanyId=co.id;
  return co||null;
}
function catalogDuplicateOpts(extra){
  const o=extra&&typeof extra==='object'?Object.assign({}, extra):{};
  o.formatPhone=typeof formatPhone==='function'?formatPhone:null;
  o.samePersonName=typeof samePersonName==='function'?samePersonName:null;
  return o;
}
/** Оценка дубля водителя: block (ВУ), warn (телефон / ФИО+дата рождения), none. */
function assessDriverDuplicateInCompany(candidate, opts){
  const dup=typeof armadaCatalogDuplicates!=='undefined'?armadaCatalogDuplicates:null;
  if(!dup||typeof dup.assessDriver!=='function') return {level:'none'};
  const o=catalogDuplicateOpts(opts);
  return dup.assessDriver(state.drivers||[], candidate||{}, o);
}
function assessCustomerDuplicateInSpace(candidate, opts){
  const dup=typeof armadaCatalogDuplicates!=='undefined'?armadaCatalogDuplicates:null;
  if(!dup||typeof dup.assessCustomer!=='function') return {level:'none'};
  const o=catalogDuplicateOpts(opts);
  return dup.assessCustomer(state.companies||[], candidate||{}, o);
}
function assessVehicleDuplicateInCompany(candidate, opts){
  const dup=typeof armadaCatalogDuplicates!=='undefined'?armadaCatalogDuplicates:null;
  if(!dup||typeof dup.assessVehicle!=='function') return {level:'none'};
  const o=catalogDuplicateOpts(opts);
  return dup.assessVehicle(state.vehicles||[], candidate||{}, o);
}
/** @deprecated — true только при жёстком дубле (ВУ) */

/* Дубли водителя/приглашения вынесены в store-driver-invite.js (разделение >200 строк). */
