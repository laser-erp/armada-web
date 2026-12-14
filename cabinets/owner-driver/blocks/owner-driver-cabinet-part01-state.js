/* АРМАДА owner-driver-cabinet — предпросмотр, состояние кабинета (let/const), уведомления справочника, флаги модулей, тариф, поддержка. Фаза 7.4: деление owner-driver-cabinet-part01.js, перенос без изменений. */
/* Кабинет собственника-водителя (/o/, JWT owner_driver). Preview-параметр — только для QA. */
const OWNER_DRIVER_PREVIEW_KEY='armada_owner_driver_preview_v1';
const OWNER_DRIVER_PREVIEW_PARAM='ownerDriverPreview';

function captureOwnerDriverPreviewFromUrl(){
  try{
    const q=new URLSearchParams(location.search||'');
    if(q.get(OWNER_DRIVER_PREVIEW_PARAM)==='1') sessionStorage.setItem(OWNER_DRIVER_PREVIEW_KEY,'1');
    if(q.get(OWNER_DRIVER_PREVIEW_PARAM)==='0') sessionStorage.removeItem(OWNER_DRIVER_PREVIEW_KEY);
  }catch(_){}
}

/** Устаревший флаг QA: не открывает чужой кабинет, только маркер для smoke/отладки. */
function isOwnerDriverPreviewEnabled(){
  try{ return sessionStorage.getItem(OWNER_DRIVER_PREVIEW_KEY)==='1'; }catch(_){ return false; }
}

function isOwnerDriverCabinetActive(){
  return typeof isOwnerDriverCabinetMode==='function'&&isOwnerDriverCabinetMode();
}

let ownerDriverHandoffToClassicUi=false;

const OWNER_DRIVER_DIR_LOCAL_MSG=
  'Сохранено только на этом устройстве. Контрагенты и тарифы из кабинета водителя на сервер не записываются — после обновления страницы подтянутся данные с сервера. Для постоянного сохранения используйте кабинет логиста (/a).';

function ownerDriverSpaceId(){
  if(typeof ownerDriverTrustedSpaceId==='function') return ownerDriverTrustedSpaceId();
  return null;
}

function ownerDriverSpaceForSession(){
  const sid=ownerDriverSpaceId();
  if(sid&&typeof findSpaceById==='function') return findSpaceById(sid);
  return null;
}

function ownerDriverMarkDirectoryLocalSave(){
  try{ sessionStorage.setItem('armada_od_dir_local_v1','1'); }catch(_){}
}

function ownerDriverConsumeDirectoryNotice(){
  try{
    if(sessionStorage.getItem('armada_od_dir_local_v1')==='1'){
      sessionStorage.removeItem('armada_od_dir_local_v1');
      return OWNER_DRIVER_DIR_LOCAL_MSG;
    }
  }catch(_){}
  return '';
}

function ownerDriverDirectoryNoticeHtml(){
  const msg=ownerDriverConsumeDirectoryNotice();
  if(!msg) return '';
  return `<p class="owner-driver-save-notice" role="status">${esc(msg)}</p>`;
}

function ownerDriverPersistDirectoryLocalOnly(){
  if(typeof persistLocalOnly==='function') persistLocalOnly();
  ownerDriverMarkDirectoryLocalSave();
}

let ownerDriverEditCounterpartyId=null;

function ownerDriverCounterpartyModuleEnabled(){
  const sp=ownerDriverSpaceForSession();
  return typeof spaceModuleEnabled==='function'?spaceModuleEnabled(sp,'counterparties'):true;
}

function ownerDriverDocsModuleEnabled(){
  const sp=ownerDriverSpaceForSession();
  return typeof spaceModuleEnabled==='function'?spaceModuleEnabled(sp,'docs'):true;
}

function ownerDriverMaintenanceModuleEnabled(){
  const sp=ownerDriverSpaceForSession();
  return typeof spaceModuleEnabled==='function'?spaceModuleEnabled(sp,'maintenance'):true;
}

function ownerDriverFuelModuleEnabled(){
  const sp=ownerDriverSpaceForSession();
  return typeof spaceModuleEnabled==='function'?spaceModuleEnabled(sp,'fuel'):true;
}

function ownerDriverExchangeModuleEnabled(){
  const sp=ownerDriverSpaceForSession();
  return sp&&typeof spaceModuleEnabled==='function'?spaceModuleEnabled(sp,'exchange'):false;
}

function ownerDriverExchangeLockMessage(){
  const lab=typeof lowestOwnerTariffLabelWithModule==='function'
    ?lowestOwnerTariffLabelWithModule('exchange')
    :'';
  const tier=lab||'Средний';
  return `Биржа доступна на тарифе «${tier}» и выше.`;
}

function ownerDriverWireExchangeLockedPanel(el){
  if(!el) return;
  el.innerHTML=`<h2 class="owner-driver-h2">Биржа</h2>
    <p class="owner-driver-save-notice" role="status">${esc(ownerDriverExchangeLockMessage())}</p>
    <p class="hint">На базовом тарифе биржа отключена — так задумано. Подключите модуль, сменив тариф.</p>
    <button type="button" class="primary" id="od-ex-change-tariff">Сменить тариф</button>`;
  const btn=$('od-ex-change-tariff');
  if(btn) btn.onclick=()=>ownerDriverShowView('tariff');
}

function ownerDriverEntitlementsForSession(){
  const sp=ownerDriverSpaceForSession();
  if(!sp||typeof resolveEntitlements!=='function') return {modules:{}, tariffId:null, maxVehicles:null};
  return resolveEntitlements(OWNER_DRIVER_ROLE, sp);
}

function ownerDriverIsMyFirmOrder(o){
  const co=ownerDriverOwnCompany();
  const sid=ownerDriverSpaceId();
  if(!o) return false;
  if(co&&o.ownCompanyId&&o.ownCompanyId===co.id) return true;
  return !!(sid&&o.spaceId===sid);
}

function ownerDriverLinkedAdmin(){
  const rec=typeof ownerDriverSessionRecord==='function'?ownerDriverSessionRecord():null;
  if(!rec||!rec.ownerAdminId) return null;
  return (state.admins||[]).find(a=>a&&a.id===rec.ownerAdminId)||null;
}

function ownerDriverSupportContactsHtml(){
  const plat=state.platform&&typeof state.platform==='object'?state.platform:{};
  const phone=String(plat.supportPhone||plat.operatorPhone||'').trim();
  const mail=String(plat.supportEmail||'').trim()||(typeof armadaMail==='function'?armadaMail('support'):'');
  const parts=[];
  if(phone) parts.push(`тел. <a href="tel:${esc(phone.replace(/\s/g,''))}">${esc(phone)}</a>`);
  if(mail) parts.push(`<a href="mailto:${esc(mail)}">${esc(mail)}</a>`);
  if(!parts.length) return '';
  return `<p class="hint">Поддержка: ${parts.join(' · ')}</p>`;
}

function ownerDriverVehicleNavEnabled(){
  return ownerDriverMaintenanceModuleEnabled()||ownerDriverFuelModuleEnabled();
}

let ownerDriverSelectedVehicleId=null;
let ownerDriverFuelPeriodFrom=null;
let ownerDriverFuelPeriodTo=null;

