/* Функции store.js (syncAdminDocumentsFromState, snapshotStripDocumentsForEntityApi) — перенесено без изменений (разделение >200 строк). */
async function syncAdminDocumentsFromState(){
  if(!armadaAdminDocumentsApiActive()) return { ok:true, skipped:true };
  await ensureArmadaApiToken({});
  // P0 task-50: bulk-синк не должен трогать чужие кабинеты.
  // У не-супера в state могли оказаться contracts/invoices/docTemplates/epdBySpace всех space —
  // раньше для каждого слался PATCH, сервер clamp'ил в свой space и затирал ЭТрН (b713 → pending).
  const isSuper = typeof isSuperAdmin==='function' ? !!isSuperAdmin() : false;
  let ownSpace='';
  try{ if(typeof currentSpaceId==='function') ownSpace=String(currentSpaceId()||'').trim(); }catch(_){}
  if(!ownSpace&&typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.spaceId) ownSpace=String(currentAdmin.spaceId||'').trim();
  const ownOnly = (sid)=> isSuper || (!!ownSpace && String(sid||'').trim()===ownSpace);
  const spaceIds=new Set();
  if(isSuper){
    (state.contracts||[]).forEach(c=>{ if(c&&c.spaceId) spaceIds.add(c.spaceId); });
    (state.invoices||[]).forEach(i=>{ if(i&&i.spaceId) spaceIds.add(i.spaceId); });
    if(state.docTemplates&&state.docTemplates.spaces){
      Object.keys(state.docTemplates.spaces).forEach(sid=>spaceIds.add(sid));
    }
    Object.keys(state.epdBySpace||{}).forEach(sid=>spaceIds.add(sid));
    if(typeof currentSpaceId==='function'){
      const cs=currentSpaceId();
      if(cs) spaceIds.add(cs);
    }
  } else if(ownSpace){
    spaceIds.add(ownSpace);
  }
  for(const c of (state.contracts||[])){
    if(!c||!c.id) continue;
    if(!ownOnly(c.spaceId)) continue;
    const sig=documentsItemSig('contract', c);
    if(armadaDocumentsPushedSig.get(`contract:${c.id}`)===sig) continue;
    const expectedRev=c._entityRev!=null?Number(c._entityRev):null;
    const { res, data }=await patchContractPayload(c, expectedRev);
    if(res.status===503&&(data.error==='contracts_entity_disabled'||data.error==='invoices_entity_disabled')){
      return { ok:false, fallbackLegacy:true };
    }
    if(!res.ok){
      // 15.12: конфликт/валидация одного договора не срывает весь push (иначе не сохранялись профиль/контакты)
      if(res.status===400||res.status===409){
        armadaDocumentsPushedSig.set(`contract:${c.id}`, sig);
        if(typeof console!=='undefined'&&console.warn) console.warn('admin docs sync: договор пропущен', c.id, data.error||res.status);
        continue;
      }
      return { ok:false, err:data.error||'contract_failed', message:data.message||data.error };
    }
    await applyDocumentsApiPayload(data);
    armadaDocumentsPushedSig.set(`contract:${c.id}`, sig);
  }
  for(const inv of (state.invoices||[])){
    if(!inv||!inv.id) continue;
    if(!ownOnly(inv.spaceId)) continue;
    const sig=documentsItemSig('invoice', inv);
    if(armadaDocumentsPushedSig.get(`invoice:${inv.id}`)===sig) continue;
    const expectedRev=inv._entityRev!=null?Number(inv._entityRev):null;
    const { res, data }=await patchInvoicePayload(inv, expectedRev);
    if(res.status===503&&data.error==='invoices_entity_disabled'){
      return { ok:false, fallbackLegacy:true };
    }
    if(!res.ok){
      if(res.status===400||res.status===409){
        armadaDocumentsPushedSig.set(`invoice:${inv.id}`, sig);
        if(typeof console!=='undefined'&&console.warn) console.warn('admin docs sync: счёт пропущен', inv.id, data.error||res.status);
        continue;
      }
      return { ok:false, err:data.error||'invoice_failed', message:data.message||data.error };
    }
    await applyDocumentsApiPayload(data);
    armadaDocumentsPushedSig.set(`invoice:${inv.id}`, sig);
  }
  for(const sid of spaceIds){
    const sig=documentsItemSig('space-docs', { spaceId:sid });
    if(armadaDocumentsPushedSig.get(`space-docs:${sid}`)!==sig){
      const { res, data }=await patchSpaceDocumentsBundle(sid, null);
      if(res.status===503&&data.error==='doc_templates_entity_disabled'){
        return { ok:false, fallbackLegacy:true };
      }
      if(!res.ok) return { ok:false, err:data.error||'space_docs_failed', message:data.message||data.error };
      await applyDocumentsApiPayload(data);
      armadaDocumentsPushedSig.set(`space-docs:${sid}`, sig);
    }
    // P0 task-50: epd из bulk-синка шлёт только супер (для всех space — как задумано).
    // Не-супер epd из bulk НЕ шлёт вовсе: ЭТрН меняется только явным действием («Переподключить»/настройкой),
    // иначе каждое открытие /a переписывало запись и двигало rev.
    const epdRec=isSuper&&state.epdBySpace&&state.epdBySpace[sid];
    if(epdRec){
      const epSig=documentsItemSig('epd', { spaceId:sid, epd:epdRec });
      if(armadaDocumentsPushedSig.get(`epd:${sid}`)!==epSig){
        const headers=armadaApiJsonHeaders();
        const res=await fetchArmadaApi(`/spaces/${encodeURIComponent(sid)}/epd-connection`, {
          method:'PATCH', headers, body:JSON.stringify({ epd:epdRec })
        }, PATCH_TIMEOUT_MS, true);
        const data=await res.json().catch(()=>({}));
        if(res.status===503&&data.error==='epd_entity_disabled'){
          return { ok:false, fallbackLegacy:true };
        }
        if(!res.ok) return { ok:false, err:data.error||'epd_failed', message:data.message||data.error };
        await applyDocumentsApiPayload({ ...data, spaceId:sid });
        armadaDocumentsPushedSig.set(`epd:${sid}`, epSig);
      }
    }
  }
  return { ok:true, documentsSync:true };
}
function snapshotStripDocumentsForEntityApi(payload){
  if(!payload||typeof payload!=='object') return payload;
  if(!armadaAdminDocumentsApiActive()) return payload;
  const out=structuredClone(payload);
  delete out.contracts;
  delete out.invoices;
  delete out.docTemplates;
  delete out.contractsCounter;
  delete out.epdBySpace;
  return out;
}
