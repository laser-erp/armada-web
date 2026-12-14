/* Вторая половина core/app/app-create-order-cost-preview.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-create-order-cost-preview.js. */
function updateCreatePricePreview(){
  const box=$('create-price-preview');
  if(!box) return;
  const draft=buildCreateDraftFromForm();
  if(!draft.ownCompanyId){
    box.innerHTML='<div class="hint">Выберите нашу фирму — тариф возьмём из справочника.</div>';
    return;
  }
  const fin=financeForCompanyId(draft.ownCompanyId);
  const bits=[];
  if(draft.tripMode) bits.push(tripModeLabel(draft.tripMode));
  if(draft.routeKm) bits.push(`≈ ${draft.routeKm} км`);
  if(draft.reqPayloadTons) bits.push(formatCargoWeightTonsRu(draft.reqPayloadTons));
  const s=suggestDispatcherOrderPrice(draft);
  if(!s){
    box.innerHTML=`
      <div class="hint">${esc(bits.join(' · ')||'Заполните маршрут')}</div>
      <div class="hint">Ориентир цены появится после расчёта км по адресам или если в тарифе заданы ₽/час.</div>`;
    return;
  }
  const clientAmount=Math.round(s.minimumCash);
  const carrier=createCarrierForPrice(draft);
  let carrierAmount=null;
  if(draft.execMode==='exchange'){
    carrierAmount=typeof customerCarrierPriceAmount==='function'
      ?Math.round(customerCarrierPriceAmount(s, carrier))
      :Math.round(s.minimumCash/(s.logistFeePercent>0?1+s.logistFeePercent/100:1));
  }else if(draft.execMode==='carrier'){
    const base=Math.max(+(s.tariffMin||0), +(s.costs&&s.costs.breakEven||0));
    if(base>0){
      const form=typeof customerCarrierPaymentForm==='function'?customerCarrierPaymentForm(carrier):'withoutVat';
      const t=fillRatesFrom('cash', base);
      carrierAmount=Math.round(form==='withVat'?t.withVat:(form==='withoutVat'?t.withoutVat:t.cash));
    }
  }
  const payLabel=typeof customerCarrierPriceLabel==='function'&&carrier?customerCarrierPriceLabel(carrier):'';
  const feeNote=draft.fulfillment!=='direct'&&s.logistFeePercent>0?` (ставка логиста ${s.logistFeePercent}%)`:'';
  const costRows=s.costs?`
    <div class="hint" style="margin-top:6px">Себестоимость</div>
    <div class="calc-row"><span>ГСМ</span><span>${fmt(s.costs.fuelLiters)} л × ${fmt(s.costs.fuelPrice)} ₽ = ${fmt(s.costs.fuelCost)} ₽</span></div>
    <div class="calc-row"><span>Безубыток</span><span>${fmt(s.costs.breakEven)} ₽</span></div>
    <div class="calc-row"><span>Рекомендация +${Math.round(s.costs.markupPercent)}%</span><span>${fmt(s.costs.recommended)} ₽</span></div>`:'';
  box.innerHTML=`
    <div class="calc-row"><span>Цена заказчику (нал)</span><span><b>${fmt(clientAmount)} ₽</b>${feeNote}</span></div>
    <div class="calc-row"><span>Без НДС</span><span>${fmt(s.withoutVat)} ₽</span></div>
    <div class="calc-row"><span>С НДС (22%)</span><span>${fmt(s.withVat)} ₽</span></div>
    ${carrierAmount!=null?`<div class="calc-row"><span>К оплате перевозчику</span><span><b>${fmt(carrierAmount)} ₽</b>${payLabel?` (${payLabel})`:''}</span></div>`:''}
    ${costRows}
    <div class="hint">${esc(bits.concat([s.summary||'']).filter(Boolean).join(' · '))}</div>`;
  const clientEl=$('create-price-client');
  const carrierEl=$('create-price-carrier');
  if(clientEl&&clientEl.dataset.auto!=='0'){
    clientEl.value=String(clientAmount);
    clientEl.dataset.auto='1';
  }
  if(carrierEl&&carrierEl.dataset.auto!=='0'&&carrierAmount!=null){
    carrierEl.value=String(carrierAmount);
    carrierEl.dataset.auto='1';
  }
}
/* wireCreatePricePreview → cabinets/tk/roles/logist/blocks/order-create/logist-create-price-preview.js (фаза 7.3) */
function companyHasRole(c, role){ return !!(c&&Array.isArray(c.roles)&&c.roles.includes(role)); }
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
function inferCustomerCompanySpaceId(co){
  if(!co) return null;
  if(co.spaceId) return co.spaceId;
  const id=String(co.id||'').trim();
  if(id.startsWith('staging-customer-')) return 'staging-space';
  const cid=co.id;
  const name=String(co.name||'').trim().toLowerCase();
  if(!name&&!cid) return null;
  const counts=new Map();
  (state.orders||[]).forEach(o=>{
    if(!o||!o.spaceId) return;
    const on=String(o.customer||'').trim().toLowerCase();
    const match=(cid&&o.customerId===cid)||(name&&on===name);
    if(match) counts.set(o.spaceId,(counts.get(o.spaceId)||0)+1);
  });
  let best=null;
  let bestN=0;
  counts.forEach((n,sid)=>{ if(n>bestN){ bestN=n; best=sid; } });
  return best;
}
function migrateCustomerPartnerSpaceIds(){
  let changed=false;
  const scopeSid=typeof currentSpaceId==='function'?currentSpaceId():'';
  (state.companies||[]).forEach(c=>{
    if(!companyHasRole(c,'customer')||companyHasRole(c,'own')) return;
    if(scopeSid&&c.spaceId&&c.spaceId!==scopeSid) return;
    const sid=inferCustomerCompanySpaceId(c);
    if(sid&&scopeSid&&sid!==scopeSid) return;
    if(sid&&c.spaceId!==sid){
      c.spaceId=sid;
      changed=true;
    }
  });
  if(changed&&typeof syncCustomersFromCompanies==='function') syncCustomersFromCompanies();
  return changed;
}
function companiesByRole(role){ return (state.companies||[]).filter(c=>companyHasRole(c, role) && companyInMySpace(c)); }
/** Space для формы заявки: заказ → фильтр супер-админа → текущий кабинет. */
function orderFormSpaceId(o){
  if(o && typeof orderSpaceId==='function'){
    const sid=orderSpaceId(o);
    if(sid) return sid;
  }
  if(typeof isSuperAdmin==='function' && isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f && f!=='all' && f!=='_none') return f;
  }
  return typeof currentSpaceId==='function'?currentSpaceId():null;
}
/** «Наши фирмы» только кабинета spaceId (без чужих при фильтре «все кабинеты»). */
function ownCompaniesInSpace(spaceId){
  const sid=spaceId!=null?spaceId:orderFormSpaceId(null);
  return (state.companies||[]).filter(c=>{
    if(!companyHasRole(c,'own')) return false;
    if(!sid) return companyInMySpace(c);
    return c.spaceId===sid;
  }).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ru'));
}
function findCompanyById(id){ return (state.companies||[]).find(c=>c.id===id)||null; }
function findCompanyByName(name){
  const key=String(name||'').trim().toLowerCase(); if(!key) return null;
  return (state.companies||[]).find(c=>String(c.name||'').trim().toLowerCase()===key)||null;
}
function findCompanyByInn(inn){
  const key=String(inn||'').replace(/\D/g,'');
  if(!key) return null;
  return (state.companies||[]).find(c=>String(c.inn||'').replace(/\D/g,'')===key)||null;
}
