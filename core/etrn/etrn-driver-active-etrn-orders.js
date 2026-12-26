/* Функции из etrn.js (driverActiveEtrnOrders, sandboxCreateEtrnLocal, etrnAllTitulsSigned, refreshEtrnOrderStatus …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
function driverActiveEtrnOrders(){
  if(typeof DRIVER==='undefined' || !DRIVER) return [];
  return (state.orders||[]).filter(o=>{
    if(!o || !orderEtrnTransportActive(o)) return false;
    if(typeof orderBelongsToDriver==='function' && !orderBelongsToDriver(o)) return false;
    if(!o.etrn && typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
    if(!o.etrn) return false;
    return typeof orderEtrnQrAllowed==='function'?orderEtrnQrAllowed(o):true;
  });
}
function sandboxCreateEtrnLocal(o){
  const extId=`local-${o.id}-${Date.now()}`;
  applyEtrnToOrder(o, {
    operatorId:(state.settings&&state.settings.epdOperator)||'local-stub',
    externalId:extId,
    createdAt:new Date().toISOString(),
    status:'draft',
    tituls:{ t1:'pending', t2:'pending', t3:'pending', t4:'pending' },
    sandbox:true,
    driverSignUrl:`sandbox://etrn/sign/${extId}`,
    shipperSignToken:typeof uuid==='function'?uuid():`t${Date.now()}`
  });
  return o.etrn;
}
function etrnAllTitulsSigned(et){
  const t=et&&et.tituls||{};
  return ['t1','t2','t3','t4'].every(k=>t[k]==='signed');
}
function refreshEtrnOrderStatus(o){
  if(!o||!o.etrn) return;
  const all=etrnAllTitulsSigned(o.etrn);
  const tripClosed=typeof looksClosedOrder==='function'&&looksClosedOrder(o);
  o.etrn.status=(all&&tripClosed)?'signed':'draft';
}
function signEtrnTitul(orderId, titulKey, signedBy, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o||!['t1','t2','t3','t4'].includes(titulKey)) return false;
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  const ext=String(etrnExternalId||'');
  const target=(ext&&list.find(e=>String(e&&e.externalId||'')===ext))||(ext?null:(o.etrn||list[0]));
  if(!target||!target.tituls) return false;
  const view=target===o.etrn?o:{...o, etrn:target};
  const allowed=etrnTitulSignAllowed(view, titulKey);
  if(!allowed.ok){
    if(allowed.message) alert(allowed.message);
    return false;
  }
  if(titulKey==='t1'&&!customerCanSignEtrnT1(view)){
    alert('T1 подписывает только грузоотправитель этой заявки.');
    return false;
  }
  target.tituls[titulKey]='signed';
  target.titulsSignedAt=target.titulsSignedAt||{};
  target.titulsSignedAt[titulKey]=new Date().toISOString();
  if(signedBy) target.titulsSignedBy=target.titulsSignedBy||{}, target.titulsSignedBy[titulKey]=signedBy;
  const multi=Array.isArray(o.etrns)||list.length>1||!!ext;
  if(multi&&typeof etrnApplyList==='function'){ list[list.indexOf(target)]=target; etrnApplyList(o,list); } else o.etrn=target;
  refreshEtrnOrderStatus(view);
  upsertOrder(o);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch(`etrn-${titulKey}-sign`);
  etrnPersistOrder(o);
  etrnTitulPersistAfterSign(o, titulKey);
  if(typeof logOpsEvent==='function') logOpsEvent('etrn',`Подписан ${titulKey} заказ ${o.sequentialNumber}`,{ orderId, titulKey, externalId:target.externalId||null });
  return true;
}
function orderShipperSameAsCustomer(o){
  return !o || o.shipperSameAsCustomer!==false;
}
function normCompanyInn(inn){
  return String(inn||'').replace(/\D/g,'');
}
function innsEqual(a,b){
  const x=normCompanyInn(a), y=normCompanyInn(b);
  return !!(x && y && x===y);
}
function namesEqualLoose(a,b){
  const x=String(a||'').trim().toLowerCase().replace(/\s+/g,' ');
  const y=String(b||'').trim().toLowerCase().replace(/\s+/g,' ');
  return !!(x && y && x===y);
}
/** Компания текущего входа /z (нужен непустой companyId). */
function currentPortalCompany(){
  if(typeof currentCustomer==='undefined'||!currentCustomer) return null;
  const id=String(currentCustomer.companyId||'').trim();
  if(!id) return null;
  const co=typeof findCompanyById==='function'?findCompanyById(id):null;
  return co||{id, name:currentCustomer.name||'', inn:currentCustomer.inn||''};
}
/**
 * Заявка видна в /z только если эта компания — заказчик, ГО или ГП.
 * Пустые id/ИНН не считаются совпадением (иначе чужие заявки «прилипают»).
 */
function orderBelongsToPortalCompany(o, co){
  if(!o||!co||!co.id) return false;
  const cid=String(co.id||'').trim();
  if(!cid) return false;
  if(o.customerId && String(o.customerId)===cid) return true;
  if(innsEqual(o.customerInn, co.inn)) return true;
  if(orderShipperSameAsCustomer(o)){
    if(o.customerId && String(o.customerId)===cid) return true;
  } else {
    if(innsEqual(o.shipperInn, co.inn)) return true;
    if(namesEqualLoose(o.shipperName, co.name)) return true;
  }
  if(innsEqual(o.consigneeInn, co.inn)) return true;
  if(namesEqualLoose(o.consigneeName, co.name)) return true;
  return false;
}
function orderShipperInfo(o){
  if(!o) return {name:'', phone:'', inn:'', sameAsCustomer:true};
  if(orderShipperSameAsCustomer(o)){
    const co=typeof findCompanyById==='function'?findCompanyById(o.customerId):null;
    return {
      name:co&&co.name||o.customer||'',
      inn:co&&co.inn||o.customerInn||'',
      phone:typeof formatPhone==='function'?formatPhone(o.contactPhone||co&&co.portalPhone||''):'',
      sameAsCustomer:true
    };
  }
  return {
    name:String(o.shipperName||'').trim(),
    inn:String(o.shipperInn||'').trim(),
    phone:typeof formatPhone==='function'?formatPhone(o.shipperPhone||''):String(o.shipperPhone||''),
    email:String(o.shipperEmail||'').trim(),
    sameAsCustomer:false
  };
}
function shipperEtrnT1TokenFromUrl(){
  try{
    const q=new URLSearchParams(location.search||'');
    const orderId=String(q.get('etrn-t1')||'').trim();
    const token=String(q.get('t')||'').trim();
    if(!orderId||!token) return null;
    return { orderId, token };
  }catch(_){ return null; }
}
function orderEtrnDriverNepAt(o, kind){
  const n=o&&o.etrnDriverNep;
  return (n&&n[kind+'At'])||null;
}
function etrnPrereqDone(o, req){
  if(req.indexOf('nep:')===0) return !!orderEtrnDriverNepAt(o, req.slice(4));
  return !!(o.etrn&&o.etrn.tituls&&o.etrn.tituls[req]==='signed');
}
function etrnPrereqLabel(req){
  if(req==='nep:load') return 'подтверждение водителя «груз принял»';
  if(req==='nep:unload') return 'подтверждение водителя «груз сдал»';
  return 'подпись '+req.toUpperCase();
}
/** НЭП водителя: kind = 'load' («груз принял») | 'unload' («груз сдал»). Идёт с ходом рейса (PATCH /driver/orders). */
function driverConfirmEtrnNep(orderId, kind){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o||!o.etrn||(kind!=='load'&&kind!=='unload')) return false;
  if(kind==='load'&&!etrnPrereqDone(o,'t1')){ alert('Сначала подпись T1 грузоотправителя.'); return false; }
  if(orderEtrnDriverNepAt(o, kind)) return true;
  const by=typeof DRIVER!=='undefined'&&DRIVER?DRIVER:'водитель';
  o.etrnDriverNep=Object.assign({}, o.etrnDriverNep||{}, { [kind+'At']:new Date().toISOString(), [kind+'By']:by });
  upsertOrder(o);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch(`etrn-nep-${kind}`);
  if(typeof logOpsEvent==='function') logOpsEvent('etrn',`НЭП водителя (${kind==='load'?'принял':'сдал'}) заказ ${o.sequentialNumber}`,{ orderId, kind });
  return true;
}
function etrnTitulSignAllowed(o, titulKey){
  if(!o||!o.etrn||!o.etrn.tituls) return { ok:false, message:'Нет ЭТрН' };
  const t=o.etrn.tituls;
  if(titulKey==='t1'){
    if(typeof orderTransportAppSignedForEtrn==='function'&&!orderTransportAppSignedForEtrn(o)){
      return { ok:false, message:'Сначала подпишите договор‑заявку — затем T1.' };
    }
    return { ok:true };
  }
  const miss=(ETRN_SIGN_PREREQ[titulKey]||[]).find(req=>!etrnPrereqDone(o, req));
  if(miss) return { ok:false, message:`Сначала ${etrnPrereqLabel(miss)}.` };
  return { ok:true };
}
function etrnTitulPersistAfterSign(o, titulKey){
  if(!o||!o.id) return;
  if(titulKey==='t1'){
    const link=shipperEtrnT1TokenFromUrl();
    if(link&&link.orderId===o.id&&typeof persistShipperEtrnT1Immediate==='function'){
      persistShipperEtrnT1Immediate(o.id, link.token).catch(()=>{});
      return;
    }
    if(typeof currentCustomer!=='undefined'&&currentCustomer&&typeof portalPersistCustomerOrder==='function'){
      portalPersistCustomerOrder(o.id).catch(()=>{});
      return;
    }
  }
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&typeof persistAdminOrderImmediate==='function'){
    persistAdminOrderImmediate(o.id, { isNew:false }).catch(()=>{});
    return;
  }
  if(typeof DRIVER!=='undefined'&&DRIVER&&typeof persistOrderAssignmentImmediate==='function'){
    persistOrderAssignmentImmediate(o.id).catch(()=>{});
  }
}
