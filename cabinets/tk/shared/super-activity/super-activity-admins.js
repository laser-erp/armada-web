/* Супер-админ «Активность»: добавить/сохранить/удалить администратора — вынесено из renderAdminActivity (admin.js), фаза 7.4.
   Внешних переменных не использует. */
function superActivityWireAdmins(){
  $('new-adm-add').onclick=async()=>{
    if(!adminSuperUiActive()) return;
    const name=(($('new-adm-name')||{}).value||'').trim();
    const pin=(($('new-adm-pin')||{}).value||'').trim();
    const isSuper=!!(($('new-adm-super')||{}).checked);
    const firmName=(($('new-firm-name')||{}).value||'').trim();
    if(!name){ alert('Укажите имя администратора'); return; }
    if(!firmName){ alert('Укажите название фирмы'); return; }
    if(!pin||pin.length<4){ alert('PIN от 4 цифр'); return; }
    if(state.admins.some(a=>samePersonName(a.name, name))){ alert('Такое имя уже есть'); return; }
    const inn=(($('new-firm-inn')||{}).value||'').replace(/\D/g,'');
    if(inn && !isValidInn(inn)){ alert('Некорректный ИНН'); return; }
    const loginBy=(($('new-adm-login-by')||{}).value||'inn')==='phone'?'phone':'inn';
    const phoneRaw=(($('new-adm-phone')||{}).value||'').trim();
    const phone=typeof formatPhone==='function'?formatPhone(phoneRaw):phoneRaw;
    if(loginBy==='phone' && !phone){ alert('Для входа по телефону укажите номер'); return; }
    if(loginBy==='phone' && phone && state.admins.some(a=>a.loginBy==='phone' && adminLoginPhone(a)===phone)){
      alert('Этот телефон уже привязан к другому админу'); return;
    }
    const adm={id:uuid(), name, pin, isSuper, spaceId:null, loginBy};
    if(phone) adm.phone=phone;
    if(!($('new-adm-driver')||{}).checked) adm.skipDriverMirror=true;
    state.admins.push(adm);
    createSpaceForAdmin(adm, {
      name:firmName,
      inn,
      ogrn:(($('new-firm-ogrn')||{}).value||'').trim(),
      kpp:(($('new-firm-kpp')||{}).value||'').trim(),
      address:(($('new-firm-address')||{}).value||'').trim(),
      director:(($('new-firm-director')||{}).value||'').trim()
    });
    if(($('new-adm-driver')||{}).checked){
      if(typeof ensureAdminDriverMirror==='function') ensureAdminDriverMirror(adm);
      else if(typeof syncAdminAuthToDrivers==='function') syncAdminAuthToDrivers(adm);
    }
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('new-admin');
    const btn=$('new-adm-add');
    if(btn){ btn.disabled=true; btn.textContent='…'; }
    let saveResult={ ok:navigator.onLine!==false, offline:navigator.onLine===false };
    if(typeof persistAdminPinImmediate==='function'){
      saveResult=await persistAdminPinImmediate();
    } else {
      persist();
    }
    if(btn){ btn.disabled=false; btn.textContent='+ администратор и фирма'; }
    renderAdminActivity();
    if(!saveResult.ok){
      alert('Администратор создан на этом устройстве, но не синхронизирован с сервером — проверьте интернет и сохраните PIN ещё раз');
    }
  };
  document.querySelectorAll('[id^="adm-role-"]').forEach(sel=>{
    sel.onchange=()=>{
      const i=String(sel.id).replace('adm-role-','');
      const wrap=$('adm-markup-wrap-'+i);
      if(wrap) wrap.style.display=sel.value==='agent'?'':'none';
    };
  });
  document.querySelectorAll('[data-save-adm]').forEach(b=>b.onclick=async()=>{
    if(!adminSuperUiActive()) return;
    const i=+b.dataset.saveAdm;
    const pin=(($('adm-pin-'+i)||{}).value||'').trim();
    const isSuper=!!(($('adm-super-'+i)||{}).checked);
    const loginBy=(($('adm-login-by-'+i)||{}).value||'inn')==='phone'?'phone':'inn';
    const phoneRaw=(($('adm-phone-'+i)||{}).value||'').trim();
    const phone=typeof formatPhone==='function'?formatPhone(phoneRaw):phoneRaw;
    if(!pin||pin.length<4){ alert('PIN от 4 цифр'); return; }
    if(loginBy==='phone' && !phone){ alert('Для входа по телефону укажите номер'); return; }
    if(loginBy==='phone' && phone && state.admins.some((a,j)=>j!==i && a.loginBy==='phone' && adminLoginPhone(a)===phone)){
      alert('Этот телефон уже привязан к другому админу'); return;
    }
    const prevPin=String(state.admins[i].pin||'').trim();
    const prevPlainPins={};
    if(state.admins[i].id) prevPlainPins['admin:'+state.admins[i].id]=prevPin;
    state.admins[i].pin=pin;
    state.admins[i].loginBy=loginBy;
    if(phone) state.admins[i].phone=phone;
    else delete state.admins[i].phone;
    const isSuperRow=!!state.admins[i].isSuper || state.admins[i].id==='admin-super';
    const weak=typeof isRecoveryOrWeakAdminPin==='function'?isRecoveryOrWeakAdminPin(pin)
      :(typeof WEAK_ADMIN_PINS!=='undefined' && WEAK_ADMIN_PINS.has(pin));
    if(!weak) delete state.admins[i].mustChangePin;
    if(isSuperRow){
      if(!state.settings) state.settings={};
      if(!weak){
        if(typeof markSuperPinChangedByUser==='function') markSuperPinChangedByUser();
        else { state.settings.superPinChangedByUser=true; delete state.settings.superPinRecoveryNotice; }
      }
    }
    state.admins[i].isSuper=isSuper;
    const role=(($('adm-role-'+i)||{}).value||'agent').trim();
    state.admins[i].role=role;
    const cid=(($('adm-company-'+i)||{}).value||'').trim();
    if(cid) state.admins[i].companyId=cid;
    else if(role==='dispatcher') delete state.admins[i].companyId;
    if(role==='agent'){
      const mp=+(($('adm-markup-pct-'+i)||{}).value||'').replace(',','.');
      if(!Number.isNaN(mp)) state.admins[i].markupPercent=mp;
      state.admins[i].markupType=(($('adm-markup-type-'+i)||{}).value||'percent');
    } else {
      delete state.admins[i].markupPercent;
      delete state.admins[i].markupType;
    }
    if(typeof normalizeAdmin==='function') state.admins[i]=normalizeAdmin(state.admins[i]);
    if(!state.admins.some(a=>a.isSuper)){ alert('Должен остаться хотя бы один супер админ'); state.admins[i].isSuper=true; }
    // обновить текущую сессию если это я
    if(currentAdmin&&currentAdmin.id===state.admins[i].id){
      currentAdmin.isSuper=!!state.admins[i].isSuper;
      currentAdmin.name=state.admins[i].name;
      currentAdmin.spaceId=state.admins[i].spaceId||null;
      saveAdminSession();
      updateAdminChrome();
    }
    if(typeof syncAdminAuthToDrivers==='function') syncAdminAuthToDrivers(state.admins[i]);
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('admin-pin');
    const btn=b;
    const prevText=btn.textContent;
    btn.disabled=true;
    btn.textContent='…';
    let saveResult={ ok:navigator.onLine!==false, offline:navigator.onLine===false };
    const isSelf=currentAdmin&&currentAdmin.id===state.admins[i].id;
    if(isSelf && typeof armadaApiChangeAdminPin==='function' && prevPin && prevPin!==pin){
      const ch=await armadaApiChangeAdminPin(prevPin, pin);
      if(ch.ok){
        saveResult={ ok:true };
        persistLocalOnly();
      } else {
        state.admins[i].pin=prevPin;
        saveResult={ ok:false, err:ch.error||'change_pin_failed' };
      }
    } else if(!isSelf && prevPin!==pin && typeof armadaApiSetAdminPin==='function'){
      const setRes=await armadaApiSetAdminPin(state.admins[i].id, pin);
      if(!setRes.ok){
        state.admins[i].pin=prevPin;
        saveResult={ ok:false, err:setRes.error||'set_pin_failed' };
      } else {
        saveResult={ ok:true };
        persistLocalOnly();
      }
    }
    if(saveResult.ok!==false){
      if(typeof persistAdminPinImmediate==='function'){
        const pr=await persistAdminPinImmediate(prevPlainPins);
        if(!pr.ok) saveResult=pr;
      } else {
        persist();
      }
    }
    btn.disabled=false;
    btn.textContent=prevText;
    renderAdminActivity();
    if(saveResult.ok){
      flashAdmPinOk('Пин-код записан');
    } else {
      const errMsg=saveResult.err==='ignored_auth_fields'?(saveResult.message||'Сервер не принял изменение входа')
        :saveResult.err==='forbidden'?'Недостаточно прав для PIN на сервере'
        :saveResult.err==='invalid_old_pin'?'Неверный старый PIN на сервере'
        :'Пин-код записан на этом устройстве, но не на сервере — проверьте интернет';
      flashAdmPinOk(errMsg, true);
    }
  });
  document.querySelectorAll('[data-del-adm]').forEach(b=>b.onclick=async ()=>{
    if(!adminSuperUiActive()) return;
    const id=b.dataset.delAdm;
    const adm=state.admins.find(a=>a.id===id);
    if(!adm) return;
    if(adm.id===currentAdmin?.id){ alert('Нельзя удалить себя, пока вы в системе'); return; }
    if(adm.isSuper){ alert('Супер админа нельзя удалить'); return; }
    if(!(await armadaAsk(`Удалить администратора ${adm.name}?`))) return;
    state.admins=state.admins.filter(a=>a.id!==id);
    persist(); renderAdminActivity();
  });
}
