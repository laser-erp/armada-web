/* Функции contracts-normalize-contract-payment-terms.js (сроки/истечение договоров) — перенесено без изменений (разделение >200 строк). */
function contractExpiryShort(c, now){
  const i=contractExpiryInfo(c, now);
  if(i.state==='none') return 'бессрочный';
  if(i.state==='expired') return `срок истёк ${contractDateRu(i.validUntil)}`;
  if(i.state==='expiring') return i.daysLeft===0?'истекает сегодня':`истекает через ${i.daysLeft} дн.`;
  return `действует до ${contractDateRu(i.validUntil)}`;
}
/** Статус для показа: действующий, но просроченный — «Истёк». */
function contractEffectiveLabel(c){
  if(!c) return '';
  if(c.status==='active'&&contractExpiryInfo(c).state==='expired') return 'Истёк';
  return contractStatusLabel(c.status);
}
/** 14.12 (Евгений): у заказчика одновременно — только ОДИН действующий договор перевозки.
 *  Новый действующий договор перевозки автоматически закрывает прежний («Расторгнут»). */
function enforceSingleActiveCarriageContract(c){
  if(!c||c.type!=='carriage'||c.status!=='active'||c.parentContractId||c.orderId||!c.counterpartyId) return;
  (state.contracts||[]).forEach(x=>{
    if(!x||x.id===c.id||x.counterpartyId!==c.counterpartyId) return;
    if(x.type!=='carriage'||x.status!=='active'||x.parentContractId||x.orderId) return;
    if(c.ourCompanyId&&x.ourCompanyId&&c.ourCompanyId!==x.ourCompanyId) return;
    x.status='terminated';
    x.updatedAt=new Date().toISOString();
  });
}
/** Договоры, требующие внимания (истекают ≤30 дн. или уже истекли) — для напоминаний логисту/руководителю. */
function contractsExpiringSoon(days, now){
  ensureContractsState();
  const lim=days==null?30:+days;
  return (state.contracts||[]).filter(c=>{
    if(!c||c.status!=='active'||c.orderId) return false;
    const i=contractExpiryInfo(c, now);
    return i.state==='expired'||(i.state==='expiring'&&i.daysLeft<=lim);
  }).sort((a,b)=>String(a.validUntil).localeCompare(String(b.validUntil)));
}
function resolveOurCompanyIdForSpace(spaceId){
  if(typeof ownCompanyForSpaceId==='function'&&spaceId){
    const co=ownCompanyForSpaceId(spaceId);
    if(co) return co.id;
  }
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  return my&&my.id||null;
}
function resolveExecutorOurCompanyIdForOrder(order){
  if(!order) return null;
  if(order.ownCompanyId) return order.ownCompanyId;
  const sid=order.partnerSpaceId||order.spaceId||null;
  return resolveOurCompanyIdForSpace(sid);
}
function mainCarrierContractsForOurCompany(carrierId, ourCompanyId){
  if(!carrierId) return [];
  return contractsForCounterparty(carrierId).filter(c=>!c.parentContractId&&(!ourCompanyId||c.ourCompanyId===ourCompanyId));
}
function findOrCreateMainCarrierContract(carrierId, ourCompanyId, spaceId){
  if(!carrierId||!ourCompanyId) return null;
  const list=mainCarrierContractsForOurCompany(carrierId, ourCompanyId);
  let parent=list.find(c=>c.status==='active')||list[0]||null;
  if(!parent) parent=createMainContractDraft({counterpartyId:carrierId, ourCompanyId, spaceId});
  return parent;
}
function frameworkStatusToContract(st){
  if(st==='signed') return 'active';
  if(st==='pending'||st==='pending_sign') return 'draft';
  return 'draft';
}
