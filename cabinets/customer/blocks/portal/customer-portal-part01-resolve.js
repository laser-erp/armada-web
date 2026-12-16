/* АРМАДА customer-portal — подстановка esc, константы и состояние портала (custPortalTab, currentCustomer), определение компании и перевозчика, параметры ссылки. Фаза 7.4: деление customer-portal-part01.js, перенос без изменений. */
if(typeof globalThis.esc!=='function'){
  globalThis.esc=function esc(s){
    return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  };
}
/* CUSTOMER_SESSION_KEY — в store.js (до customer-session.js на /z). */
const CUST_URL_PREF_KEY='armada_cust_url_pref_v1';
const CUST_PORTAL_TAB_KEY='armada_cust_portal_tab_v1';
const CUST_PORTAL_TABS=['new','calendar','docs','orders','counterparties','profile'];
let custPortalTab='new';
let currentCustomer=null; // { companyId, name, phone, spaceId }

/** Карточка заказчика для портала: из state или из сессии (без падения на co.name). */
function resolveCustomerPortalCompany(){
  if(!currentCustomer) return null;
  const id=String(currentCustomer.companyId||'').trim();
  if(!id) return null;
  const fromState=typeof findCompanyById==='function'?findCompanyById(id):null;
  if(fromState) return fromState;
  if(typeof currentPortalCompany==='function'){
    const portal=currentPortalCompany();
    if(portal&&String(portal.id||'').trim()===id) return portal;
  }
  return {
    id,
    name:String(currentCustomer.name||'').trim()||'Заказчик',
    inn:String(currentCustomer.inn||'').trim(),
    portalPhone:currentCustomer.phone||'',
    spaceId:currentCustomer.spaceId||null,
  };
}

function safeCarrierOwnCompanyForSpace(spaceId){
  return typeof carrierOwnCompanyForSpace==='function'?carrierOwnCompanyForSpace(spaceId):null;
}
/** Перевозчик для заявки: own-компания space портала (даже если в state ещё нет тарифа/парка). */
function resolveCustomerPortalCarrier(){
  const fromForm=typeof customerCarrierForForm==='function'?customerCarrierForForm():null;
  if(fromForm) return fromForm;
  const co=typeof resolveCustomerPortalCompany==='function'?resolveCustomerPortalCompany():null;
  const sid=co?.spaceId||currentCustomer?.spaceId||null;
  if(!sid) return null;
  const hit=safeCarrierOwnCompanyForSpace(sid);
  if(hit) return hit;
  const sp=typeof findSpaceById==='function'?findSpaceById(sid):null;
  if(sp&&sp.ownCompanyId){
    const c=typeof findCompanyById==='function'?findCompanyById(sp.ownCompanyId):null;
    if(c) return c;
    return { id:sp.ownCompanyId, name:sp.name||'Перевозчик', spaceId:sid, roles:['own'] };
  }
  return { id:`space-own-${sid}`, name:(sp&&sp.name)||'Перевозчик', spaceId:sid, roles:['own'] };
}

function readCustomerPortalUrlParams(){
  try{
    const q=new URLSearchParams(location.search||'');
    return {
      vtype:String(q.get('vtype')||q.get('type')||'').trim().toLowerCase(),
      source:String(q.get('source')||'').trim()
    };
  }catch(_){ return {vtype:'', source:''}; }
}
function stashCustomerPortalUrlParams(){
  const p=readCustomerPortalUrlParams();
  if(!p.vtype&&!p.source) return;
  try{ sessionStorage.setItem(CUST_URL_PREF_KEY, JSON.stringify(p)); }catch(_){}
}
function loadCustomerPortalUrlParams(){
  const fromUrl=readCustomerPortalUrlParams();
  if(fromUrl.vtype||fromUrl.source) return fromUrl;
  try{
    const raw=JSON.parse(sessionStorage.getItem(CUST_URL_PREF_KEY)||'null');
    return raw&&typeof raw==='object'?raw:{vtype:'', source:''};
  }catch(_){ return {vtype:'', source:''}; }
}
function applyCustomerPortalUrlParams(){
  const prefs=loadCustomerPortalUrlParams();
  const vtype=typeof normalizeArmadaSxVtype==='function'?normalizeArmadaSxVtype(prefs.vtype):prefs.vtype;
  if(!vtype) return;
  if(!customerPortalFormIsEmpty()) return;
  let el=document.querySelector(`#cust-vehicle-types [data-vtype="${vtype}"]`);
  if(!el){
    if(typeof initCustomerVtypeExtraList==='function') initCustomerVtypeExtraList();
    el=document.querySelector(`#cust-vehicle-types [data-vtype="${vtype}"]`);
  }
  if(!el) return;
  document.querySelectorAll('#cust-vehicle-types [data-vtype]').forEach(box=>{ box.checked=false; });
  el.checked=true;
  wireCustomerVehicleTypeChange(el);
  const banner=$('cust-armada-source-banner');
  if(banner && prefs.source){
    const vLabel=typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(vtype):vtype;
    banner.textContent=`Заявка с ${prefs.source}: ${vLabel}. Заполните адрес и отправьте.`;
    banner.hidden=false;
  }
}

