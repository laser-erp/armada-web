/* АРМАДА driver-cabinet — блок 04 */
function buildDriverRecFromVerify(verified, phone, driverId){
  if(!verified||!verified.token) return null;
  const claims=typeof decodeArmadaJwtPayload==='function'?decodeArmadaJwtPayload(verified.token):null;
  const drv=verified.driver&&typeof verified.driver==='object'?verified.driver:null;
  const id=String(
    (drv&&drv.id)||(claims&&claims.driverId)||(claims&&claims.sub)||driverId||''
  ).trim();
  if(!id) return null;
  const rec={
    ...(drv||{}),
    id,
    phone:formatPhone(phone||(drv&&drv.phone)||''),
    companyId:(drv&&drv.companyId)!=null?drv.companyId:(claims&&claims.companyId)||null,
    spaceId:(drv&&drv.spaceId)!=null?drv.spaceId:(claims&&claims.spaceId)||null,
  };
  const fromApi=String(drv&&drv.name||'').trim()||String(claims&&claims.driverName||'').trim();
  if(fromApi){
    rec.name=fromApi;
  }else{
    rec.name=driverLoginDisplayName(rec, phone);
    rec._namePendingSync=true;
  }
  const local=(state.drivers||[]).find(d=>d&&String(d.id)===String(rec.id));
  if(local){
    if(!fromApi&&String(local.name||'').trim()){
      rec.name=String(local.name).trim();
      delete rec._namePendingSync;
    }
    if(local.companyId&&!rec.companyId) rec.companyId=local.companyId;
    if(local.spaceId&&!rec.spaceId) rec.spaceId=local.spaceId;
  }
  return rec;
}
function refreshDriverNameFromCatalogAfterSync(rec){
  if(!rec||!rec._namePendingSync||!rec.id) return;
  const fresh=(state.drivers||[]).find(d=>d&&String(d.id)===String(rec.id));
  const nm=fresh&&String(fresh.name||'').trim();
  if(!nm||nm===DRIVER) return;
  DRIVER=nm;
  rec.name=nm;
  delete rec._namePendingSync;
  mirrorDriverSessionToGlobal();
  saveDriverSession();
  if(typeof updateDriverChrome==='function') updateDriverChrome();
  else if(typeof renderDriverHome==='function') renderDriverHome();
  renderDriverBanner();
}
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
