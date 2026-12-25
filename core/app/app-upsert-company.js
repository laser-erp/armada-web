/* Общий код приложения (app.js): upsertCompany, syncCustomersFromCompanies, rememberCustomer … — перенесено из app.js без изменений, фаза 7.4. */
function upsertCompany(raw){
  const c=normalizeCompany(raw); if(!c) return null;
  const innKey=String(c.inn||'').replace(/\D/g,'');
  const rawSpaceId=(raw&&raw.spaceId)||c.spaceId||null;
  const i=(state.companies||[]).findIndex(x=>{
    if(c.id && x.id===c.id) return true;
    if(innKey && String(x.inn||'').replace(/\D/g,'')===innKey && companyMatchScope(rawSpaceId, x)) return true;
    return String(x.name).toLowerCase()===c.name.toLowerCase() && companyMatchScope(rawSpaceId, x);
  });
  if(i>=0){
    // merge addresses/contacts lightly
    const prev=state.companies[i];
    c.loadingAddresses=uniqAddrs([...(c.loadingAddresses||[]),...(prev.loadingAddresses||[])]);
    c.unloadingAddresses=uniqAddrs([...(c.unloadingAddresses||[]),...(prev.unloadingAddresses||[])]);
    if(!c.contacts.length && prev.contacts) c.contacts=prev.contacts;
    if(!c.phones.length && prev.phones) c.phones=prev.phones;
    if(!c.vehicles.length && prev.vehicles) c.vehicles=prev.vehicles;
    if(!c.drivers.length && prev.drivers) c.drivers=prev.drivers;
    const rolesExplicit=raw&&Array.isArray(raw.roles);
    if(!rolesExplicit){
      if(!c.roles.includes('customer') && companyHasRole(prev,'customer')) c.roles.push('customer');
      if(!c.roles.includes('carrier') && companyHasRole(prev,'carrier')) c.roles.push('carrier');
      if(!c.roles.includes('own') && companyHasRole(prev,'own')) c.roles.push('own');
    }
    c.id=prev.id;
    c.spaceId=c.spaceId||prev.spaceId||null;
    c.inn=c.inn||prev.inn||'';
    c.ogrn=c.ogrn||prev.ogrn||'';
    c.kpp=c.kpp||prev.kpp||'';
    c.address=c.address||prev.address||'';
    // реквизиты заказчика и журнал (Евгений 28.10) — сохранение логистом их не теряет
    ['director','phone','postalAddress','docEmail','requisitesChangedByCustomerAt','requisitesSeenAt'].forEach(k=>{ if(!(k in (raw||{})) && prev[k]) c[k]=prev[k]; });
    if(!('emailNotify' in (raw||{})) && prev.emailNotify) c.emailNotify=prev.emailNotify;
    if(!Array.isArray(raw&&raw.requisitesAudit) && Array.isArray(prev.requisitesAudit)) c.requisitesAudit=prev.requisitesAudit;
    const prevEmail=new Map((prev.contacts||[]).filter(x=>x&&x.id&&x.email).map(x=>[x.id,x.email]));
    (c.contacts||[]).forEach(ct=>{ if(ct&&!ct.email&&prevEmail.has(ct.id)) ct.email=prevEmail.get(ct.id); });
    if(!c.finance && prev.finance) c.finance=normalizeFinance(prev.finance);
    if(!c.bank && prev.bank) c.bank=normalizeCompanyBank(prev.bank);
    if(!('logistKind' in (raw||{})) && prev.logistKind) c.logistKind=prev.logistKind;
    if(!('clientPaymentForm' in (raw||{})) && prev.clientPaymentForm) c.clientPaymentForm=prev.clientPaymentForm;
    if(!('taxSystem' in (raw||{})) && prev.taxSystem) c.taxSystem=prev.taxSystem;
    if(!('taxRate' in (raw||{})) && prev.taxRate!=null) c.taxRate=prev.taxRate;
    if(!('portalEnabled' in raw)){
      c.portalEnabled=!!prev.portalEnabled;
      c.portalPhone=prev.portalPhone||'';
      c.portalPin=prev.portalPin||'';
    }
    if(!('contractSigned' in (raw||{})) && prev.contractSigned) c.contractSigned=!!prev.contractSigned;
    if(!('frameworkContract' in (raw||{})) && prev.frameworkContract) c.frameworkContract=prev.frameworkContract;
    state.companies[i]=c;
  } else {
    if(companyHasRole(c,'own') && !c.finance) c.finance=normalizeFinance(state.finance);
    state.companies.push(c);
  }
  state.companies.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  syncCustomersFromCompanies();
  return c;
}
function syncCustomersFromCompanies(){
  // legacy mirror for old UI bits
  state.customers=companiesByRole('customer').map(c=>({
    name:c.name,
    loadingAddresses:c.loadingAddresses||[],
    unloadingAddresses:c.unloadingAddresses||[]
  }));
}
function rememberCustomer(order){
  const name=String(order.customer||'').trim(); if(!name) return;
  const innKey=String(order.customerInn||'').replace(/\D/g,'');
  let c=innKey?findCompanyByInn(innKey):null;
  if(!c) c=findCompanyByName(name);
  if(!c){
    c=upsertCompany({name, inn:innKey, roles:['customer'], loadingAddresses:[], unloadingAddresses:[], contacts:[], phones:[]});
  } else if(!companyHasRole(c,'customer')){
    c.roles.push('customer'); upsertCompany(c);
  }
  if(innKey && !c.inn) c.inn=innKey;
  ensureRoutePoints(order);
  (order.routePoints||[]).forEach(p=>{
    const addr=String(p.address||'').trim(); if(!addr) return;
    if(p.kind==='unloading') c.unloadingAddresses.unshift(addr);
    else c.loadingAddresses.unshift(addr);
  });
  if(order.loadingAddress) c.loadingAddresses.unshift(order.loadingAddress);
  if(order.unloadingAddress) c.unloadingAddresses.unshift(order.unloadingAddress);
  c.loadingAddresses=uniqAddrs(c.loadingAddresses);
  c.unloadingAddresses=uniqAddrs(c.unloadingAddresses);
  // contact from order
  if(order.contactName || order.contactPhone){
    const cname=String(order.contactName||'Контакт').trim();
    let person=(c.contacts||[]).find(x=>x.name.toLowerCase()===cname.toLowerCase());
    if(!person){
      person={id:uuid(), name:cname, title:'', phones:[], isPrimary:!(c.contacts||[]).length};
      c.contacts.push(person);
    }
    if(order.contactPhone){
      const ph=formatPhone(order.contactPhone);
      if(ph && !(person.phones||[]).some(x=>formatPhone(x.number)===ph)) person.phones.push({id:uuid(), number:ph, label:''});
    }
    order.contactPersonId=person.id;
    order.customerId=c.id;
  }
  upsertCompany(c);
}

/** —— Админы: логины, журнал, онлайн (просмотр — только супер админ) —— */
function normalizeAdmin(a){
  if(!a||typeof a!=='object') return null;
  const name=String(a.name||'').trim(); if(!name) return null;
  const pin=String(a.pin||'').trim();
  const hasApiBase=typeof API_BASE==='string'&&!!API_BASE;
  // С armada-api PIN проверяется на сервере; в localStorage админы без pin (см. auth.js).
  if(!pin && !hasApiBase) return null;
  const srRaw=String(a.staffRole||'').trim().toLowerCase();
  const staffRole=(srRaw==='mechanic'||srRaw==='medical'||srRaw==='logist')?srRaw:null;
  const out={id:a.id||uuid(), name, isSuper:!!a.isSuper, spaceId:a.spaceId||null};
  if(staffRole) out.staffRole=staffRole;
  if(pin) out.pin=pin;
  if(a.mustChangePin) out.mustChangePin=true;
  const phone=typeof formatPhone==='function'?formatPhone(a.phone||''):String(a.phone||'').trim();
  if(phone) out.phone=phone;
  if(String(a.loginBy||'').trim().toLowerCase()==='phone') out.loginBy='phone';
  else if(a.loginBy==='inn') out.loginBy='inn';
  const stamp=adminDocImageOrNull(a.stampDataUrl);
  if(stamp) out.stampDataUrl=stamp;
  const signature=adminDocImageOrNull(a.signatureDataUrl);
  if(signature) out.signatureDataUrl=signature;
  if(a.skipDriverMirror) out.skipDriverMirror=true;
  if(staffRole==='mechanic'||staffRole==='medical'){
    out.role='dispatcher';
    out.skipDriverMirror=true;
    return out;
  }
  let role=String(a.role||'').trim().toLowerCase();
  if(role==='logist'||role==='логист') role='agent';
  if(role==='broker'||role==='staff') role='dispatcher';
  if(!role||role==='admin'||role==='super') role=a.isSuper?'dispatcher':'agent';
  if(role!=='dispatcher'&&role!=='agent'&&role!=='customer') role='agent';
  out.role=role;
  if(a.companyId) out.companyId=String(a.companyId).trim();
  if(role==='agent'){
    let mp=+a.markupPercent;
    if(Number.isNaN(mp)) mp=+(state.finance&&state.finance.markupPercent)||15;
    out.markupPercent=Math.min(80, Math.max(0, mp));
    const mt=String(a.markupType||'percent').trim().toLowerCase();
    out.markupType=mt==='fixed'?'fixed':mt==='by_type'?'by_type':'percent';
  }
  if(a.onboardingDone) out.onboardingDone=true;
  if(a.onboardingSkipped) out.onboardingSkipped=true;
  const obAt=String(a.onboardingDoneAt||'').trim();
  if(obAt) out.onboardingDoneAt=obAt;
  return out;
}
function currentAdminPricingRole(){
  const a=currentAdmin;
  const r=String(a&&a.role||'').trim().toLowerCase();
  if(r==='dispatcher'||r==='agent'||r==='customer') return r;
  return a&&a.isSuper?'dispatcher':'agent';
}
function adminMarkupForCurrent(){
  const a=currentAdmin||{};
  const fin=state.finance||{};
  const mt=String(a.markupType||'percent').trim().toLowerCase();
  const type=mt==='fixed'?'fixed':mt==='by_type'?'by_type':'percent';
  const val=+(a.markupPercent!=null?a.markupPercent:fin.markupPercent)||15;
  return {type, value:val};
}
function clientPriceFromCarrier(carrier, role, markup){
  const c=Math.round(+carrier||0);
  if(!(c>0)) return null;
  const r=role||currentAdminPricingRole();
  if(r==='dispatcher') return c;
  if(r==='customer') return c;
  const m=markup||adminMarkupForCurrent();
  if(m.type==='fixed') return Math.round(c+(+m.value||0));
  if(m.type==='by_type') return Math.round(c*(1+(+m.value||0)/100));
  return Math.round(c*(1+(+m.value||0)/100));
}
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
function driversOwnedByAdminId(adminId){
  if(!adminId) return [];
  return (state.drivers||[]).filter(d=>d.ownerAdminId===adminId);
}
function driverNamesOwnedByAdminId(adminId){
  return new Set(driversOwnedByAdminId(adminId).map(d=>(d.name||'').trim()).filter(Boolean));
}
