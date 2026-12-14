/* Функции из admin-profile.js (findAdminRecord, defaultPlatformAssetUrl, defaultPlatformStampUrl, defaultPlatformSignatureUrl …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-profile.js. */

function findAdminRecord(adminId) {
  return (state.admins || []).find(a => a.id === adminId) || null;
}

function defaultPlatformAssetUrl(path) {
  const origin = typeof location !== 'undefined' && location.origin ? location.origin : '';
  return origin ? `${origin}${path}` : path;
}

function defaultPlatformStampUrl() {
  return defaultPlatformAssetUrl(DEFAULT_PLATFORM_STAMP);
}

function defaultPlatformSignatureUrl() {
  return defaultPlatformAssetUrl(DEFAULT_PLATFORM_SIGNATURE);
}

function adminDocAssets(adminId, opts) {
  opts = opts || {};
  const adm = adminId ? findAdminRecord(adminId) : null;
  const adminStamp = adminDocImageOrNull(adm && adm.stampDataUrl);
  let signature = adminDocImageOrNull(adm && adm.signatureDataUrl);
  let stamp = adminStamp;
  if (!stamp && opts.platformStamp) stamp = defaultPlatformStampUrl();
  if (!signature && (opts.platformSignature || (adm && adm.id === 'admin-super'))) {
    signature = defaultPlatformSignatureUrl();
  }
  return { stamp, signature, admin: adm };
}

function currentAdminDocAssets(opts) {
  const id = currentAdmin && currentAdmin.id;
  return adminDocAssets(id, opts);
}

function adminDocSignMarksHtml(assets, opts) {
  if (!assets) return '';
  opts = opts || {};
  if (opts.blank) {
    return opts.lineFallback !== false ? '<div class="doc-sign-line"></div>' : '';
  }
  const stamp = assets.stamp;
  const signature = assets.signature;
  if (!stamp && !signature) {
    return opts.lineFallback !== false ? '<div class="doc-sign-line"></div>' : '';
  }
  const scan = opts.scan ? ' doc-sign-marks--scan' : '';
  let html = `<div class="doc-sign-marks${scan}">`;
  if (signature) {
    html += `<img class="doc-sign-signature" src="${esc(signature)}" alt="Подпись" />`;
  }
  if (stamp) {
    html += `<img class="doc-sign-stamp" src="${esc(stamp)}" alt="Печать" />`;
  }
  html += '</div>';
  return html;
}

function adminDocSignBlockHtml(leftTitle, rightTitle, leftName, rightName, assets) {
  assets = assets || (typeof currentAdminDocAssets === 'function' ? currentAdminDocAssets() : { stamp: null, signature: null });
  const marks = adminDocSignMarksHtml(assets);
  return `<div class="sign sign--with-marks">
    <div class="sign-col">
      <p class="sign-caption">${esc(leftTitle)}: _______________ / ${esc(leftName || '_______________')}</p>
    </div>
    <div class="sign-col sign-col--executor">
      <p class="sign-caption">${esc(rightTitle)}: _______________ / ${esc(rightName || '_______________')}</p>
      ${marks}
    </div>
  </div>`;
}

function saveAdminDocImage(adminId, key, dataUrl) {
  const adm = findAdminRecord(adminId);
  if (!adm) return false;
  const val = adminDocImageOrNull(dataUrl);
  if (val) adm[key] = val;
  else delete adm[key];
  if (typeof persist === 'function') persist();
  return true;
}

function adminProfilePhone(adm) {
  if (!adm) return '';
  const own = typeof formatPhone === 'function' ? formatPhone(adm.phone || '') : String(adm.phone || '').trim();
  if (own && typeof isValidRuMobilePhone === 'function' && isValidRuMobilePhone(own)) return own;
  if (adm.loginBy === 'phone' && typeof adminLoginPhone === 'function') {
    const alt = adminLoginPhone(adm);
    if (alt && typeof isValidRuMobilePhone === 'function' && isValidRuMobilePhone(alt)) return alt;
  }
  return '';
}

function adminSelfProfileIncomplete(adm) {
  adm = adm || (currentAdmin && findAdminRecord(currentAdmin.id));
  if (!adm) return false;
  const name = String(adm.name || '').trim();
  const phone = adminProfilePhone(adm);
  return name.length < 2 || !phone;
}

function propagateAdminNameChange(adm, name) {
  if (!adm || !name) return;
  const sp = typeof findSpaceById === 'function' ? findSpaceById(adm.spaceId) : null;
  if (sp && sp.adminId === adm.id) sp.adminName = name;
  (state.orders || []).forEach(o => {
    if (o.ownerAdminId === adm.id) o.ownerAdminName = name;
    if (o.createdByAdminId === adm.id) o.createdByAdminName = name;
    if (o.executorAdminId === adm.id) o.executorAdminName = name;
  });
  (state.shifts || []).forEach(s => {
    if (s.ownerAdminId === adm.id) s.ownerAdminName = name;
  });
  (state.adminPresence || []).forEach(p => {
    if (p.adminId === adm.id) p.adminName = name;
  });
}

function saveAdminSelfProfile(adminId, fields) {
  if (!currentAdmin || currentAdmin.id !== adminId) return { ok: false, error: 'Нет доступа' };
  const adm = findAdminRecord(adminId);
  if (!adm) return { ok: false, error: 'Профиль не найден' };
  const name = String(fields && fields.name || '').trim();
  const phoneRaw = String(fields && fields.phone || '').trim();
  if (name.length < 2) return { ok: false, error: 'Укажите ФИО (минимум 2 символа)' };
  if (name.length > 120) return { ok: false, error: 'Слишком длинное имя' };
  if (!phoneRaw) return { ok: false, error: 'Укажите номер телефона' };
  const phone = typeof formatPhone === 'function' ? formatPhone(phoneRaw) : phoneRaw;
  if (!phone || (typeof isValidRuMobilePhone === 'function' && !isValidRuMobilePhone(phone))) {
    return { ok: false, error: 'Укажите мобильный номер: +7 и 10 цифр, с 9 после кода страны' };
  }
  if (phone && (state.admins || []).some(a => {
    if (a.id === adminId || a.loginBy !== 'phone') return false;
    const other = typeof adminLoginPhone === 'function' ? adminLoginPhone(a) : formatPhone(a.phone || '');
    return other && other === phone;
  })) {
    return { ok: false, error: 'Этот телефон уже привязан к другому администратору' };
  }
  const oldName = String(adm.name || '').trim();
  adm.name = name;
  if (phone) adm.phone = phone;
  else delete adm.phone;
  currentAdmin.name = name;
  if (typeof saveAdminSession === 'function') saveAdminSession();
  if (typeof updateAdminChrome === 'function') updateAdminChrome();
  if (oldName !== name) propagateAdminNameChange(adm, name);
  if (typeof syncAdminAuthToDrivers === 'function') syncAdminAuthToDrivers(adm);
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('admin-profile');
  if (typeof persist === 'function') persist();
  return { ok: true };
}

function maybeOpenAdminProfileOnLogin(adm) {
  if (!adm || adm.isSuper || !adminSelfProfileIncomplete(adm)) return;
  const key = 'armada-admin-profile-nudge:' + adm.id;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch (_) {}
  setTimeout(() => {
    if (typeof openAdminProfile === 'function') openAdminProfile();
  }, 450);
}

function adminPersonalProfileLabel(){
  return (typeof isSuperAdmin==='function'&&isSuperAdmin())?'Профиль администратора':'Профиль логиста';
}
function syncAdminProfileNavLabels(){
  const lbl=adminPersonalProfileLabel();
  const nav=$('admin-profile');
  const h1=$('admin-profile-title')||document.querySelector('#admin-profile-screen h1');
  if(nav){
    let labelEl=nav.querySelector('.admin-nav-label');
    if(!labelEl){
      labelEl=document.createElement('span');
      labelEl.className='admin-nav-label';
      nav.appendChild(labelEl);
    }
    labelEl.textContent=lbl;
  }
  if(h1) h1.textContent=lbl;
}
