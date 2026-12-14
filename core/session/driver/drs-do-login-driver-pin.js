/* Функции из core/session/driver-session.js (doLoginDriverPin) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/driver-session.js. */

async function doLoginDriverPin(showErr){
  const phone=formatPhone((driverLoginPhoneEl()&&driverLoginPhoneEl().value||'').trim());
  const pin=(($('drv-login-pin')||{}).value||'').trim();
  if(!phone){ showErr('Введите телефон'); return; }
  if(!pin||pin.length<4){ showErr('Введите PIN (от 4 цифр)'); return; }
  let rec=driverLoginSelected;
  const driverId=rec&&rec.id?rec.id:null;
  if(navigator.onLine!==false && typeof armadaApiVerifyDriver==='function' && API_BASE){
    const verified=await armadaApiVerifyDriver(phone, pin, driverId);
    if(verified&&verified.token){
      const sessionRec=buildDriverRecFromVerify(verified, phone, driverId);
      if(sessionRec){
        enterAsDriver(sessionRec);
        return;
      }
    }
    if(verified&&verified.__verifyFail&&verified.error==='ambiguous'&&Array.isArray(verified.drivers)){
      const stubs=verified.drivers.map(d=>({ id:d.id, name:d.name, phone }));
      showDriverPickStep(stubs);
      showErr('Выберите профиль и введите PIN снова');
      return;
    }
    if(typeof armadaApiVerifyOwnerDriver==='function'){
      const ownerVerified=await armadaApiVerifyOwnerDriver(phone, pin);
      if(ownerVerified&&ownerVerified.token&&ownerVerified.driver){
        redirectOwnerToOEntry(showErr);
        return;
      }
      const hiredFail=verified&&verified.__verifyFail?verified:null;
      const ownerFail=ownerVerified&&ownerVerified.__verifyFail?ownerVerified:null;
      if(hiredFail||ownerFail){
        let errCode=resolveDriverLoginVerifyError(hiredFail, ownerFail);
        if(errCode==='phone_not_found' && API_BASE && (!hiredFail||!hiredFail.error)){
          errCode='wrong_pin';
        }
        if(errCode==='wrong_pin'){ showErr('Неверный PIN. Забыли? Попросите логиста сбросить'); return; }
        if(errCode==='phone_not_found'){ showErr('Телефон не найден. Админ должен указать его в «Настройки кабинета → Сотрудники».'); return; }
        if(errCode==='ambiguous'){ showErr('Несколько профилей на этот телефон — уточните у администратора'); return; }
      }
      if(!rec && !(findDriversByPhone(phone)||[]).length){
        const errCode=resolveDriverLoginVerifyError(hiredFail, ownerFail);
        if(errCode==='phone_not_found'){
          showErr('Телефон не найден. Админ должен указать его в «Настройки кабинета → Сотрудники».');
          return;
        }
        showErr('Неверный PIN. Забыли? Попросите логиста сбросить');
        return;
      }
    }
  }
  if(rec){
    if(formatPhone(rec.phone||'')!==phone){ showErr('Телефон не совпадает с выбранным профилем'); return; }
    if(resolveDriverPin(rec)!==pin){ showErr('Неверный PIN'); return; }
  } else {
    let byPhone=findDriversByPhone(phone);
    if(!byPhone.length && !API_BASE && typeof syncDriversCatalogForLogin==='function'){
      await syncDriversCatalogForLogin(showErr);
      byPhone=findDriversByPhone(phone);
    }
    if(!byPhone.length){
      showErr('Телефон не найден. Админ должен указать его в «Настройки кабинета → Сотрудники».');
      return;
    }
    const matched=byPhone.filter(d=>resolveDriverPin(d)===pin);
    if(!matched.length){ showErr('Неверный PIN'); return; }
    if(matched.length>1){
      showDriverPickStep(matched);
      showErr('Выберите профиль и введите PIN снова');
      return;
    }
    rec=matched[0];
  }
  if(!rec){ showErr('Профиль водителя не найден'); return; }
  if(typeof shouldRedirectOwnerFromDriverEntry==='function'&&shouldRedirectOwnerFromDriverEntry(rec)){
    redirectOwnerToOEntry(showErr);
    return;
  }
  if(String(rec.pin||'').trim()!==pin){
    rec.pin=pin;
    findDriversByPhone(phone).forEach(d=>{ if(samePersonName(d.name, rec.name)) d.pin=pin; });
    bumpDataEpoch('driver-pin-bind');
    persist();
  }
  enterAsDriver(rec);
}
