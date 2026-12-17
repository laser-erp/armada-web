/* Хранилище (store.js): tenantItemSig, patchSpacePayload, patchAdminPayload … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function tenantItemSig(kind, item){
  if(kind==='settings'){
    return `settings:${JSON.stringify({ settings:state.settings||{}, finance:state.finance||{} })}`;
  }
  if(!item||!item.id) return '';
  const copy=structuredClone(item);
  delete copy._entityRev;
  if(kind==='admin') delete copy.pin;
  return `${kind}:${item.id}:${JSON.stringify(copy)}`;
}
async function patchSpacePayload(space, expectedRev){
  const body={ space:fleetEntityCloneForApi(space) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const res=await fetchArmadaApi(`/spaces/${encodeURIComponent(space.id)}`, {
    method:'PATCH',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}
async function patchAdminPayload(admin, expectedRev){
  const body={ admin:fleetEntityCloneForApi(admin) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const res=await fetchArmadaApi(`/admins/${encodeURIComponent(admin.id)}`, {
    method:'PATCH',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}
async function patchTenantSettingsPayload(){
  const body={
    settings:structuredClone(state.settings||{}),
    finance:structuredClone(state.finance||{}),
  };
  const res=await fetchArmadaApi('/tenant/settings', {
    method:'PATCH',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}
function applyTenantApiPayload(data){
  if(data&&data.dataEpoch!=null){
    const epoch=Number(data.dataEpoch)||0;
    if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
  }
  if(data&&data.space){
    const s=data.space;
    const list=state.spaces||(state.spaces=[]);
    const i=list.findIndex(x=>x&&x.id===s.id);
    const withRev={...s};
    if(data.rev) withRev._entityRev=data.rev;
    if(i>=0) list[i]={...list[i], ...withRev};
    else list.unshift(withRev);
  }
  if(data&&data.admin){
    const a=data.admin;
    const list=state.admins||(state.admins=[]);
    const i=list.findIndex(x=>x&&x.id===a.id);
    const withRev={...a};
    if(data.rev) withRev._entityRev=data.rev;
    if(i>=0) list[i]={...list[i], ...withRev};
    else list.unshift(withRev);
  }
  if(data&&data.settings) state.settings={...(state.settings||{}), ...data.settings};
  if(data&&data.finance) state.finance={...(state.finance||{}), ...data.finance};
  try{
    if(data&&data.payload&&typeof mergeFullRemotePreservingLocal==='function'){
      mergeFullRemotePreservingLocal(data.payload);
    }
  }catch(err){ console.warn('tenant api merge', err); }
  persistLocalOnly();
  touchSyncServerOk();
}
/** Оформление кабинета (space.theme + логотип) — сразу PATCH /spaces/:id. */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
async function syncAdminTenantEntitiesFromState(){
  if(!armadaAdminTenantApiActive()) return { ok:true, skipped:true };
  await ensureArmadaApiToken({});
  const isSuper=armadaAdminIsSuperSession();
  for(const sp of (state.spaces||[])){
    if(!sp||!sp.id) continue;
    if(sp._hubSlim) continue; // 17.12 P0: slim-проекция из super-hub — не PATCH /spaces/:id (иначе стирает поля кабинета)
    const sig=tenantItemSig('space', sp);
    if(armadaTenantPushedSig.get(`space:${sp.id}`)===sig) continue;
    const expectedRev=sp._entityRev!=null?Number(sp._entityRev):null;
    const { res, data }=await patchSpacePayload(sp, expectedRev);
    if(res.status===503&&data&&data.error==='spaces_entity_disabled'){
      return { ok:false, fallbackLegacy:true };
    }
    if(!res.ok) return { ok:false, err:data.error||'space_failed', message:data.message||data.error };
    await applyTenantApiPayload(data);
    armadaTenantPushedSig.set(`space:${sp.id}`, sig);
  }
  for(const adm of (state.admins||[])){
    if(!adm||!adm.id) continue;
    const sig=tenantItemSig('admin', adm);
    if(armadaTenantPushedSig.get(`admin:${adm.id}`)===sig) continue;
    const expectedRev=adm._entityRev!=null?Number(adm._entityRev):null;
    const { res, data }=await patchAdminPayload(adm, expectedRev);
    if(res.status===503&&data&&data.error==='admins_entity_disabled'){
      return { ok:false, fallbackLegacy:true };
    }
    if(!res.ok) return { ok:false, err:data.error||'admin_failed', message:data.message||data.error };
    await applyTenantApiPayload(data);
    armadaTenantPushedSig.set(`admin:${adm.id}`, sig);
  }
  if(isSuper){
    const sig=tenantItemSig('settings');
    if(armadaTenantPushedSig.get('settings')!==sig){
      const { res, data }=await patchTenantSettingsPayload();
      if(res.status===503&&data&&data.error==='settings_entity_disabled'){
        return { ok:false, fallbackLegacy:true };
      }
      if(!res.ok) return { ok:false, err:data.error||'settings_failed', message:data.message||data.error };
      await applyTenantApiPayload(data);
      armadaTenantPushedSig.set('settings', sig);
    }
  }
  return { ok:true, tenantSync:true };
}
/** Откат этапа 5: документы снова через PATCH /state. */
function armadaAdminLegacyDocumentsPush(){
  try{
    if(typeof window!=='undefined'&&window.ARMADA_ADMIN_LEGACY_DOCUMENTS_STATE) return true;
    if(typeof localStorage!=='undefined'&&localStorage.getItem('armada_admin_legacy_documents_state')==='1') return true;
  }catch(_){}
  return false;
}
function armadaAdminDocumentsApiActive(){
  if(!API_BASE||armadaAdminLegacyDocumentsPush()) return false;
  return armadaApiTokenRole()==='admin';
}
