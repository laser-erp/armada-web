/* Хранилище (store.js): documentsItemSig, patchContractPayload, patchInvoicePayload … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function documentsItemSig(kind, item){
  if(kind==='space-docs'){
    const sid=item&&item.spaceId;
    const tpl=sid&&state.docTemplates&&state.docTemplates.spaces?state.docTemplates.spaces[sid]:null;
    return `space-docs:${sid}:${JSON.stringify(tpl||{})}:${JSON.stringify(state.contractsCounter||{})}`;
  }
  if(kind==='epd'){
    return `epd:${item.spaceId}:${JSON.stringify(item.epd||{})}`;
  }
  if(!item||!item.id) return '';
  const copy=structuredClone(item);
  delete copy._entityRev;
  return `${kind}:${item.id}:${JSON.stringify(copy)}`;
}
async function patchContractPayload(contract, expectedRev){
  const body={ contract:fleetEntityCloneForApi(contract) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const sid=String(contract.spaceId||'').trim();
  const cid=String(contract.id||'').trim();
  const useCreate=!cid&&(expectedRev==null||Number.isNaN(Number(expectedRev))||Number(expectedRev)===0);
  const url=useCreate&&sid
    ? `/spaces/${encodeURIComponent(sid)}/contracts`
    : `/contracts/${encodeURIComponent(cid)}`;
  const method=useCreate&&sid?'POST':'PATCH';
  let res=await fetchArmadaApi(url, {
    method,
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  let data=await res.json().catch(()=>({}));
  // 15.12: legacy-договор, которого ещё нет в коллекции (например, ctr-mig-fw-… из старой карточки заказчика):
  // PATCH → 404 not_found. Создаём его POST-ом, иначе падал весь push (профиль/контакты не сохранялись).
  if(res.status===404&&sid&&cid&&!useCreate){
    const createBody={ contract:fleetEntityCloneForApi(contract) };
    const res2=await fetchArmadaApi(`/spaces/${encodeURIComponent(sid)}/contracts`, {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify(createBody),
    }, PATCH_TIMEOUT_MS, true);
    const data2=await res2.json().catch(()=>({}));
    return { res:res2, data:data2, createdAfter404:true };
  }
  return { res, data };
}
async function patchInvoicePayload(invoice, expectedRev){
  const body={ invoice:fleetEntityCloneForApi(invoice) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const sid=String(invoice.spaceId||'').trim();
  const iid=String(invoice.id||'').trim();
  const useCreate=!iid&&(expectedRev==null||Number.isNaN(Number(expectedRev))||Number(expectedRev)===0);
  const url=useCreate&&sid
    ? `/spaces/${encodeURIComponent(sid)}/invoices`
    : `/invoices/${encodeURIComponent(iid)}`;
  const method=useCreate&&sid?'POST':'PATCH';
  let res=await fetchArmadaApi(url, {
    method,
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  let data=await res.json().catch(()=>({}));
  if(res.status===404&&sid&&iid&&!useCreate){
    const res2=await fetchArmadaApi(`/spaces/${encodeURIComponent(sid)}/invoices`, {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify({ invoice:fleetEntityCloneForApi(invoice) }),
    }, PATCH_TIMEOUT_MS, true);
    const data2=await res2.json().catch(()=>({}));
    return { res:res2, data:data2, createdAfter404:true };
  }
  return { res, data };
}
async function patchSpaceDocumentsBundle(spaceId, expectedRev){
  const sid=String(spaceId||'').trim();
  const templates=state.docTemplates&&state.docTemplates.spaces&&state.docTemplates.spaces[sid]
    ? state.docTemplates.spaces[sid]
    : {};
  const body={
    docTemplates:{ spaces:{ [sid]:templates }, platform:(state.docTemplates&&state.docTemplates.platform)||{} },
    contractsCounter:state.contractsCounter||null,
  };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const res=await fetchArmadaApi(`/spaces/${encodeURIComponent(sid)}/documents`, {
    method:'PATCH',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}
function applyDocumentsApiPayload(data){
  if(data&&data.dataEpoch!=null){
    const epoch=Number(data.dataEpoch)||0;
    if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
  }
  if(data&&data.contract){
    const c=data.contract;
    const list=state.contracts||(state.contracts=[]);
    const i=list.findIndex(x=>x&&x.id===c.id);
    const withRev={...c};
    if(data.rev) withRev._entityRev=data.rev;
    if(i>=0) list[i]={...list[i], ...withRev};
    else list.unshift(withRev);
  }
  if(data&&data.invoice){
    const inv=data.invoice;
    const list=state.invoices||(state.invoices=[]);
    const i=list.findIndex(x=>x&&x.id===inv.id);
    const withRev={...inv};
    if(data.rev) withRev._entityRev=data.rev;
    if(i>=0) list[i]={...list[i], ...withRev};
    else list.unshift(withRev);
  }
  if(data&&data.docTemplates&&typeof applyDocTemplatesPayload==='function'){
    applyDocTemplatesPayload(data.docTemplates);
  }else if(data&&data.docTemplates&&data.docTemplates.spaces){
    if(!state.docTemplates) state.docTemplates={spaces:{}, platform:{}};
    Object.assign(state.docTemplates.spaces, data.docTemplates.spaces);
    if(data.docTemplates.platform) state.docTemplates.platform=data.docTemplates.platform;
  }
  if(data&&data.contractsCounter) state.contractsCounter=data.contractsCounter;
  if(data&&data.epd&&data.spaceId){
    if(!state.epdBySpace) state.epdBySpace={};
    state.epdBySpace[data.spaceId]=data.epd;
  }
  try{
    if(data&&data.payload&&typeof mergeFullRemotePreservingLocal==='function'){
      mergeFullRemotePreservingLocal(data.payload);
    }
  }catch(err){ console.warn('documents api merge', err); }
  persistLocalOnly();
  touchSyncServerOk();
}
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
