/* Функции из core/session/admin-auth.js (loginAdmin, logoutAdmin) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/admin-auth.js. */
async function loginAdmin(){
  const pinErr0=$('pin-error');
  if(typeof armadaDeferUntilBoot==='function'&&armadaDeferUntilBoot('admin',loginAdmin,t=>{ if(pinErr0) pinErr0.textContent=t; })) return;
  bumpAdminLoginListRefreshGen();
  const pinErr=$('pin-error');
  if(pinErr) pinErr.textContent='';
  const btn=$('pin-ok');
  if(btn) btn.disabled=true;
  try{
  const loginRaw=(($('admin-login-inn')||{}).value||'').trim();
  const pin=(($('pin-input')||{}).value||'').trim();
  if(!loginRaw){
    if(pinErr) pinErr.textContent='Укажите телефон или ИНН организации';
    return;
  }
  const inn=normalizeLoginInn(loginRaw);
  if(!looksLikeAdminPhoneInput(loginRaw) && inn && inn.length!==10 && inn.length!==12){
    if(pinErr) pinErr.textContent='ИНН: 10 цифр для организации или 12 для ИП';
    return;
  }
  const hasApiBase=typeof API_BASE==='string'&&!!API_BASE;
  const apiOnline=navigator.onLine!==false&&hasApiBase;
  let loginSyncOk=false;
  let loginSyncSlow=false;
  let adm=null;
  let verifiedByApi=false;
  let verifyRejected=false;
  let apiVerifyUnavailable=false;
  let vr=null;
  if(apiOnline && typeof armadaApiVerifyAdmin==='function'){
    if(pinErr) pinErr.textContent='Проверка PIN…';
    vr=await verifyAdminViaApi(loginRaw, pin);
    if(!vr.ok&&!vr.rejected&&vr.unavailable) vr=await verifyAdminViaApi(loginRaw, pin);
    if(vr.rejected) verifyRejected=true;
    else if(vr.ok&&vr.adm){
      verifiedByApi=true;
      adm=vr.adm;
      upsertAdminInStateWithoutPin(adm);
      persistLocalOnly();
    }else apiVerifyUnavailable=true;
    if(pinErr&&pinErr.textContent==='Проверка PIN…') pinErr.textContent='';
  }
  if(vr&&vr.rateLimited){
    if(pinErr) pinErr.textContent='Слишком много попыток входа. Подождите 15 минут и повторите.';
    return;
  }
  if(verifyRejected){
    if(pinErr) pinErr.textContent='Неверный PIN для этой организации';
    return;
  }
  if(apiOnline&&apiVerifyUnavailable&&!verifiedByApi){
    if(pinErr) pinErr.textContent='Сервер недоступен или отвечает слишком долго. Попробуйте позже.';
    return;
  }
  if(!verifiedByApi&&!hasApiBase){
    const loginSyncHint='Загрузка данных…';
    if(pinErr) pinErr.textContent=loginSyncHint;
    try{
      if(navigator.onLine!==false && typeof fetchServerState==='function'){
        const rec=await fetchServerState(25000, { pin:'sync', meta: { role:'sync' } });
        if(rec&&rec.payload){
          loginSyncOk=true;
          pbRecordId=rec.id;
          if(typeof mergeLoginCatalogFromRemote==='function') mergeLoginCatalogFromRemote(rec.payload);
          mergeAdminAuthFromRemote(rec.payload, {remoteWinsAuth:true});
          migrateAdmins();
          migrateSpaces();
          migrateDriverPins();
          persistLocalOnly();
        }
      }
    }catch(_){
      loginSyncSlow=true;
    }
    if(pinErr&&pinErr.textContent===loginSyncHint) pinErr.textContent='';
    if(loginSyncSlow&&pinErr&&!loginSyncOk){
      pinErr.textContent='Медленный ответ сервера, продолжаем в фоне…';
    }
    migrateAdmins();
    if(!adm) adm=findAdminByLoginAndPin(loginRaw, pin);
  }else if(!verifiedByApi&&!apiOnline){
    migrateAdmins();
    if(!adm) adm=findAdminByLoginAndPin(loginRaw, pin);
  }
  if(!adm){
    if(pinErr){
      if(apiOnline&&!verifiedByApi){
        pinErr.textContent='Не удалось проверить PIN на сервере. Обновите страницу (Ctrl+F5) и попробуйте снова.';
      }else if(hasApiBase&&navigator.onLine!==false&&!verifiedByApi&&!loginSyncOk){
        pinErr.textContent='Сервер недоступен или отвечает слишком долго. Попробуйте позже.';
      }else if(hasApiBase&&navigator.onLine!==false&&!verifiedByApi&&loginSyncOk&&!apiOnline){
        if(looksLikeAdminPhoneInput(loginRaw)){
          const phone=typeof formatPhone==='function'?formatPhone(loginRaw):String(loginRaw||'').trim();
          const phoneKnown=(state.admins||[]).some(a=>adminLoginPhone(a)===phone);
          pinErr.textContent=phoneKnown
            ? 'Неверный PIN для этого телефона'
            : 'Телефон не найден или неверный PIN. Вход по телефону включает супер-админ в «Активность».';
        }else{
          pinErr.textContent=spaceIdsForLoginInn(inn).size
            ? 'Неверный PIN для этой организации'
            : 'Организация с таким ИНН не найдена. Проверьте цифры или обратитесь к супер-админу';
        }
      }else if(!loginSyncOk && navigator.onLine!==false){
        pinErr.textContent='Сессия с сервером устарела или сервер недоступен. Обновите страницу (Ctrl+F5) и войдите снова по телефону или ИНН и PIN';
      }else if(looksLikeAdminPhoneInput(loginRaw)){
        const phone=typeof formatPhone==='function'?formatPhone(loginRaw):String(loginRaw||'').trim();
        const phoneKnown=(state.admins||[]).some(a=>adminLoginPhone(a)===phone);
        pinErr.textContent=phoneKnown
          ? 'Неверный PIN для этого телефона'
          : 'Телефон не найден или неверный PIN. Вход по телефону включает супер-админ в «Активность».';
      }else{
        pinErr.textContent=spaceIdsForLoginInn(inn).size
          ? 'Неверный PIN для этой организации'
          : 'Организация с таким ИНН не найдена. Проверьте цифры или обратитесь к супер-админу';
      }
    }
    return;
  }
  if(pinErr&&pinErr.textContent.startsWith('Медленный ответ')) pinErr.textContent='';
  if(typeof armadaClearRoleSessionsExcept==='function') armadaClearRoleSessionsExcept('admin');
  if(typeof armadaClampStateToAdminTenant==='function') armadaClampStateToAdminTenant();
  if(!verifiedByApi){
    const localPin=String(adm.pin||'').trim();
    if(localPin && pin!==localPin){
      if(pinErr) pinErr.textContent='Неверный PIN. Если доступ только что восстановили — обновите страницу (Ctrl+F5)';
      return;
    }
    if(hasApiBase&&navigator.onLine!==false&&!localPin){
      if(pinErr) pinErr.textContent='Сервер недоступен, попробуйте позже';
      return;
    }
  }else{
    delete adm.pin;
    upsertAdminInStateWithoutPin(adm);
  }
  if(adm.mustChangePin){
    alert('Смените PIN: «Активность» → блок администраторов. Слабый или устаревший PIN из истории проекта.');
  }
  let staffRole=String(adm.staffRole||'logist').trim().toLowerCase();
  if(staffRole!=='mechanic'&&staffRole!=='medical'&&staffRole!=='accountant') staffRole='logist'; // №146
  currentAdmin={
    id:adm.id,
    name:adm.name,
    isSuper:!!adm.isSuper,
    superCapable:!!adm.superCapable,
    spaceId:adm.spaceId||null,
    staffRole,
  };
  // P0 16.12 «Рабочий стол пуст после входа»: обычный логист тоже получает фильтр своего пространства
  // сразу при входе (как restoreAdminSession). Иначе после логина фильтр остаётся 'all', pull запоминает
  // ключ кэша с 'all', а первый reconcile после sync меняет его на spaceId → ключ «меняется» → заказы
  // стираются из state/кэша до перезагрузки.
  if(adm.isSuper&&adm.spaceId) state.adminOwnerFilter=adm.spaceId;
  else if(!adm.isSuper&&adm.spaceId) state.adminOwnerFilter=String(adm.spaceId).trim();
  saveAdminSession();
  markAdminPinOk();
  pushAdminLogin('login');
  touchAdminPresence('admin');
  startPresenceHeartbeat();
  rememberArmadaApiAuthOpts({ pin, meta: { role: 'admin', id: adm.id, spaceId: adm.spaceId || null } });
  (async ()=>{
    if(typeof armadaApiTokenRole==='function' && armadaApiTokenRole()!=='admin' && navigator.onLine!==false && typeof armadaApiVerifyAdmin==='function'){
      const loginRaw=(($('admin-login-inn')||{}).value||'').trim();
      if(loginRaw) await armadaApiVerifyAdmin(loginRaw, pin);
      if(typeof syncAdminSuperElevateChrome==='function') syncAdminSuperElevateChrome();
    }
    if(typeof pullRemoteUpdates==='function' && typeof armadaApiTokenRole==='function' && armadaApiTokenRole()==='admin'){
      try{ await pullRemoteUpdates('admin-login'); }catch(_){}
    }
    persist();
  })();
  updateAdminChrome();
  if(typeof clearEntrySkin==='function') clearEntrySkin();
  if(typeof finishSplashOnce==='function') finishSplashOnce('admin');
  routeAdminAfterLogin();
  seedAdminInboxNotifySnapshot();
  syncAdminNotifyToggle();
  if(window.ArmadaOnboarding && currentAdminStaffRole()==='logist') ArmadaOnboarding.maybeAdmin();
  if(typeof adminLandingAfterLogin==='function' && currentAdminStaffRole()==='logist') adminLandingAfterLogin(adm); // 18.11: не открывать профиль — главный экран на сегодня
  }finally{
    if(btn) btn.disabled=false;
  }
}
async function logoutAdmin(){
  if(typeof armadaConfirm==='function'){
    const ok=await armadaConfirm({title:'Выйти из кабинета?', message:'', okLabel:'Выйти'});
    if(!ok) return;
  }
  if(currentAdmin){
    pushAdminLogin('logout');
    clearMyPresence();
    persist();
  }
  stopPresenceHeartbeat();
  currentAdmin=null;
  clearAdminSession();
  clearAdminPinOk();
  setArmadaApiToken('');
  if(typeof armadaStateEtagClear==='function') armadaStateEtagClear();
  updateAdminChrome();
  if(getEntryMode()==='admin') goEntryLanding('admin');
  else armadaGoPublicLanding();
}
