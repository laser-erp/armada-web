/* Функции из admin-profile.js (renderAdminProfile, __armadaOpenAdminProfileForQa, openAdminProfile) — перенесено без изменений, фаза 7.4. Грузится ДО admin-profile.js. */
function renderAdminProfile() {
  const host = $('admin-profile-form');
  if (!host || !currentAdmin) return;
  const adm = findAdminRecord(currentAdmin.id) || currentAdmin;
  const stamp = adminDocImageOrNull(adm.stampDataUrl);
  const signature = adminDocImageOrNull(adm.signatureDataUrl);
  const phone = adminProfilePhone(adm);
  const loginHint = adm.loginBy === 'phone'
    ? 'Вход: телефон + PIN.'
    : 'Вход: ИНН организации + PIN.';
  const incomplete = adminSelfProfileIncomplete(adm);
  const roleWord = typeof isSuperAdmin === 'function' && isSuperAdmin() ? 'администратора' : 'логиста';
  const konturHtml = typeof epdKonturConnectCardHtml === 'function' ? epdKonturConnectCardHtml() : '';
  const epdSignHtml = typeof epdSignCardHtml === 'function'
    ? epdSignCardHtml('carrier', { extra: '<p class="hint">ПЭП водителя (T3/T4) — в приложении «Водитель» → Профиль.</p>' })
    : '';
  host.innerHTML = `
    <section class="adm-profile-section adm-profile-section--data admin-profile-card">
      ${incomplete ? '<div class="admin-profile-alert" id="adm-profile-alert">Заполните ФИО и телефон — для связи, документов и входа по телефону (если включит администратор).</div>' : ''}
      <h2 class="adm-profile-subtitle form-section-title">Мои данные</h2>
      <p class="cat-panel-hint adm-profile-section-hint">Личные данные ${roleWord} — не путать с «Профилем компании» в Настройках кабинета (ИНН, банк, парк).</p>
      <div class="admin-profile-fields">
        <label for="adm-profile-name">ФИО</label>
        <input id="adm-profile-name" type="text" autocomplete="name" placeholder="Иванов Иван Иванович" value="${esc(adm.name || '')}" />
        <label for="adm-profile-phone">Телефон</label>
        <input id="adm-profile-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 999 000-00-00" value="${esc(phone)}" />
        <p class="hint">${esc(loginHint)} Способ входа меняет супер-админ в «Активность».</p>
        <button type="button" class="primary" id="adm-profile-save">Сохранить</button>
        <div class="toast-ok" id="adm-profile-ok" style="display:none"></div>
        <div class="hint err" id="adm-profile-err" style="display:none"></div>
      </div>
    </section>
    ${konturHtml ? `<div class="adm-profile-section adm-profile-section--kontur">${konturHtml}</div>` : ''}
    <section class="adm-profile-section adm-profile-section--sign admin-profile-card">
      <h2 class="adm-profile-subtitle form-section-title">Печать и подпись</h2>
      <p class="cat-panel-hint adm-profile-section-hint">Подставляются при печати писем и документов от вашего имени. PNG или JPG, до ${ADMIN_DOC_IMAGE_MAX_KB} КБ каждый файл.</p>
      ${epdSignHtml}
      <div class="admin-profile-grid">
        ${docPhotoUploadRow('Печать организации', stamp, 'id="adm-profile-stamp"', 'id="adm-profile-stamp-clear"')}
        ${docPhotoUploadRow('Подпись', signature, 'id="adm-profile-signature"', 'id="adm-profile-signature-clear"')}
      </div>
      <p class="hint"><strong>Печать</strong> — бланк с пустым местом для подписи в оригинале. <strong>PDF</strong> — готовый документ с печатью и подписью (как на скане). Файлы ниже используются для PDF.</p>
      <div class="admin-profile-preview">
        <p class="meta">Как будет выглядеть в PDF</p>
        <div class="admin-profile-sample">${adminDocSignMarksHtml(adminDocAssets(currentAdmin.id, { platformStamp: true, platformSignature: true }), { scan: true })}</div>
      </div>
    </section>`;

  const saveBtn = $('adm-profile-save');
  if (saveBtn) {
    saveBtn.onclick = () => {
      const err = $('adm-profile-err');
      const ok = $('adm-profile-ok');
      if (err) { err.style.display = 'none'; err.textContent = ''; }
      if (ok) ok.style.display = 'none';
      const result = saveAdminSelfProfile(currentAdmin.id, {
        name: ($('adm-profile-name') || {}).value,
        phone: ($('adm-profile-phone') || {}).value
      });
      if (!result.ok) {
        if (err) { err.textContent = result.error || 'Не удалось сохранить'; err.style.display = 'block'; }
        return;
      }
      if (ok) { ok.textContent = 'Данные сохранены'; ok.style.display = 'block'; }
      renderAdminProfile();
    };
  }

  bindDocPhotoInput($('adm-profile-stamp'), src => {
    saveAdminDocImage(currentAdmin.id, 'stampDataUrl', src);
    renderAdminProfile();
  }, ADMIN_DOC_IMAGE_MAX_KB);
  bindDocPhotoInput($('adm-profile-signature'), src => {
    saveAdminDocImage(currentAdmin.id, 'signatureDataUrl', src);
    renderAdminProfile();
  }, ADMIN_DOC_IMAGE_MAX_KB);
  const stampClear = $('adm-profile-stamp-clear');
  if (stampClear) {
    stampClear.onclick = () => {
      saveAdminDocImage(currentAdmin.id, 'stampDataUrl', null);
      renderAdminProfile();
    };
  }
  const sigClear = $('adm-profile-signature-clear');
  if (sigClear) {
    sigClear.onclick = () => {
      saveAdminDocImage(currentAdmin.id, 'signatureDataUrl', null);
      renderAdminProfile();
    };
  }
  if (typeof wireEpdSignCard === 'function') wireEpdSignCard(host);
  if (typeof wireEpdKonturConnect === 'function') wireEpdKonturConnect(host);
  if (typeof mountRecoveryEmailBlock === 'function') mountRecoveryEmailBlock(host);
  if (typeof finishAdminNavPerf === 'function') finishAdminNavPerf();
}

function __armadaOpenAdminProfileForQa() {
  if (typeof openAdminProfile === 'function') openAdminProfile();
}

function openAdminProfile() {
  if (!currentAdmin) {
    if (typeof fillAdminLoginSelect === 'function') fillAdminLoginSelect();
    show('admin-pin');
    return;
  }
  syncAdminProfileNavLabels();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b => {
    b.classList.toggle('on', b.dataset.nav === 'profile');
  });
  const paintProfile=()=>{
    renderAdminProfile();
    const back = $('profile-back');
    if (back) back.onclick = () => {
      if (typeof cabinetSettingsOpenProfile !== 'undefined' && cabinetSettingsOpenProfile) {
        cabinetSettingsOpenProfile = false;
        if (typeof openCabinetSettings === 'function') openCabinetSettings('staff');
        return;
      }
      show('admin');
      renderAdmin();
    };
    show('admin-profile-screen');
    if(typeof cabinetFramePaintProfile==='function') cabinetFramePaintProfile();
  };
  const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
  if(sid && typeof fetchEpdSpaceFromApi==='function' && typeof setEpdSpaceRecord==='function'){
    fetchEpdSpaceFromApi(sid).then(epd=>{
      if(epd) setEpdSpaceRecord(sid, epd);
      paintProfile();
    }).catch(()=>paintProfile());
  } else paintProfile();
}
