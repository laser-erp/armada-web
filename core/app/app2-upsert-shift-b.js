/* Вторая половина core/app/app2-upsert-shift.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app2-upsert-shift.js. */
function formatPassportIssuedText(src){
  if(!src) return '';
  const by=String(src.passportIssuedBy||src.driverPassportIssuedBy||'').trim();
  const at=String(src.passportIssuedAt||src.driverPassportIssuedAt||'').trim();
  return [by, at?('выдан '+at):''].filter(Boolean).join(', ');
}
function fleetVehicleForOrder(o){
  if(!o) return null;
  const plate=String(o.vehiclePlate||'').trim();
  if(!plate||plate==='—') return null;
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  return (state.vehicles||[]).find(v=>v.plate===plate && (!firmId||v.companyId===firmId))
    ||(state.vehicles||[]).find(v=>v.plate===plate)||null;
}
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* createOrderCostPreview, suggestDispatcherOrderPrice, createCarrierForPrice … → core/app/app-create-order-cost-preview.js (фаза 7.4) */
/* findCustomer → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
/* upsertCompany, syncCustomersFromCompanies, rememberCustomer … → core/app/app-upsert-company.js (фаза 7.4) */
/** Заказ в зоне админа: владелец / фирма / пространство. Имя водителя — только для старых заявок без штампа. */
/* orderBelongsToAdmin, isMyFirmOrder, adminFleetCompanyId … → core/app/app-order-belongs-to-admin.js (фаза 7.4) */
/* adminLogistExchangeBrowseEnabled, adminDocsEtrnUiEnabled, adminDocsTnPrintUiEnabled … → core/app/app-admin-logist-exchange-browse-enabled.js (фаза 7.4) */
/** Фильтр супер-админа по пространству фирмы. */
function matchesOwnerFilter(o){
  if(!isSuperAdmin()) return true;
  const f=state.adminOwnerFilter||'all';
  if(f==='all') return true;
  const sid=orderSpaceId(o);
  if(f==='_none') return !sid;
  return sid===f;
}
function armadaChatCodeLabel(code){
  const raw=String(code??'').trim();
  if(!raw) return '';
  if(/[а-яё]/i.test(raw)) return raw;
  const key=raw.toLowerCase().replace(/[\s-]+/g,'_');
  if(ARMADA_CHAT_CODE_RU[key]) return ARMADA_CHAT_CODE_RU[key];
  if(ARMADA_CHAT_CODE_RU[raw.toLowerCase()]) return ARMADA_CHAT_CODE_RU[raw.toLowerCase()];
  if(/^[a-z][a-z0-9_.-]{0,48}$/i.test(raw)) return 'Служебное сообщение';
  return raw;
}
function armadaLocalizeIsoDatesInText(s){
  return String(s).replace(/\b(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\b/g,(iso)=>{
    const d=new Date(iso.replace(' ','T'));
    if(Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  });
}
function armadaLocalizeEnAmPmDatesInText(s){
  return String(s).replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})\s*(AM|PM)\b/gi,(full,mo,da,y,rh,rm,ap)=>{
    let y4=+y; if(y4<100) y4+=2000;
    let h=+rh%12; if(/^p/i.test(ap)) h+=12;
    const d=new Date(y4,+mo-1,+da,h,+rm,0);
    if(Number.isNaN(d.getTime())) return full;
    return d.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  });
}
function armadaLocalizeChatUiWords(s){
  return String(s).replace(ARMADA_CHAT_UI_WORD_RX,(m)=>armadaChatCodeLabel(m));
}
function armadaReplaceChatCodesInText(s){
  let out=String(s);
  out=out.replace(/(?:status|статус|state|состояние|step|шаг)\s*[:=]\s*([a-z][a-z0-9_.-]*)/gi,(_,c)=>`Статус: ${armadaChatCodeLabel(c)}`);
  out=out.replace(/(?:kind|type|тип|вид|role|роль|author|автор)\s*[:=]\s*([a-z][a-z0-9_.-]*)/gi,(_,c)=>armadaChatCodeLabel(c));
  out=out.replace(/(?:fulfillment|executor(?:Type)?|исполнение)\s*[:=]\s*([a-z][a-z0-9_.-]*)/gi,(_,c)=>armadaChatCodeLabel(c));
  out=out.replace(/(?:event|событие|message|сообщение)\s*[:=]\s*([a-z][a-z0-9_.-]*)/gi,(_,c)=>armadaChatCodeLabel(c));
  out=out.replace(ARMADA_CHAT_CODE_TOKEN_RX,(m)=>armadaChatCodeLabel(m));
  return out;
}
/** Русские подсказки вместо системных сообщений HTML5 (required/pattern). */
function armadaRuFieldValidity(el, msg){
  if(!el||el.dataset.ruValidityWired) return;
  el.dataset.ruValidityWired='1';
  const m=msg||'Заполните поле';
  el.addEventListener('invalid',()=>{ el.setCustomValidity(m); });
  el.addEventListener('input',()=>{ el.setCustomValidity(''); });
}
function notifyRoleWanted(role){
  if(role==='customer'){
    try{ return localStorage.getItem(CUSTOMER_NOTIFY_KEY_SHARED)==='1'; }catch(_){ return false; }
  }
  if(role==='admin'){
    return typeof adminNotifyWanted==='function'?adminNotifyWanted():false;
  }
  return driverNotifyWanted();
}
function setNotifyRoleWanted(role, on){
  if(role==='customer') setCustomerNotifyWanted(on);
  else if(role==='admin'){
    if(typeof setAdminNotifyWanted==='function') setAdminNotifyWanted(on);
  }
  else setDriverNotifyWanted(on);
}
function armadaNotifySupported(){
  return typeof Notification!=='undefined' && !!window.isSecureContext;
}
