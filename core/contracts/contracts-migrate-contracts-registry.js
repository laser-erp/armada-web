/* Функции из contracts.js (migrateContractsRegistry, cpIdFromOrder, createMainContractDraft, ensureTripContractFromTransportApp …) — перенесено без изменений, фаза 7.4. Грузится ДО contracts.js. */
function migrateContractsRegistry(){
  ensureContractsState();
  let changed=false;
  (state.companies||[]).forEach(co=>{
    if(!co||!co.id||typeof companyHasRole!=='function') return;
    if(!companyHasRole(co,'customer')) return;
    const fc=co.frameworkContract;
    if(!fc||typeof fc!=='object') return;
    const migId=`ctr-mig-fw-${co.id}`;
    if(findContractById(migId)) return;
    const nfc=typeof normalizeFrameworkContract==='function'?normalizeFrameworkContract(fc):fc;
    const spaceId=co.spaceId||null;
    const ourId=resolveOurCompanyIdForSpace(spaceId);
    const sig=nfc.signMethod==='edo'?'ukep':(nfc.signMethod==='paper'?'paper':'paper');
    const ctr=upsertContract({
      id:migId,
      contractNumber:nextMainContractNumber(),
      contractDate:(nfc.signedAt||nfc.documentGeneratedAt||co.updatedAt||new Date().toISOString()).slice(0,10),
      ourCompanyId:ourId,
      counterpartyId:co.id,
      type:'carriage',
      subject:'Рамочный договор на перевозку грузов',
      paymentTerms:{days:30, description:'Оплата в течение 30 дней'},
      status:frameworkStatusToContract(nfc.status),
      signedAt:nfc.signedAt||null,
      signatureType:sig,
      edoId:nfc.edoOperator?String(nfc.edoOperator):null,
      spaceId,
      migratedFrom:'frameworkContract'
    });
    if(ctr) changed=true;
  });
  (state.orders||[]).forEach(o=>{
    if(!o||!o.id) return;
    const migId=`ctr-mig-trip-${o.id}`;
    if(findContractById(migId)) return;
    const app=o.transportApp;
    if(!app||typeof app!=='object') return;
    const spaceId=o.partnerSpaceId||o.spaceId||null;
    const ourId=resolveExecutorOurCompanyIdForOrder(o);
    const carrierId=o.carrierCompanyId||app.carrierCompanyId||null;
    const parent=findOrCreateMainCarrierContract(carrierId, ourId, spaceId);
    const ctr=upsertContract({
      id:migId,
      contractNumber:parent?nextTripContractNumber(parent):nextMainContractNumber(),
      contractDate:(app.signedAt||o.createdAt||new Date().toISOString()).slice(0,10),
      ourCompanyId:ourId,
      counterpartyId:carrierId||cpIdFromOrder(o),
      type:'carriage',
      subject:`Договор-заявка №${o.sequentialNumber||'—'} · ${app.route||''}`.trim(),
      paymentTerms:{days:30, description:'По условиям основного договора'},
      status:'active',
      signedAt:app.signedAt||null,
      signatureType:'paper',
      parentContractId:parent?parent.id:null,
      orderId:o.id,
      spaceId,
      migratedFrom:'transportApp'
    });
    if(ctr){
      if(!o.tripContractId) o.tripContractId=ctr.id;
      if(parent&&!o.carrierContractId) o.carrierContractId=parent.id;
      changed=true;
    }
  });
  if(changed&&typeof bumpDataEpoch==='function') bumpDataEpoch('contracts-registry');
  return changed;
}
function cpIdFromOrder(o){
  if(o.customerId) return o.customerId;
  const n=String(o.customer||'').trim();
  const hit=n&&typeof findCompanyByName==='function'?findCompanyByName(n):null;
  return hit&&hit.id||null;
}
function createMainContractDraft(opts){
  opts=opts||{};
  const ourId=opts.ourCompanyId||(typeof currentOwnCompany==='function'&&currentOwnCompany()&&currentOwnCompany().id);
  const cpId=opts.counterpartyId;
  if(!ourId||!cpId) return null;
  const co=findCompanyById(cpId);
  const contractDate=contractDateOnly(opts.contractDate)||new Date().toISOString().slice(0,10);
  return upsertContract({
    id:opts.id||uuid(),
    contractNumber:String(opts.contractNumber||'').trim()||nextMainContractNumber(),
    contractDate,
    // 14.12: срок действия — из ЭЗЗ, иначе год с даты договора (явно пусто — бессрочный)
    validUntil:opts.validUntil!==undefined?contractDateOnly(opts.validUntil):addYearsToContractDate(contractDate,1),
    ourCompanyId:ourId,
    counterpartyId:cpId,
    type:opts.type||'carriage',
    subject:opts.subject||((opts.type||'carriage')==='carriage'?'Договор перевозки грузов':(co?`Договор с ${co.name}`:'Перевозка грузов')),
    paymentTerms:opts.paymentTerms,
    autorenew:opts.autorenew===true,
    edo:opts.edo===true,
    status:opts.status||'draft',
    signatureType:opts.signatureType||'paper',
    spaceId:co&&co.spaceId||opts.spaceId||null
  });
}
function ensureTripContractFromTransportApp(order){
  if(!order||!order.id||!order.transportApp) return null;
  let trip=order.tripContractId?findContractById(order.tripContractId):findContractById(`ctr-mig-trip-${order.id}`);
  if(trip) return trip;
  migrateContractsRegistry();
  trip=order.tripContractId?findContractById(order.tripContractId):findContractById(`ctr-mig-trip-${order.id}`);
  if(trip) return trip;
  const app=order.transportApp;
  const carrierId=order.carrierCompanyId||app.carrierCompanyId||null;
  const spaceId=order.partnerSpaceId||order.spaceId||null;
  const ourCompanyId=resolveExecutorOurCompanyIdForOrder(order);
  const parent=findOrCreateMainCarrierContract(carrierId, ourCompanyId, spaceId);
  trip=upsertContract({
    id:`ctr-mig-trip-${order.id}`,
    contractNumber:parent?nextTripContractNumber(parent):nextMainContractNumber(),
    contractDate:(app.signedAt||new Date().toISOString()).slice(0,10),
    ourCompanyId:ourCompanyId,
    counterpartyId:carrierId||cpIdFromOrder(order),
    type:'carriage',
    subject:`Договор-заявка №${order.sequentialNumber||'—'}`,
    paymentTerms:{days:30, description:'По условиям основного договора'},
    status:'active',
    signedAt:app.signedAt||null,
    parentContractId:parent?parent.id:null,
    orderId:order.id,
    spaceId:spaceId,
    migratedFrom:'transportApp-live'
  });
  order.tripContractId=trip.id;
  if(parent) order.carrierContractId=parent.id;
  return trip;
}
function attachContractScanFile(contractId, dataUrl){
  const c=findContractById(contractId);
  if(!c) return null;
  const url=String(dataUrl||'').trim();
  if(!url) return null;
  if(url.length>900000){ alert('Файл слишком большой (до ~650 КБ)'); return null; }
  c.fileUrl=url;
  if(c.signatureType==='ukep') c.signatureType='both';
  else if(!c.edoId) c.signatureType='paper';
  c.updatedAt=new Date().toISOString();
  if(c.status==='draft'&&c.fileUrl) c.status='active';
  upsertContract(c);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('contract-scan');
  if(typeof persist==='function') persist();
  return c;
}
function signContractViaEdo(contractId){
  const c=findContractById(contractId);
  if(!c) return null;
  const op=state.settings&&state.settings.epdOperator;
  if(!op){
    alert('ЭДО не подключён (оператор в «Активность»). Загрузите скан договора.');
    return null;
  }
  c.edoId=`edo-${op}-${c.id.slice(0,8)}`;
  c.signatureType=c.fileUrl?'both':'ukep';
  c.signedAt=c.signedAt||new Date().toISOString();
  c.status='active';
  upsertContract(c);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('contract-edo');
  if(typeof persist==='function') persist();
  return c;
}
