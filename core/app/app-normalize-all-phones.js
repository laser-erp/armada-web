/* Общий код приложения (app.js): normalizeAllPhones, normalizeCompanyBank, normalizeCompany … — перенесено из app.js без изменений, фаза 7.4. */
function normalizeAllPhones(){
  let changed=false;
  const fix=v=>{
    const f=formatPhone(v);
    if(!v && !f) return v||'';
    if(f && f!==v){ changed=true; return f; }
    return v||'';
  };
  (state.drivers||[]).forEach(d=>{
    const next=fix(d.phone);
    if(next!==(d.phone||'')) d.phone=next;
  });
  (state.companies||[]).forEach(c=>{
    (c.phones||[]).forEach(p=>{ if(p && p.number!=null){ const n=fix(p.number); if(n!==p.number) p.number=n; } });
    (c.contacts||[]).forEach(ct=>{
      (ct.phones||[]).forEach(p=>{ if(p && p.number!=null){ const n=fix(p.number); if(n!==p.number) p.number=n; } });
      if(ct.phone){ const n=fix(ct.phone); if(n!==ct.phone){ ct.phone=n; changed=true; } }
    });
    (c.drivers||[]).forEach(d=>{
      const n=fix(d.phone); if(n!==(d.phone||'')) d.phone=n;
    });
  });
  (state.orders||[]).forEach(o=>{
  if(o.contactPhone!=null){ const n=fix(o.contactPhone); if(n!==o.contactPhone){ o.contactPhone=n; changed=true; } }
    if(o.loadingContactPhone!=null){ const n=fix(o.loadingContactPhone); if(n!==o.loadingContactPhone){ o.loadingContactPhone=n; changed=true; } }
    if(o.unloadingContactPhone!=null){ const n=fix(o.unloadingContactPhone); if(n!==o.unloadingContactPhone){ o.unloadingContactPhone=n; changed=true; } }
    if(o.driverPhone!=null){ const n=fix(o.driverPhone); if(n!==o.driverPhone){ o.driverPhone=n; changed=true; } }
    if(o.transportApp && o.transportApp.driverPhone!=null){
      const n=fix(o.transportApp.driverPhone);
      if(n!==o.transportApp.driverPhone){ o.transportApp.driverPhone=n; changed=true; }
    }
  });
  return changed;
}
function normalizeCompanyBank(b){
  const raw=b||{};
  return {
    bankName:String(raw.bankName||'').trim(),
    bankBik:String(raw.bankBik||'').replace(/\D/g,'').trim(),
    bankAccount:String(raw.bankAccount||'').replace(/\D/g,'').trim(),
    bankCorrAccount:String(raw.bankCorrAccount||'').replace(/\D/g,'').trim()
  };
}
/* 17.12: письма заказчику на e-mail — по каждому типу сообщения отдельно (галочки в карточке контрагента).
   emailNotify — {ask/notice/remind/arrive/fail/manual: false} только для выключенных; пусто/нет = всё включено. */
const EMAIL_NOTIFY_KEYS=['ask','notice','remind','arrive','fail','manual'];
const EMAIL_NOTIFY_LABELS={
  ask:'вопрос об оплате', notice:'срок оплаты', remind:'напоминания об оплате',
  arrive:'прибыло в отделение', fail:'не вручено', manual:'письма по кнопкам'
};
function normalizeEmailNotify(v){
  if(v===false){ const o={}; EMAIL_NOTIFY_KEYS.forEach(k=>{ o[k]=false; }); return o; }
  if(!v||typeof v!=='object') return {};
  const o={}; EMAIL_NOTIFY_KEYS.forEach(k=>{ if(v[k]===false) o[k]=false; }); return o;
}
function companyEmailNotifyEnabled(c,key){ return !(c&&c.emailNotify&&c.emailNotify[key]===false); }
function companyEmailNotifyDisabled(c){
  const en=(c&&c.emailNotify)||{};
  if(en===false) return EMAIL_NOTIFY_KEYS.slice();
  return EMAIL_NOTIFY_KEYS.filter(k=>en[k]===false);
}
function normalizeCompany(c){
  if(!c||typeof c!=='object') return null;
  const name=String(c.name||'').trim(); if(!name) return null;
  let roles=Array.isArray(c.roles)?c.roles.slice():[];
  if(!roles.length){
    if(c.role==='carrier') roles=['carrier'];
    else if(c.isCarrier) roles=['carrier'];
    else roles=['customer'];
  }
  roles=roles.filter(r=>r==='customer'||r==='carrier'||r==='own');
  if(!roles.length) roles=['customer'];
  const phones=(Array.isArray(c.phones)?c.phones:[]).map(normalizePhone).filter(Boolean);
  const contacts=(Array.isArray(c.contacts)?c.contacts:[]).map(normalizeContact).filter(Boolean);
  const vehicles=(Array.isArray(c.vehicles)?c.vehicles:[]).map(normalizeCarrierVehicle).filter(Boolean);
  const drivers=(Array.isArray(c.drivers)?c.drivers:[]).map(normalizeCarrierDriver).filter(Boolean);
  const out={
    id:c.id||uuid(), name, roles, note:String(c.note||'').trim(),
    phones, contacts,
    loadingAddresses:uniqAddrs(c.loadingAddresses||[]),
    unloadingAddresses:uniqAddrs(c.unloadingAddresses||[]),
    vehicles, drivers,
    spaceId:c.spaceId||null,
    inn:String(c.inn||'').trim(),
    ogrn:String(c.ogrn||'').trim(),
    kpp:String(c.kpp||'').trim(),
    address:String(c.address||'').trim()
  };
  if(c.finance) out.finance=normalizeFinance(c.finance);
  out.logistKind=(c.logistKind==='staff'||c.logistKind==='broker')?c.logistKind:null;
  out.portalEnabled=!!c.portalEnabled;
  out.portalPhone=formatPhone(String(c.portalPhone||'').trim());
  out.portalPin=String(c.portalPin||'').trim();
  // 16.12: справочник ГО/ГП заказчика (сохраняется /customer/counterparties на компании) — не терять при нормализации,
  // иначе в /z выпадающий список «Из сохранённых …» пустой (баг: normalizeCompany не переносил поле).
  out.portalLogin=String(c.portalLogin||'').trim();
  if(Array.isArray(c.counterparties)&&c.counterparties.length){
    out.counterparties=c.counterparties.filter(x=>x&&typeof x==='object').slice(-80);
  }
  out.contractSigned=!!c.contractSigned;
  if(c.frameworkContract && typeof normalizeFrameworkContract==='function'){
    out.frameworkContract=normalizeFrameworkContract(c.frameworkContract);
  } else if(out.contractSigned){
    out.frameworkContract={status:'signed', signedAt:null, signedBy:''};
  }
  out.vatPayer=(c.vatPayer==='vat')?'vat':'none';
  const cpf=String(c.clientPaymentForm||'').trim();
  out.clientPaymentForm=['cash','withoutVat','withVat'].includes(cpf)?cpf:'';
  const taxSystemRaw=String(c.taxSystem||'').trim();
  out.taxSystem=['osno','usn_income','usn_profit','ausn_income','ausn_profit','npd'].includes(taxSystemRaw)?taxSystemRaw:'';
  const taxRateNum=(c.taxRate===''||c.taxRate==null)?null:Number(String(c.taxRate).replace(',','.'));
  out.taxRate=(taxRateNum!=null&&Number.isFinite(taxRateNum)&&taxRateNum>=0)?Math.round(taxRateNum*100)/100:null;
  // №171: банк приходит с сервера уже вложенным (c.bank) — без плоских полей он терялся при каждой нормализации
  const flatBank=!!(c.bankName||c.bankBik||c.bankAccount||c.bankCorrAccount);
  const bank=normalizeCompanyBank(flatBank?c:(c.bank||{}));
  if(bank.bankName||bank.bankBik||bank.bankAccount||bank.bankCorrAccount) out.bank=bank;
  if(c.acceptanceRules&&typeof c.acceptanceRules==='object') out.acceptanceRules=c.acceptanceRules;
  if(c.cancellationPolicy&&typeof c.cancellationPolicy==='object') out.cancellationPolicy=c.cancellationPolicy;
  if(c.rating&&typeof c.rating==='object') out.rating=c.rating;
  if(typeof globalThis!=='undefined'&&globalThis.armadaFleetRates&&globalThis.armadaFleetRates.normalizeCompanyPolicies){
    globalThis.armadaFleetRates.normalizeCompanyPolicies(out);
  }
  if(Array.isArray(c.ratesByType)&&c.ratesByType.length){
    const FR=globalThis.armadaFleetRates;
    out.ratesByType=c.ratesByType.map(x=>FR&&FR.normalizeRatesByTypeEntry?FR.normalizeRatesByTypeEntry(x):x).filter(Boolean);
  }
  if(typeof globalThis!=='undefined'&&globalThis.armadaFleetRates&&globalThis.armadaFleetRates.normalizeCompanyRatesByType){
    globalThis.armadaFleetRates.normalizeCompanyRatesByType(out);
  }
  if(c.portalOnboardingDone) out.portalOnboardingDone=true;
  // реквизиты, которые правит заказчик сам, и журнал изменений (Евгений 28.10) — не терять при сохранении логистом
  if(c.director) out.director=String(c.director).trim();
  if(c.phone) out.phone=String(c.phone).trim();
  if(c.postalAddress) out.postalAddress=String(c.postalAddress).trim();
  if(c.docEmail) out.docEmail=String(c.docEmail).trim();
  // 17.12: письма заказчику на e-mail — по типам (галочки в карточке контрагента; бот читает по API)
  const emailNotify=normalizeEmailNotify(c.emailNotify);
  if(Object.keys(emailNotify).length) out.emailNotify=emailNotify;
  if(c.requisitesChangedByCustomerAt) out.requisitesChangedByCustomerAt=c.requisitesChangedByCustomerAt;
  if(c.requisitesSeenAt) out.requisitesSeenAt=c.requisitesSeenAt;
  if(Array.isArray(c.requisitesAudit)) out.requisitesAudit=c.requisitesAudit.slice(-30);
  return out;
}
/** Перевозчик на ОСН с НДС или без (УСН и т.п.) */
function companyVatPayer(co){
  return co&&co.vatPayer==='vat'?'vat':'none';
}
function companyVatPayerLabel(co){
  return companyVatPayer(co)==='vat'?'с НДС':'без НДС';
}
/** Форма оплаты перевозчику для заявки заказчика */
function customerCarrierPaymentForm(carrier){
  return companyVatPayer(carrier)==='vat'?'withVat':'withoutVat';
}
/** Форма оплаты по умолчанию у заказчика (для новых заказов); пусто — как раньше, по фирме. */
function customerDefaultPaymentForm(name, inn){
  const co=(typeof findCompanyByName==='function'&&name&&findCompanyByName(name))||
    (typeof findCompanyByInn==='function'&&inn&&findCompanyByInn(inn))||null;
  const v=co&&co.clientPaymentForm;
  return (v==='cash'||v==='withoutVat'||v==='withVat')?v:'';
}
/** Форма оплаты нового заказа: приоритет — «по умолчанию» у заказчика, потом по перевозчику. */
function orderDefaultPaymentForm(customerCo, carrier){
  const v=customerCo&&customerCo.clientPaymentForm;
  if(v==='cash'||v==='withoutVat'||v==='withVat') return v;
  return typeof customerCarrierPaymentForm==='function'?customerCarrierPaymentForm(carrier):'withoutVat';
}

/** Форма оплаты заказчика для существующего заказа: по customerId, затем имя/ИНН. */
function orderCustomerPaymentForm(o){
  const co=(o&&o.customerId&&typeof findCompanyById==='function')?findCompanyById(o.customerId):null;
  const v=co&&co.clientPaymentForm;
  if(v==='cash'||v==='withoutVat'||v==='withVat') return v;
  return (o&&typeof customerDefaultPaymentForm==='function')?customerDefaultPaymentForm(o.customer,o.customerInn):'';
}
/** Значение селекта формы заказа: существующее не меняем; пусто — форма заказчика; иначе как было cash. */
function orderPaymentFormSelected(o){
  const existing=String((o&&o.paymentForm)||'');
  if(existing) return existing;
  return orderCustomerPaymentForm(o)||'cash';
}
/** Форма оплаты при сохранении: если селект не трогали — существующее не меняем; пусто — clientPaymentForm; иначе cash. */
function orderPaymentFormForSave(o,select){
  const el=select&&typeof select==='object'?select:null;
  const selected=el?String(el.value||''):String(select||'');
  const touched=!!(el&&el.dataset&&el.dataset.touched==='1');
  const valid=v=>v==='cash'||v==='withoutVat'||v==='withVat';
  const existing=String((o&&o.paymentForm)||'');
  if(touched&&valid(selected)) return selected;
  if(existing) return existing;
  if(!touched){
    const def=orderCustomerPaymentForm(o);
    if(def) return def;
  }
  if(valid(selected)) return selected;
  return orderCustomerPaymentForm(o)||'cash';
}
