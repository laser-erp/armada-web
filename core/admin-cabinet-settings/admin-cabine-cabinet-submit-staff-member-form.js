/* Функции из admin-cabinet-settings.js (cabinetSubmitStaffMemberForm, renderCabinetSettingsStaff, cabinetOverloadSpace) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-settings.js. */

async function cabinetSubmitStaffMemberForm(){
  const sid=cabinetStaffEffectiveSpaceId();
  cabinetStaffShowError('');
  if(!sid){
    cabinetStaffShowError('Кабинет не выбран. Обновите страницу или выберите кабинет в фильтре сверху.');
    return;
  }
  const nameEl=$('cab-staff-name');
  const phoneEl=$('cab-staff-phone');
  const roleEl=$('cab-staff-role');
  const dirEl=$('cab-staff-direction');
  const pinEl=$('cab-staff-pin');
  const loginInvite=$('cab-staff-login-invite');
  const nameRaw=nameEl?String(nameEl.value||'').trim():'';
  const phoneRaw=phoneEl?String(phoneEl.value||'').trim():'';
  const staffRole=cabinetStaffNormalizeRole(roleEl?roleEl.value:'logist');
  const direction=dirEl?String(dirEl.value||'').trim():'';
  const loginMode=loginInvite&&loginInvite.checked?'invite':'pin';
  if(loginMode==='invite'){
    cabinetStaffShowError('Приглашение по ссылке для сотрудников пока не подключено на сервере — выберите вход по PIN.');
    return;
  }
  const name=cabinetStaffBuildDisplayName(nameRaw, direction, staffRole);
  if(!nameRaw){
    cabinetStaffShowError('Укажите ФИО сотрудника.');
    nameEl&&nameEl.focus();
    return;
  }
  const phone=typeof formatPhone==='function'?formatPhone(phoneRaw):phoneRaw;
  if(!phone){
    cabinetStaffShowError('Укажите телефон для входа.');
    phoneEl&&phoneEl.focus();
    return;
  }
  if(cabinetStaffPhoneTaken(phone, sid)){
    cabinetStaffShowError('Этот телефон уже используется — откройте существующую карточку или укажите другой номер.');
    phoneEl&&phoneEl.focus();
    return;
  }
  const pin=pinEl?String(pinEl.value||'').trim():'';
  if(pin.length<4){
    cabinetStaffShowError('PIN должен быть не короче 4 цифр.');
    pinEl&&pinEl.focus();
    return;
  }
  const saveBtn=$('cab-staff-save');
  if(saveBtn){ saveBtn.disabled=true; saveBtn.textContent='Сохранение…'; }
  const row={
    id:typeof uuid==='function'?uuid():('adm-'+Date.now()),
    name, phone, pin, loginBy:'phone', spaceId:sid, staffRole, skipDriverMirror:true, role:'dispatcher',
  };
  if(typeof persistStaffMemberImmediate==='function'){
    const setRes=await persistStaffMemberImmediate(row);
    if(saveBtn){ saveBtn.disabled=false; saveBtn.textContent='Добавить в кабинет'; }
    if(!setRes.ok){
      if(setRes.error==='phone_taken') cabinetStaffShowError('Этот телефон уже используется в этом кабинете.');
      else if(setRes.error==='forbidden_staff_role') cabinetStaffShowError('Эту роль может добавить только супер-админ платформы. Выберите механика или медика.');
      else cabinetStaffShowError(setRes.message||'Не удалось добавить сотрудника. Попробуйте позже.');
      return;
    }
    if(pinEl) pinEl.value='';
    cabinetStaffAddFormOpen=false;
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('cabinet-staff');
    openCabinetSettings('staff');
    return;
  }
  const norm=typeof normalizeAdmin==='function'?normalizeAdmin(row):row;
  if(saveBtn){ saveBtn.disabled=false; saveBtn.textContent='Добавить в кабинет'; }
  if(!norm){
    cabinetStaffShowError('Не удалось создать запись.');
    return;
  }
  state.admins=state.admins||[];
  state.admins.push(norm);
  if(pinEl) pinEl.value='';
  cabinetStaffAddFormOpen=false;
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('cabinet-staff');
  if(typeof persist==='function') persist();
  openCabinetSettings('staff');
}

function renderCabinetSettingsStaff(form){
  cabinetStaffEnsureStyles();
  const sid=cabinetStaffEffectiveSpaceId();
  const list=cabinetStaffAdminsForSpace(sid);
  const owner=typeof findSpaceById==='function'&&sid?(findSpaceById(sid)||{}).adminId:null;
  // Сотрудников заводит руководитель кабинета (владелец) или суперадмин (Евгений 28.10)
  const isHead=!!(owner&&currentAdmin&&currentAdmin.id===owner);
  const isSuper=typeof isSuperAdmin==='function'&&isSuperAdmin();
  const canAdd=typeof canAccessCabinetSettingsHub==='function'&&canAccessCabinetSettingsHub()&&(isHead||isSuper);
  const showForm=canAdd&&cabinetStaffAddFormOpen;
  const formBlock=showForm?`
    <div class="cab-staff-form-wrap" id="cab-staff-form-wrap">
      <h4 class="form-section-title" style="margin:0 0 8px">Новый сотрудник</h4>
      <div class="cabinet-theme-form" id="cab-staff-form">
        <label class="fld"><span>ФИО</span><input type="text" id="cab-staff-name" autocomplete="name" placeholder="Иванов Иван Иванович" /></label>
        <label class="fld"><span>Телефон для входа</span><input type="tel" id="cab-staff-phone" autocomplete="tel" inputmode="tel" placeholder="+7 …" /></label>
        <label class="fld"><span>Роль</span>
          <select id="cab-staff-role">
            <option value="logist">Логист (направление — ниже)</option>
            <option value="mechanic">Механик</option>
            <option value="medical">Медик</option>
            <option value="accountant">Бухгалтер</option>
          </select>
        </label>
        <label class="fld" id="cab-staff-direction-wrap"><span>Направление логиста (необязательно)</span>
          <input type="text" id="cab-staff-direction" placeholder="Краны, межгород, СПб…" />
        </label>
        <div class="fld">
          <span>Способ входа</span>
          <div class="cab-staff-login-modes">
            <label><input type="radio" name="cab-staff-login" id="cab-staff-login-pin" checked /> PIN (скрытый ввод)</label>
            <label><input type="radio" name="cab-staff-login" id="cab-staff-login-invite" /> Приглашение по ссылке</label>
          </div>
          <p class="cab-staff-invite-hint" id="cab-staff-invite-note" hidden>Как у водителей: ссылка из раздела «Ссылки и входы» появится после появления API приглашений для сотрудников на сервере. Сейчас — только PIN.</p>
        </div>
        <label class="fld" id="cab-staff-pin-wrap"><span>PIN (4–8 цифр, не показывается после сохранения)</span>
          <input type="password" id="cab-staff-pin" autocomplete="new-password" inputmode="numeric" maxlength="8" />
        </label>
        <div class="error" id="cab-staff-err" hidden aria-live="polite"></div>
        <div class="cab-staff-form-actions">
          <button type="button" class="primary" id="cab-staff-save">Добавить в кабинет</button>
          <button type="button" class="secondary" id="cab-staff-cancel">Отмена</button>
        </div>
      </div>
    </div>`:'';
  const people=typeof cabinetStaffPeople==='function'?cabinetStaffPeople(sid, list, owner):[];
  const noPinCount=people.filter(p=>p&&p.noPin).length;
  // единый кабинет (Вариант 1): контент — в белых карточках; кнопки действий — в шапке каркаса на ПК.
  form.innerHTML=`
    <div class="cabinet-subnav">
      <button type="button" class="secondary" id="cab-my-profile">Мой профиль логиста</button>
      ${canAdd&&!showForm?'<button type="button" class="primary" id="cab-add-staff">+ Добавить сотрудника</button>':''}
      <button type="button" class="secondary" id="cab-add-driver">+ Водитель</button>
    </div>
    ${formBlock?`<section class="cab-card cab-card--form">${formBlock}</section>`:''}
    <section class="cab-card">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">В кабинете</h2>
          <p class="cab-card-sub">Сотрудники входят на /a/ по логину и PIN, водители — на /v/ по телефону и PIN. Водитель без PIN не войдёт, пока не примет приглашение.</p>
        </div>
        <button type="button" class="cab-card-link" id="cab-my-profile-card">Мой профиль →</button>
      </div>
      <div class="cab-card-body">
        ${!canAdd?'<p class="hint" style="margin:0 0 10px">Сотрудников заводит руководитель кабинета. Водителя можно добавить кнопкой «+ Водитель».</p>':''}
        ${cabinetStaffTableHtml(sid, list, owner)}
      </div>
      ${noPinCount?`<div class="cab-card-foot"><span class="cab-foot-note">PIN не задан — водитель не войдёт, пока не примет приглашение. Нажмите «Пригласить», чтобы создать ссылку на /v/.</span></div>`:''}
    </section>
  `;
  wireCabinetStaffTable(form); // №макет 16.11: сотрудники и водители одной таблицей
  const addBtn=$('cab-add-staff');
  if(addBtn) addBtn.onclick=()=>{
    cabinetStaffAddFormOpen=true;
    cabinetStaffShowError('');
    openCabinetSettings('staff');
    setTimeout(()=>{ const n=$('cab-staff-name'); if(n) n.focus(); }, 40);
  };
  const cancelBtn=$('cab-staff-cancel');
  if(cancelBtn) cancelBtn.onclick=()=>{
    cabinetStaffAddFormOpen=false;
    openCabinetSettings('staff');
  };
  const saveBtn=$('cab-staff-save');
  if(saveBtn) saveBtn.onclick=()=>{ cabinetSubmitStaffMemberForm(); };
  const roleEl=$('cab-staff-role');
  const dirWrap=$('cab-staff-direction-wrap');
  const pinWrap=$('cab-staff-pin-wrap');
  const inviteNote=$('cab-staff-invite-note');
  const loginPin=$('cab-staff-login-pin');
  const loginInvite=$('cab-staff-login-invite');
  const syncRoleUi=()=>{
    const r=cabinetStaffNormalizeRole(roleEl?roleEl.value:'logist');
    if(dirWrap) dirWrap.style.display=r==='logist'?'':'none';
  };
  const syncLoginUi=()=>{
    const invite=loginInvite&&loginInvite.checked;
    if(pinWrap) pinWrap.style.display=invite?'none':'';
    if(inviteNote) inviteNote.hidden=!invite;
  };
  if(roleEl) roleEl.onchange=syncRoleUi;
  if(loginPin) loginPin.onchange=syncLoginUi;
  if(loginInvite) loginInvite.onchange=syncLoginUi;
  syncRoleUi();
  syncLoginUi();
  const addDrv=$('cab-add-driver'); if(addDrv) addDrv.onclick=()=>openCatalogsFromCabinet('drivers'); // водители — из «Сотрудников»
  const openMyProfile=()=>{
    cabinetSettingsOpenProfile=true;
    if(typeof openAdminProfile==='function') openAdminProfile();
  };
  const prof=$('cab-my-profile'); if(prof) prof.onclick=openMyProfile;
  const profCard=$('cab-my-profile-card'); if(profCard) profCard.onclick=openMyProfile;
}

function cabinetOverloadSpace(){
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():null;
  return sid&&typeof findSpaceById==='function'?findSpaceById(sid):null;
}
