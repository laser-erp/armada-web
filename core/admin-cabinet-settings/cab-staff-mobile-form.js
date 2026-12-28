/* «Сотрудники» на телефоне: одна форма «+ Сотрудник» с выбором роли (Водитель/Логист/…). */
function cabinetStaffMobileFormHtml(){
  return `<div class="cab-staff-form-wrap" id="cab-staff-form-wrap">
    <h4 class="form-section-title" style="margin:0 0 8px">Новый сотрудник</h4>
    <div class="cabinet-theme-form" id="cab-staff-form">
      <label class="fld"><span>ФИО</span><input type="text" id="cab-staff-name" autocomplete="name" placeholder="Иванов Иван Иванович" /></label>
      <label class="fld"><span>Телефон для входа</span><input type="tel" id="cab-staff-phone" autocomplete="tel" inputmode="tel" placeholder="+7 …" /></label>
      <label class="fld"><span>Роль</span>
        <select id="cab-staff-role">
          <option value="driver">Водитель</option>
          <option value="logist" selected>Логист</option>
          <option value="mechanic">Механик</option>
          <option value="medical">Медик</option>
          <option value="accountant">Бухгалтер</option>
        </select>
      </label>
      <div id="cab-staff-staff-fields">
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
      </div>
      <div id="cab-staff-driver-fields" hidden>
        <label class="fld"><span>ЗП, %</span><input id="cab-staff-drv-pct" inputmode="decimal" value="30" /></label>
        <label class="check cab-staff-check"><input type="checkbox" id="cab-staff-drv-ex" /> Биржа</label>
        <label class="fld"><span>Номер ВУ (необязательно)</span><input id="cab-staff-drv-lic" inputmode="numeric" placeholder="Серия и номер" /></label>
        <label class="fld"><span>Дата выдачи ВУ (необязательно)</span><input id="cab-staff-drv-lic-at" placeholder="ДД.ММ.ГГГГ" /></label>
      </div>
      <label class="fld" id="cab-staff-pin-wrap"><span id="cab-staff-pin-label">PIN (4–8 цифр, не показывается после сохранения)</span>
        <input type="text" class="auth-pin-masked" id="cab-staff-pin" inputmode="numeric" maxlength="8" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" />
      </label>
      <div class="error" id="cab-staff-err" hidden aria-live="polite"></div>
      <div class="cab-staff-form-actions">
        <button type="button" class="primary" id="cab-staff-save">Добавить в кабинет</button>
        <button type="button" class="secondary" id="cab-staff-cancel">Отмена</button>
      </div>
    </div>
  </div>`;
}

function cabinetStaffMobileWireForm(form){
  if(!form) return;
  const roleEl=form.querySelector('#cab-staff-role');
  const staffFields=form.querySelector('#cab-staff-staff-fields');
  const drvFields=form.querySelector('#cab-staff-driver-fields');
  const dirWrap=form.querySelector('#cab-staff-direction-wrap');
  const pinWrap=form.querySelector('#cab-staff-pin-wrap');
  const pinLabel=form.querySelector('#cab-staff-pin-label');
  const loginPin=form.querySelector('#cab-staff-login-pin');
  const loginInvite=form.querySelector('#cab-staff-login-invite');
  const inviteNote=form.querySelector('#cab-staff-invite-note');
  const saveBtn=form.querySelector('#cab-staff-save');
  const sync=()=>{
    const r=roleEl?String(roleEl.value||'logist'):'logist';
    const isDrv=r==='driver';
    if(staffFields) staffFields.hidden=isDrv;
    if(drvFields) drvFields.hidden=!isDrv;
    if(dirWrap) dirWrap.style.display=(!isDrv&&r==='logist')?'':'none';
    if(pinWrap) pinWrap.style.display=isDrv?'':(loginInvite&&loginInvite.checked?'none':'');
    if(pinLabel) pinLabel.textContent=isDrv?'PIN водителя (4–8 цифр; пусто — задаст сам по ссылке)':'PIN (4–8 цифр, не показывается после сохранения)';
    if(saveBtn) saveBtn.textContent=isDrv?'Добавить водителя':'Добавить в кабинет';
    if(inviteNote) inviteNote.hidden=!(loginInvite&&loginInvite.checked);
  };
  if(roleEl) roleEl.onchange=sync;
  if(loginPin) loginPin.onchange=sync;
  if(loginInvite) loginInvite.onchange=sync;
  sync();
}

async function cabinetStaffSubmitDriverMobile(){
  const sid=typeof cabinetStaffEffectiveSpaceId==='function'?cabinetStaffEffectiveSpaceId():null;
  cabinetStaffShowError('');
  if(!sid){
    cabinetStaffShowError('Кабинет не выбран. Обновите страницу или выберите кабинет в фильтре сверху.');
    return;
  }
  const nameRaw=String((($('cab-staff-name')||{}).value)||'').trim();
  const phoneRaw=String((($('cab-staff-phone')||{}).value)||'').trim();
  const pin=String((($('cab-staff-pin')||{}).value)||'').trim();
  const licNo=String((($('cab-staff-drv-lic')||{}).value)||'').trim();
  const licAt=String((($('cab-staff-drv-lic-at')||{}).value)||'').trim();
  if(!nameRaw){ cabinetStaffShowError('Укажите ФИО водителя.'); return; }
  const phone=typeof formatPhone==='function'?formatPhone(phoneRaw):phoneRaw;
  if(!phone){ cabinetStaffShowError('Укажите телефон — по нему водитель входит.'); return; }
  if(pin&&pin.length<4){ cabinetStaffShowError('PIN от 4 цифр.'); return; }
  let pct=+String((($('cab-staff-drv-pct')||{}).value)||'').replace(',','.');
  if(Number.isNaN(pct)||pct<0) pct=30;
  const exchangeEnabled=!!(($('cab-staff-drv-ex')||{}).checked);
  if(typeof billingGuardCurrentAdminWithServer==='function'){
    const g=await billingGuardCurrentAdminWithServer('add_driver');
    if(!g.ok){ cabinetStaffShowError(g.message||'Добавление водителя недоступно по тарифу.'); return; }
  }
  const owner=typeof resolveAdminOwner==='function'?resolveAdminOwner(currentAdmin.id):{};
  const ownCo=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  const drvCo=ownCo||(typeof catalogFleetCompany==='function'?catalogFleetCompany():null);
  const companyId=(drvCo&&drvCo.id)||owner.companyId;
  const companyName=(drvCo&&drvCo.name)||owner.companyName;
  if(!companyId){ cabinetStaffShowError('Выберите фирму (парк) для водителя.'); return; }
  const dupOk=await guardDriverDuplicateBeforeSave({ name:nameRaw, phone, licenseNo:licNo }, { companyId });
  if(!dupOk) return;
  const saveBtn=$('cab-staff-save');
  const saveLabel='Добавить водителя';
  const setBusy=(busy)=>{ if(!saveBtn) return; saveBtn.disabled=!!busy; saveBtn.textContent=busy?'Сохранение…':saveLabel; };
  setBusy(true);
  try{
    const newId=typeof uuid==='function'?uuid():('drv-'+Date.now());
    state.drivers=state.drivers||[];
    state.drivers.push({
      name:nameRaw, salaryPercent:pct, phone, ...(pin?{pin}:{}), exchangeEnabled,
      ...(licNo?{licenseNo:licNo}:{}), ...(licAt?{licenseIssuedAt:licAt}:{}),
      id:newId,
      ownerAdminId:owner.ownerAdminId, ownerAdminName:owner.ownerAdminName,
      spaceId:(typeof isSuperAdmin==='function'&&isSuperAdmin())?sid:(owner.spaceId||sid),
      companyId, companyName
    });
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('add-driver');
    if(typeof persistLocalOnly==='function') persistLocalOnly();
    let saved=true;
    if(typeof persistAdminFleetEntityImmediate==='function'){
      const saveRes=await persistAdminFleetEntityImmediate('driver',newId);
      saved=!!(saveRes&&saveRes.ok);
      if(!saved){
        const msg=typeof fleetApiFailureMessage==='function'?fleetApiFailureMessage(saveRes,'Не удалось сохранить водителя на сервере'):'Не удалось сохранить водителя на сервере';
        cabinetStaffShowError(msg);
        return;
      }
    }else if(typeof persist==='function'){
      persist();
    }
    cabinetStaffAddFormOpen=false;
    if(typeof openDriverCard==='function') openDriverCard(newId);
    if(!pin&&saved) setTimeout(()=>{ const inv=$('dc-invite'); if(inv) inv.click(); }, 0);
  }catch(err){
    cabinetStaffShowError(err&&err.message?err.message:'Не удалось добавить водителя. Попробуйте позже.');
  }finally{
    setBusy(false);
  }
}
