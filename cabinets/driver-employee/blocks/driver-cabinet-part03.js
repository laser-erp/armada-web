/* АРМАДА driver-cabinet — блок 03 */
function showDriverPinStep(){
  driverLoginStep='pin';
  const pinWrap=driverLoginPinWrap();
  const pick=driverLoginPickPanel();
  const phoneOk=$('drv-login-phone-ok');
  const loginOk=$('drv-login-ok');
  if(pick) pick.style.display='none';
  if(pinWrap) pinWrap.style.display='';
  if(phoneOk) phoneOk.style.display='none';
  if(loginOk) loginOk.style.display='';
  const pinEl=$('drv-login-pin');
  if(pinEl){ pinEl.value=''; setTimeout(()=>pinEl.focus(), 40); }
}
function showDriverPickStep(list){
  driverLoginStep='pick';
  driverLoginCandidates=list||[];
  const pick=driverLoginPickPanel();
  const listEl=$('driver-pick-list');
  const pinWrap=driverLoginPinWrap();
  const phoneOk=$('drv-login-phone-ok');
  const loginOk=$('drv-login-ok');
  if(pinWrap) pinWrap.style.display='none';
  if(phoneOk) phoneOk.style.display='none';
  if(loginOk) loginOk.style.display='none';
  if(!pick||!listEl) return;
  pick.style.display='block';
  listEl.innerHTML=driverLoginCandidates.map((d,i)=>{
    const firm=typeof driverCompanyLabel==='function'?driverCompanyLabel(d):(d.companyName||(d.companyId&&(findCompanyById(d.companyId)||{}).name)||'');
    return `<button type="button" class="secondary role-btn" data-drv-pick="${i}" style="margin-bottom:8px">
      <span class="role-btn-title">${esc(d.name||'—')}</span>
      <span class="role-btn-desc">${esc(firm||'фирма')}</span>
    </button>`;
  }).join('');
  listEl.querySelectorAll('[data-drv-pick]').forEach(btn=>{
    btn.onclick=()=>{
      const idx=+btn.dataset.drvPick;
      driverLoginSelected=driverLoginCandidates[idx];
      if(!driverLoginSelected) return;
      showDriverPinStep();
    };
  });
}
function continueDriverPhone(){
  migrateDriverPins();
  const err=$('drv-login-error');
  const showErr=msg=>{ if(err) err.textContent=msg; };
  showErr('');
  const phone=formatPhone((driverLoginPhoneEl()&&driverLoginPhoneEl().value||'').trim());
  if(!phone){ showErr('Введите телефон'); return; }
  tryDriverPhoneLogin(phone, showErr);
}
async function tryDriverPhoneLogin(phone, showErr){
  let byPhone=findDriversByPhone(phone);
  const apiLoginPath=!!API_BASE;
  if(!byPhone.length && !apiLoginPath && typeof syncDriversCatalogForLogin==='function'){
    await syncDriversCatalogForLogin(showErr);
    byPhone=findDriversByPhone(phone);
  }
  if(typeof showErr==='function' && apiLoginPath && !byPhone.length){
    showErr('');
  }
  if(typeof shouldRedirectOwnerFromDriverEntry==='function'){
    byPhone=byPhone.filter(d=>!shouldRedirectOwnerFromDriverEntry(d));
  }
  if(!byPhone.length){
    if(typeof findDriversByPhone==='function'){
      const anyOwner=findDriversByPhone(phone).some(
        d=>typeof shouldRedirectOwnerFromDriverEntry==='function'&&shouldRedirectOwnerFromDriverEntry(d)
      );
      if(anyOwner){ redirectOwnerToOEntry(showErr); return; }
    }
    if(apiLoginPath){
      driverLoginSelected=null;
      showDriverPinStep();
      return;
    }
    showErr('Телефон не найден. Админ должен указать его в «Настройки кабинета → Сотрудники».');
    return;
  }
  const uniqNames=new Set(byPhone.map(d=>String(d.name||'').trim().toLowerCase()).filter(Boolean));
  if(byPhone.length===1 || uniqNames.size===1){
    driverLoginSelected=byPhone[0];
    showDriverPinStep();
    return;
  }
  const sorted=byPhone.slice().sort((a,b)=>{
    const fa=a.companyName||'', fb=b.companyName||'';
    const c=fa.localeCompare(fb,'ru');
    if(c) return c;
    return String(a.name).localeCompare(String(b.name),'ru');
  });
  showDriverPickStep(sorted);
}
function openDriverLogin(fromAdmin){
  if(!fromAdmin && typeof restoreDriverSession==='function' && restoreDriverSession()){
    const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID)||findDriverRecord(DRIVER, null);
    if(rec){
      if(typeof shouldRedirectOwnerFromDriverEntry==='function'&&shouldRedirectOwnerFromDriverEntry(rec)){
        clearDriverSession();
        redirectOwnerToOEntry();
        return;
      }
      enterAsDriver(rec);
      return;
    }
  }
  setDriverFromAdmin(!!fromAdmin);
  const guestDedicatedNoSession=
    !fromAdmin
    && typeof armadaDedicatedGuestNoSession==='function'
    && armadaDedicatedGuestNoSession();
  if(!guestDedicatedNoSession){
    const sigBefore=typeof armadaStateComparableSig==='function'?armadaStateComparableSig():'';
    migrateSpaces();
    let dirty=ensureFleetPerSpaces();
    if(migrateDriverPins()) dirty=true;
    const sigAfter=typeof armadaStateComparableSig==='function'?armadaStateComparableSig():'';
    if(dirty && sigBefore!==sigAfter){
      if(typeof bumpDataEpochAuto==='function') bumpDataEpochAuto('driver-login-prep');
      else bumpDataEpoch('driver-login-prep');
      persist();
    }
  }
  DRIVER='';
  DRIVER_COMPANY_ID=null;
  resetDriverLoginUi();
  const err=$('drv-login-error'); if(err) err.textContent='';
  const phoneEl=driverLoginPhoneEl();
  const pinEl=$('drv-login-pin');
  if(pinEl) pinEl.value='';
  // Если зашли из админки — подставить телефон своего водительского профиля
  if(phoneEl){
    let prefill='';
    const you=peekAdminSessionName();
    if(you){
      const myCo=currentOwnCompany();
      const rec=(myCo&&findDriverRecord(you, myCo.id))||findDriverRecord(you, null)
        || (state.drivers||[]).find(d=>samePersonName(d.name, you) && formatPhone(d.phone||''));
      if(rec) prefill=formatPhone(rec.phone||'');
    }
    phoneEl.value=prefill;
  }
  const back=$('driver-login-back');
  if(back){
    back.onclick=()=>{
      if(fromAdmin && (currentAdmin || restoreAdminSession())){
        show('admin');
        if(typeof renderAdmin==='function') renderAdmin();
        return;
      }
      backFromEntryLogin({fromAdmin:false});
    };
  }
  show('driver-login');
  applyEntrySkin('driver-login');
  if(typeof wireDriverLoginHandlers==='function') wireDriverLoginHandlers();
  const drvOkBtn=$('drv-login-ok');
  if(drvOkBtn) drvOkBtn.disabled=false;
  setTimeout(()=>{
    const focusEl=(phoneEl && phoneEl.value)?($('drv-login-pin')||phoneEl):($('drv-login-phone')||phoneEl);
    if(focusEl && focusEl.focus) focusEl.focus();
  }, 50);
}
/** Обратная совместимость со старыми вызовами. */
function openDriverPick(fromAdmin){ openDriverLogin(fromAdmin); }
function loginDriver(){
  const err=$('drv-login-error');
  const showErr=msg=>{ if(err) err.textContent=msg; };
  if(typeof armadaDeferUntilBoot==='function'&&armadaDeferUntilBoot('driver',loginDriver,showErr)) return;
  migrateDriverPins();
  if(driverLoginStep==='phone'){ continueDriverPhone(); return; }
  doLoginDriverPin(showErr);
}
function resolveDriverLoginVerifyError(hiredFail, ownerFail){
  const hiredErr=hiredFail&&hiredFail.error?String(hiredFail.error).trim():'';
  const ownerErr=ownerFail&&ownerFail.error?String(ownerFail.error).trim():'';
  // Наёмный путь: phone_not_found с verify-driver не подменяем wrong_pin от verify-owner-driver.
  if(hiredErr==='phone_not_found') return 'phone_not_found';
  if(ownerErr==='phone_not_found') return 'phone_not_found';
  if(hiredErr==='ambiguous'||ownerErr==='ambiguous') return 'ambiguous';
  if(hiredErr==='wrong_pin'||ownerErr==='wrong_pin') return 'wrong_pin';
  return hiredErr||ownerErr||'';
}
/** Имя для сессии: ФИО с сервера или телефон, пока каталог не подтянулся. */
function driverLoginDisplayName(rec, phone){
  const named=String(rec&&rec.name||'').trim();
  if(named) return named;
  const ph=formatPhone(phone||(rec&&rec.phone)||'');
  if(ph) return ph;
  const id=String(rec&&rec.id||'').trim();
  return id||'Водитель';
}
/** Профиль водителя после verify-driver 200 — без локального каталога. */
