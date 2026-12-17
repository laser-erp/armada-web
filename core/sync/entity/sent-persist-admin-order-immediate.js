/* Функции из core/sync/sync-entity.js (persistAdminOrderImmediate, postCustomerOrderPayload, postCustomerPortalOrderDirect) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-entity.js. */

async function persistAdminOrderImmediate(orderOrId, opts={}){
  const orderRef=orderOrId&&typeof orderOrId==='object'
    ?orderOrId
    :(state.orders||[]).find(o=>o&&o.id===orderOrId);
  if(!orderRef||!orderRef.id) return { ok:false, err:'no_order' };
  const oid=orderRef.id;
  const prev=adminOrderPushById.get(oid);
  if(prev) await prev.catch(()=>{});
  const run=(async()=>{
  persistLocalOnly();
  if(navigator.onLine===false){
    syncStatus='local';
    if(typeof updateSyncHint==='function') updateSyncHint();
    return { ok:false, offline:true };
  }
  abortQueuedStatePush();
  await awaitSyncPushInFlightCapped(12000);
  let order=(state.orders||[]).find(o=>o&&o.id===oid)||orderRef;
  if(!order||!order.id) return { ok:false, err:'no_order' };
  // 16.12: slim-проекция из super-hub не должна уходить в запись. Сначала догружаем полный заказ
  // (карточка могла быть открыта из списка без гидратации); если полного нет — отказываем без HTTP.
  if(typeof adminOrderIsHubProjection==='function'&&adminOrderIsHubProjection(order)){
    let fetched=null;
    if(typeof armadaSuperFetchOrderFullFromApi==='function'){
      try{ fetched=await armadaSuperFetchOrderFullFromApi(oid); }catch(_){ fetched=null; }
    }
    const live=(state.orders||[]).find(o=>o&&o.id===oid);
    const full=(live&&!adminOrderIsHubProjection(live))
      ?live
      :(fetched&&!adminOrderIsHubProjection(fetched)?fetched:null);
    if(!full){
      return {
        ok:false,
        err:'order_not_hydrated',
        message:'Заявка ещё не загружена полностью — откройте карточку и повторите',
      };
    }
    order=full;
  }
  carryOrderCancellationFields(orderRef, order);
  carryOrderEtrnSignatures(orderRef, order);
  syncStatus='syncing';
  if(typeof updateSyncHint==='function') updateSyncHint();
  let lastErr=null;
  const isNew=opts.isNew===true;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const adminWrite=typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id;
      if(adminWrite&&typeof syncAdminSessionFromRoleJwt==='function') syncAdminSessionFromRoleJwt();
      const adminTokOpts=adminWrite
        ?{
          pin:armadaApiAuthRetryOpts&&armadaApiAuthRetryOpts.pin,
          meta:{
            role:'admin',
            id:currentAdmin.id,
            spaceId:currentAdmin.spaceId||null,
          },
        }
        :{};
      await ensureArmadaApiToken(adminTokOpts);
      let role=armadaApiTokenRole();
      if(role!=='admin'&&role!=='owner_driver'&&adminWrite){
        const pin=armadaApiAuthRetryOpts&&armadaApiAuthRetryOpts.pin;
        if(pin&&typeof armadaApiVerifyAdminSession==='function'){
          await armadaApiVerifyAdminSession(pin);
          role=armadaApiTokenRole();
        }else if(typeof armadaApiLogin==='function'&&armadaApiAuthRetryOpts
          &&armadaApiAuthRetryOpts.meta&&armadaApiAuthRetryOpts.meta.role==='admin'
          &&armadaApiAuthRetryOpts.pin){
          await armadaApiLogin(armadaApiAuthRetryOpts.pin, armadaApiAuthRetryOpts.meta);
          role=armadaApiTokenRole();
        }
      }
      if(role!=='admin'&&role!=='owner_driver'){
        return { ok:false, err:'not_admin_role', message:'Нужен вход логиста или частного перевозчика' };
      }
      const live=(state.orders||[]).find(x=>x&&x.id===order.id);
      // Не откатывать версию на старую из state (26.10: 409 ×3 при отмене заявки в рейсе)
      if(live&&live._entityRev!=null&&!(Number(order._entityRev)>=Number(live._entityRev))) order._entityRev=Number(live._entityRev);
      // Отмена, 3-я попытка: свежая копия с сервера + поля отмены, без проверки версии (водитель пишет заказ в это же время)
      const expectedRev=!isNew&&order._entityRev!=null&&!(attempt===2&&order.cancelledAt)?Number(order._entityRev):null;
      abortQueuedStatePush();
      const { res, data }=await postAdminOrderPayload(order, isNew, expectedRev);
      if(res.ok&&!(data&&(data.orderId||data.order||data.payload))){
        lastErr=new Error('admin_order_empty_response');
        continue;
      }
      if(!res.ok){
        if(isNew&&res.status===409&&data&&data.error==='order_already_exists'){
          await applyAdminOrderApiResponse(data);
          abortQueuedStatePush();
          applySyncPushSuccess();
          return { ok:true, alreadyExists:true, dataEpoch:data.dataEpoch };
        }
        if(res.status===409&&data&&data.error==='rev_conflict'&&data.rev!=null){
          // Версия — с сервера; отмена — на свежую копию заказа (не затирать одометры водителя устаревшей копией логиста)
          order._entityRev=Number(data.rev);
          if(order.cancelledAt){
            const srv=await adminOrderFreshFromServer(order.id);
            if(srv){
              carryOrderCancellationFields(order, srv);
              srv._entityRev=Number(data.rev);
              order=srv;
            }
          }
          lastErr=new Error('rev_conflict');
          continue;
        }
        const msg=data.message||data.error||(`HTTP ${res.status}`);
        return { ok:false, err:data.error||'admin_order_failed', message:String(msg) };
      }
      await applyAdminOrderApiResponse(data);
      if(data.rev!=null) order._entityRev=Number(data.rev);
      markAdminOrderPushed(order);
      abortQueuedStatePush();
      if(typeof relinkShiftOrderRefs==='function') relinkShiftOrderRefs();
      applySyncPushSuccess();
      const outRev=data.rev!=null?Number(data.rev):order._entityRev;
      return { ok:true, dataEpoch:data.dataEpoch, rev:outRev };
    }catch(err){
      lastErr=err;
      console.warn('admin order push attempt', attempt+1, err);
    }
  }
  applySyncPushFailure(lastErr, 'admin order push');
  return { ok:false, offline:false, err:lastErr, message:lastErr&&lastErr.message?String(lastErr.message):'Не удалось сохранить заказ на сервере' };
  })();
  adminOrderPushById.set(oid, run);
  try{
    return await run;
  }finally{
    if(adminOrderPushById.get(oid)===run) adminOrderPushById.delete(oid);
  }
}

async function postCustomerOrderPayload(item){
  const body={
    dataEpoch:Number(state.dataEpoch)||0,
    order:item.order,
  };
  if(item.lead) body.customerPortalLead=item.lead;
  const res=await fetchArmadaApi('/customer/orders', {
    method:'POST',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}

async function postCustomerPortalOrderDirect(order, lead){
  if(!API_BASE||!order||!order.id) return { ok:false, err:'no_order' };
  if(navigator.onLine===false) return { ok:false, offline:true };
  if(typeof ensureCustomerPortalApiToken==='function'){
    const custOk=await ensureCustomerPortalApiToken();
    if(!custOk&&armadaApiTokenRole()!=='customer'){
      return { ok:false, err:'not_customer_role' };
    }
  }else if(armadaApiTokenRole()!=='customer'){
    return { ok:false, err:'not_customer_role' };
  }
  const item={ order, lead:lead||null };
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const { res, data }=await postCustomerOrderPayload(item);
      if(res.status===409){
        const errCode=data&&data.error;
        if(errCode==='order_already_exists'||errCode==='duplicate_order'){
          await applyAdminOrderApiResponse({...data, orderId:data.orderId||order.id});
          const saved=(state.orders||[]).find(o=>o&&o.id===order.id)||order;
          if(data.orderNumber!=null) saved.sequentialNumber=data.orderNumber;
          return { ok:true, order:saved, orderNumber:data.orderNumber??saved.sequentialNumber };
        }
      }
      if(!res.ok){
        const msg=String(data.message||data.error||`HTTP ${res.status}`);
        // БАГИ №157: код ошибки (billing_guard…) — отдельно от текста, по нему портал выбирает текст для заказчика
        return { ok:false, status:res.status, err:String(data.error||msg), error:data.error||null, message:msg };
      }
      if(data.orderNumber!=null) order.sequentialNumber=data.orderNumber;
      const optimistic={...order};
      const olist=state.orders||(state.orders=[]);
      const oi=olist.findIndex(o=>o&&o.id===order.id);
      if(oi>=0) olist[oi]={...olist[oi], ...optimistic};
      else olist.unshift(optimistic);
      persistLocalOnly();
      await applyAdminOrderApiResponse(data);
      const saved=(state.orders||[]).find(o=>o&&o.id===order.id)||order;
      if(data.orderNumber!=null) saved.sequentialNumber=data.orderNumber;
      touchSyncServerOk();
      return { ok:true, order:saved, orderNumber:data.orderNumber??saved.sequentialNumber };
    }catch(err){
      lastErr=err;
      console.warn('customer portal order direct', attempt+1, err);
    }
  }
  return { ok:false, err:lastErr, message:lastErr&&lastErr.message?String(lastErr.message):'customer_order_failed' };
}
