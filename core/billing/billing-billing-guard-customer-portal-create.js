/* Функции из billing.js (billingGuardCustomerPortalCreate, billingGuardCustomerPortalCreateWithServer, billingGuard, billingGuardApi …) — перенесено без изменений, фаза 7.4. Грузится ДО billing.js. */
function billingGuardCustomerPortalCreate(spaceId){
  if(!spaceId){
    return {ok:false, message:'Не указан кабинет перевозчика — заявку с портала создать нельзя.'};
  }
  const space=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  const root=billingRoot();
  const prev=root.spaces[spaceId];
  const normalized=normalizePortalBillingRaw(prev||{}, space);
  root.spaces[spaceId]=normalizeSpaceBilling(normalized, space);
  const st=resolveBillingStatus(root.spaces[spaceId]);
  if(st==='suspended') return {ok:false, status:st, message:'Подписка приостановлена. Свяжитесь с оператором платформы.'};
  return {ok:true, status:st};
}
/** Портал заказчика: локальный guard + при отказе — billing с сервера (устаревший billing в LS). */
async function billingGuardCustomerPortalCreateWithServer(spaceId){
  let g=billingGuardCustomerPortalCreate(spaceId);
  if(g.ok) return g;
  if(!spaceId||typeof API_BASE!=='string'||!API_BASE) return g;
  try{
    if(typeof fetchServerState==='function'){
      const rec=await fetchServerState(15000);
      if(rec&&rec.payload&&rec.payload.billing&&typeof applyBillingPayload==='function'){
        applyBillingPayload(rec.payload.billing);
      }
    }
  }catch(_){}
  g=billingGuardCustomerPortalCreate(spaceId);
  if(g.ok) return g;
  const remote=await billingGuardApi(spaceId,'create_order');
  if(remote&&typeof remote.ok==='boolean') return remote;
  return g;
}
function billingGuard(spaceId, action){
  if(action==='create_order'&&!spaceId){
    return {ok:false, message:'Не указан кабинет перевозчика — заявку с портала создать нельзя.'};
  }
  if(action==='create_order' && typeof armadaCustomerPortalActive==='function' && armadaCustomerPortalActive()){
    return billingGuardCustomerPortalCreate(spaceId);
  }
  const writeActions=new Set(['create_order','edit_order','close_order','add_driver','add_vehicle','add_admin','publish_exchange','claim_exchange','create_shift','create_etrn']);
  if(writeActions.has(action)){
    const w=billingCanWrite(spaceId);
    if(!w.ok) return w;
  }
  if(action==='publish_exchange' || action==='claim_exchange'){
    const ex=billingCanUseExchange(spaceId);
    if(!ex.ok) return ex;
  }
  if(action==='export_data'){
    const ex=billingCanUseDocsExport1c(spaceId);
    if(!ex.ok) return ex;
  }
  if(action==='print_tn'){
    const tn=billingCanUseTnPrint(spaceId);
    if(!tn.ok) return tn;
  }
  if(action==='create_etrn'){
    const et=billingCanUseEtrn(spaceId);
    if(!et.ok) return et;
  }
  if(action==='add_driver'){
    const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
    if(sp&&typeof ownerDriverDriverLimitGuard==='function'){
      const og=ownerDriverDriverLimitGuard(sp);
      if(!og.ok) return og;
    }
    const lim=billingLimitsForSpace(spaceId);
    const use=billingUsageForSpace(spaceId);
    if(use.drivers>=lim.drivers) return {ok:false, message:`Лимит водителей (${lim.drivers}). Upgrade тарифа или add-on +${BILLING_ADDON_UNITS}.`};
  }
  if(action==='add_vehicle'){
    const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
    if(sp&&typeof ownerDriverVehicleLimitGuard==='function'){
      const og=ownerDriverVehicleLimitGuard(sp);
      if(!og.ok) return og;
    }
    const lim=billingLimitsForSpace(spaceId);
    const use=billingUsageForSpace(spaceId);
    if(use.vehicles>=lim.vehicles) return {ok:false, message:`Лимит ТС (${lim.vehicles}). Upgrade тарифа или add-on +${BILLING_ADDON_UNITS}.`};
  }
  if(action==='add_admin'){
    const lim=billingLimitsForSpace(spaceId);
    const use=billingUsageForSpace(spaceId);
    if(use.admins>=lim.admins) return {ok:false, message:`Лимит логистов (${lim.admins}) — смените тариф.`};
  }
  return {ok:true};
}
/** Серверная проверка через armada-api (C-05). null если API недоступен. */
async function billingGuardApi(spaceId, action){
  if(!API_BASE || typeof armadaApiJsonHeaders!=='function') return null;
  try{
    const b=getBillingForSpace(spaceId);
    const usage=billingUsageForSpace(spaceId);
    const reqInit={
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify({ spaceId, action, billingSpace:b, usage })
    };
    const res=typeof fetchWithTimeout==='function'
      ? await fetchWithTimeout(`${API_BASE}/billing/guard`, reqInit, 8000)
      : await fetch(`${API_BASE}/billing/guard`, reqInit);
    if(!res.ok) return null;
    return await res.json();
  }catch(_){ return null; }
}
/** Локальный guard + сервер (если API доступен). */
async function billingGuardWithServer(spaceId, action){
  const local=billingGuard(spaceId, action);
  if(!local.ok) return local;
  if(action==='create_order' && typeof armadaCustomerPortalActive==='function' && armadaCustomerPortalActive()){
    if(local.ok) return local;
    const remote=await billingGuardApi(spaceId, action);
    if(remote&&typeof remote.ok==='boolean') return remote;
    return local;
  }
  const remote=await billingGuardApi(spaceId, action);
  if(remote && remote.ok===false) return remote;
  return local;
}

function billingGuardCurrentAdmin(action){
  const sid=currentSpaceId();
  if(!sid && currentAdmin && currentAdmin.isSuper) return {ok:true};
  return billingGuard(sid, action);
}
/** C-05: локальный guard + armada-api для текущего space админа. */
async function billingGuardCurrentAdminWithServer(action){
  const sid=currentSpaceId();
  if(!sid && currentAdmin && currentAdmin.isSuper) return {ok:true};
  return await billingGuardWithServer(sid, action);
}

function orderCarrierPriceBase(order){
  if(!order) return 0;
  const pfc=+(order.priceForCarrier);
  if(pfc>0) return pfc;
  const cp=+(order.carrierPrice);
  if(cp>0) return cp;
  return 0;
}

function billingOrderCommissionBase(order){
  return orderCarrierPriceBase(order);
}

function calcExchangeCommissionAmount(order, billing){
  const base=billingOrderCommissionBase(order);
  if(!(base>0)) return 0;
  const rate=billing&&billing.commissionRate!=null ? +billing.commissionRate : 0.04;
  if(!(rate>0)) return 0;
  const min=billing&&billing.commissionMin!=null ? +billing.commissionMin : BILLING_COMMISSION_MIN;
  const cap=billing&&billing.commissionCap!=null ? +billing.commissionCap : BILLING_COMMISSION_CAP;
  let amt=Math.round(base*rate);
  if(amt<min) amt=min;
  if(cap>0 && amt>cap) amt=cap;
  return amt;
}

function exchangeCommissionSpaceId(order){
  if(!order) return null;
  if(order.partnerSpaceId) return order.partnerSpaceId;
  if(order.spaceId) return order.spaceId;
  return null;
}

function isExchangeDealOrder(order){
  if(!order) return false;
  if(order.exchangeCommissionApplied) return false;
  return !!(order.exchangeListedAt || order.partnerSpaceId || order.wasOnExchange);
}

function orderClosedForBilling(order){
  if(typeof looksClosedOrder==='function') return looksClosedOrder(order);
  if(!order||order.cancelledAt) return false;
  return !!(order.closedAt || (order.endOdometer!=null && order.loadedKm!=null));
}

function removeBillingEntriesForOrders(orderIds){
  const delSet=new Set((orderIds||[]).filter(Boolean));
  if(!delSet.size) return false;
  let changed=false;
  const root=billingRoot();
  Object.keys(root.spaces||{}).forEach(spaceId=>{
    const b=root.spaces[spaceId];
    if(!b||!Array.isArray(b.ledger)) return;
    const remove=b.ledger.filter(e=>e&&e.orderId&&delSet.has(e.orderId));
    if(!remove.length) return;
    let balanceDelta=0;
    remove.forEach(e=>{
      if(e.type==='exchange_commission') balanceDelta+=Math.abs(Number(e.amount)||0);
    });
    b.ledger=b.ledger.filter(e=>!e||!e.orderId||!delSet.has(e.orderId));
    if(balanceDelta>0) b.balance=(Number(b.balance)||0)+balanceDelta;
    changed=true;
  });
  if(changed) bumpDataEpoch('billing-order-delete');
  return changed;
}
