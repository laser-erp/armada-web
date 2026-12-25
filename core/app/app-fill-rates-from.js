/* Общий код приложения (app.js): fillRatesFrom, customerCarrierBaseCash, customerCarrierPriceAmount … — перенесено из app.js без изменений, фаза 7.4. */
function fillRatesFrom(form, amount){
  let without;
  if(form==='withoutVat') without=amount;
  else if(form==='withVat') without=amount/(1+VAT_MARKUP);
  else without=amount/(1-CASH_DISCOUNT);
  return {
    withVat: round2(without*(1+VAT_MARKUP)),
    withoutVat: round2(without),
    cash: round2(without*(1-CASH_DISCOUNT))
  };
}
/** «4. Ставки и ЗП» от цены заказчику и формы: «наличные» не трогаем — оно справочное. */
function orderClientRatePair(price, form){
  const p=round2(+price||0);
  if(!(p>0)) return null;
  if(form==='cash') return fillRatesFrom('cash', p);
  if(form==='withoutVat') return {withoutVat:p, withVat:round2(p*(1+VAT_MARKUP))};
  if(form==='withVat') return {withVat:p, withoutVat:round2(p/(1+VAT_MARKUP))};
  return null;
}
/** База перевозчика без ставки логиста (из расчёта заказчика). */
function customerCarrierBaseCash(quote){
  if(!quote||!(quote.minimumCash>0)) return null;
  const feePct=+(quote.logistFeePercent||0);
  if(feePct>0) return round2(quote.minimumCash/(1+feePct/100));
  return quote.minimumCash;
}
/* customerOrderClientPriceAmount → cabinets/customer/blocks/portal/customer-portal-helpers.js (фаза 7.3) */
function customerCarrierPriceAmount(quote, carrier){
  const base=customerCarrierBaseCash(quote);
  if(base==null) return null;
  const form=customerCarrierPaymentForm(carrier);
  const t=fillRatesFrom('cash', base);
  if(form==='withVat') return t.withVat;
  if(form==='withoutVat') return t.withoutVat;
  return t.cash;
}
function customerCarrierPriceLabel(carrier){
  return companyVatPayer(carrier)==='vat'?'с НДС':'без НДС';
}
function customerCarrierPriceHint(carrier){
  return companyVatPayer(carrier)==='vat'
    ?'Перевозчик работает с НДС — сумма по счёту перевозчика с НДС.'
    :'Перевозчик работает без НДС — НДС перевозчику не передаётся.';
}
/** «Наша фирма» кабинета перевозчика для тарифа заказчика */
function companyLogistKind(co){
  if(!co) return 'broker';
  if(co.logistKind==='staff'||co.logistKind==='broker') return co.logistKind;
  const n=typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(co.id).length:0;
  return n>0?'staff':'broker';
}
/** Диспетчер = тот же логист; включает кнопку «Биржа» (тариф Бизнес). */
function isDispatcherCompany(co){ return companyLogistKind(co)==='broker'; }
function isStaffLogistCompany(co){ return !isDispatcherCompany(co); }
function isBrokerDispatcherCompany(co){ return isDispatcherCompany(co); }
function currentLogistKind(){ return companyLogistKind(typeof currentOwnCompany==='function'?currentOwnCompany():null); }
function companyHasOwnPark(co){
  const firm=co || (typeof currentOwnCompany==='function'?currentOwnCompany():null);
  if(!firm||!firm.id) return false;
  const n=typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(firm.id).length:((firm.vehicles||[]).length||0);
  return n>0;
}
function carrierOwnCompanyForSpace(spaceId){
  if(spaceId){
    const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
    if(sp&&sp.ownCompanyId){
      const canonical=findCompanyById(sp.ownCompanyId);
      if(canonical&&companyHasRole(canonical,'own')) return canonical;
    }
    const hit=(state.companies||[]).find(c=>c.spaceId===spaceId && companyHasRole(c,'own'));
    if(hit) return hit;
  }
  return ownCompaniesList()[0]||null;
}
/** Кабинет перевозчика для заявки с портала (не spaceId карточки заказчика). */
function carrierSpaceIdForPortalOrder(carrier, customerCo){
  if(carrier){
    const sp=spaceForCanonicalOwnCompany(carrier);
    if(sp&&sp.id) return sp.id;
    if(carrier.spaceId) return carrier.spaceId;
  }
  return null;
}
function ownerAdminForSpaceId(spaceId){
  if(!spaceId) return null;
  const sp=(state.spaces||[]).find(s=>s.id===spaceId);
  return (state.admins||[]).find(a=>a.spaceId===spaceId&&!a.isSuper)
    || (sp&&sp.adminId?(state.admins||[]).find(a=>a.id===sp.adminId):null)
    || null;
}
function isCanonicalOwnCompany(co){
  if(!co||!co.id) return false;
  return (state.spaces||[]).some(sp=>sp.ownCompanyId===co.id);
}
/** Дубликат space в companies[] (имя кабинета, не контрагент). */
function isSpaceShadowCompany(c){
  if(!c||!c.spaceId) return false;
  const sp=(state.spaces||[]).find(s=>s.id===c.spaceId);
  if(!sp) return false;
  if(sp.ownCompanyId===c.id) return false;
  const cn=String(c.name||'').trim().toLowerCase();
  const sn=String(sp.name||'').trim().toLowerCase();
  if(!cn||cn!==sn) return false;
  return companyHasRole(c,'own')&&!companyHasRole(c,'carrier')&&!companyHasRole(c,'customer');
}
function spaceForCanonicalOwnCompany(co){
  if(!co||!co.id) return null;
  return (state.spaces||[]).find(sp=>sp.ownCompanyId===co.id)||null;
}
/** Кабинет, чей справочник сейчас открыт (фильтр супер-админа или space текущего админа). */
function catalogViewSpaceId(){
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f&&f!=='all'&&f!=='_none') return f;
  }
  return typeof currentSpaceId==='function'?currentSpaceId():null;
}
/** Супер-админ смотрит справочник всех кабинетов сразу (не один кабинет). */
function catalogAllCabinetsOpen(){
  return typeof adminSuperUiActive==='function'&&adminSuperUiActive();
}
/** «Наши фирмы» в текущем фильтре справочника. */
function catalogOwnCompaniesInView(){
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  return (state.companies||[]).filter(c=>companyHasRole(c,'own')&&inSpace(c));
}
/** «Наша фирма» другого кабинета — не контрагент текущего пространства. */
function isForeignCanonicalOwnCompany(co){
  if(!isCanonicalOwnCompany(co)) return false;
  const sp=spaceForCanonicalOwnCompany(co);
  const view=catalogViewSpaceId();
  if(!sp||!view) return false;
  return sp.id!==view;
}
function companyMatchScope(rawSpaceId, existing){
  const sid=rawSpaceId||null;
  const xs=existing&&existing.spaceId||null;
  if(!sid||!xs) return true;
  return sid===xs;
}
function companySpaceLabel(co){
  if(!co||!co.spaceId||typeof findSpaceById!=='function') return '';
  const sp=findSpaceById(co.spaceId);
  return sp&&sp.name||'';
}
