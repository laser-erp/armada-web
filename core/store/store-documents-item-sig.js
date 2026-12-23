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
    if(res2.ok&&data2&&data2.contractId) contract.id=String(data2.contractId);
    if(res2.ok&&data2&&data2.rev!=null) contract._entityRev=Number(data2.rev);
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
    if(res2.ok&&data2&&data2.invoiceId) invoice.id=String(data2.invoiceId);
    if(res2.ok&&data2&&data2.rev!=null) invoice._entityRev=Number(data2.rev);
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

/* Синк документов админа вынесен в store-sync-admin-documents.js (разделение >200 строк). */
