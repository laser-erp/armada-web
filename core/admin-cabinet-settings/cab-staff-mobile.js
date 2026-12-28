/* «Сотрудники» на телефоне: одна кнопка «+ Сотрудник», форма с ролью, компактный список.
   Вызывается из renderCabinetSettingsStaff() только при max-width:799px; десктоп не меняется. */
function cabinetStaffIsMobile(){
  try{
    if(typeof isMobile==='function') return isMobile();
    return !!(window.matchMedia&&window.matchMedia('(max-width:799px)').matches);
  }catch(_){ return false; }
}

function renderCabinetSettingsStaffMobile(form){
  if(!form) return;
  cabinetStaffEnsureStyles();
  const sid=cabinetStaffEffectiveSpaceId();
  const list=cabinetStaffAdminsForSpace(sid);
  const owner=typeof findSpaceById==='function'&&sid?(findSpaceById(sid)||{}).adminId:null;
  const isHead=!!(owner&&currentAdmin&&currentAdmin.id===owner);
  const isSuper=typeof isSuperAdmin==='function'&&isSuperAdmin();
  const canAdd=typeof canAccessCabinetSettingsHub==='function'&&canAccessCabinetSettingsHub()&&(isHead||isSuper);
  const showForm=canAdd&&cabinetStaffAddFormOpen;
  const people=typeof cabinetStaffPeople==='function'?cabinetStaffPeople(sid,list,owner):[];
  const noPinCount=people.filter(p=>p&&p.noPin).length;
  form.innerHTML=`
    <div class="cab-staff-mobile-actions">
      ${canAdd&&!showForm?'<button type="button" class="primary" id="cab-add-staff">+ Сотрудник</button>':''}
    </div>
    ${canAdd?'<p class="cab-staff-mobile-hint">Роль выбирается в форме: Водитель · Логист · Механик · Медик · Бухгалтер</p>':''}
    ${showForm?`<section class="cab-card cab-card--form">${cabinetStaffMobileFormHtml()}</section>`:''}
    <section class="cab-card cab-card--staff-mobile">
      <div class="cab-staff-mobile-head">
        <span class="cab-staff-mobile-label">В кабинете · вход по логину и PIN</span>
        <button type="button" class="cab-staff-mobile-profile" id="cab-my-profile-card">Мой профиль логиста</button>
      </div>
      <div class="cab-card-body">
        ${!canAdd?'<p class="hint cab-staff-mobile-hint">Сотрудников заводит руководитель кабинета.</p>':''}
        ${cabinetStaffTableHtml(sid,list,owner)}
      </div>
      ${noPinCount?`<div class="cab-card-foot"><span class="cab-foot-note">Без PIN — нажмите «Пригласить».</span></div>`:''}
    </section>
  `;
  wireCabinetStaffTable(form);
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
  if(saveBtn) saveBtn.onclick=()=>{
    const roleEl=$('cab-staff-role');
    const role=roleEl?String(roleEl.value||''):'logist';
    if(role==='driver'){
      if(typeof cabinetStaffSubmitDriverMobile==='function') cabinetStaffSubmitDriverMobile();
    }else if(typeof cabinetSubmitStaffMemberForm==='function'){
      cabinetSubmitStaffMemberForm();
    }
  };
  if(typeof cabinetStaffMobileWireForm==='function') cabinetStaffMobileWireForm(form);
  const openMyProfile=()=>{
    cabinetSettingsOpenProfile=true;
    if(typeof openAdminProfile==='function') openAdminProfile();
  };
  const profCard=$('cab-my-profile-card'); if(profCard) profCard.onclick=openMyProfile;
}
