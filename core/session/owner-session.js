/* АРМАДА core/session — вход частника (/o). */
/* Вход собственника-водителя (/o/) — отдельно от auth.js (логист) и driver.js (наёмный). */
const OWNER_SESSION_FLAG_KEY = 'armada_owner_driver_session_v1';

function ownerLoginPhoneEl() {
  return $('owner-login-phone');
}

function ownerLoginShowErr(msg) {
  const err = $('owner-login-error');
  if (err) err.textContent = msg || '';
}

function markOwnerDriverSession() {
  try {
    sessionStorage.setItem(OWNER_SESSION_FLAG_KEY, '1');
  } catch (_) {}
}

function clearOwnerDriverSessionFlag() {
  try {
    sessionStorage.removeItem(OWNER_SESSION_FLAG_KEY);
  } catch (_) {}
}

function isOwnerDriverApiSession() {
  return typeof armadaApiTokenRole === 'function' && armadaApiTokenRole() === 'owner_driver';
}

function openOwnerLogin() {
  if (typeof show === 'function') show('owner-login');
  try {
    if (typeof applyEntrySkin === 'function') applyEntrySkin('owner-login');
  } catch (_) {}
  ownerLoginShowErr('');
  const phone = ownerLoginPhoneEl();
  if (phone) phone.value = '';
  const pin = $('owner-login-pin');
  if (pin) pin.value = '';
  const okBtn = $('owner-login-ok');
  if (okBtn) okBtn.disabled = false;
  setTimeout(() => {
    if (phone && phone.focus) phone.focus();
  }, 50);
}

async function loginOwnerDriver() {
  if (typeof armadaDeferUntilBoot === 'function' && armadaDeferUntilBoot('owner', loginOwnerDriver, ownerLoginShowErr)) return;
  ownerLoginShowErr('');
  const phone = formatPhone((ownerLoginPhoneEl() && ownerLoginPhoneEl().value) || '');
  const pin = String(($('owner-login-pin') && $('owner-login-pin').value) || '').trim();
  if (!phone) {
    ownerLoginShowErr('Введите телефон');
    return;
  }
  if (!pin || pin.length < 4) {
    ownerLoginShowErr('Введите PIN (от 4 цифр)');
    return;
  }
  if (navigator.onLine !== false && typeof armadaApiVerifyOwnerDriver === 'function' && API_BASE) {
    const verified = await armadaApiVerifyOwnerDriver(phone, pin);
    if (verified && verified.token) {
      markOwnerDriverSession();
      if (typeof applyOwnerDriverJwtToDriverSession === 'function') applyOwnerDriverJwtToDriverSession();
      const fromApi =
        verified.driver && typeof verified.driver === 'object'
          ? { ...verified.driver, accountKind: 'owner_driver' }
          : null;
      const rec =
        fromApi ||
        (typeof ownerDriverSessionRecord === 'function' ? ownerDriverSessionRecord() : null) ||
        (typeof ownerDriverRecordFromJwtClaims === 'function' ? ownerDriverRecordFromJwtClaims() : null);
      if (rec && typeof enterAsDriver === 'function') {
        void enterAsDriver({ ...rec, accountKind: 'owner_driver' });
        return;
      }
    }
    if (verified && verified.__verifyFail) {
      if (verified.error === 'wrong_pin' || verified.error === 'phone_not_found') {
        ownerLoginShowErr('Неверный телефон или PIN');
        return;
      }
      ownerLoginShowErr('Вход недоступен. Попробуйте позже.');
      return;
    }
  }
  const list = (typeof findDriversByPhone === 'function' ? findDriversByPhone(phone) : []).filter(
    (d) => String(d.accountKind || '') === 'owner_driver'
  );
  if (!list.length) {
    ownerLoginShowErr('Учётка частного перевозчика не найдена. Вход только через /o/ после регистрации.');
    return;
  }
  const matched = list.filter((d) => typeof resolveDriverPin === 'function' && resolveDriverPin(d) === pin);
  if (!matched.length) {
    ownerLoginShowErr('Неверный PIN');
    return;
  }
  if (matched.length > 1) {
    ownerLoginShowErr('Несколько профилей — обратитесь в поддержку');
    return;
  }
  markOwnerDriverSession();
  if (typeof enterAsDriver === 'function') enterAsDriver(matched[0]);
}

function restoreOwnerDriverSession() {
  if (!isOwnerDriverApiSession()) return false;
  try {
    if (sessionStorage.getItem(OWNER_SESSION_FLAG_KEY) !== '1') return false;
  } catch (_) {
    return false;
  }
  if (typeof applyOwnerDriverJwtToDriverSession === 'function') applyOwnerDriverJwtToDriverSession();
  // 14.12 БАГИ №218: сразу после регистрации локальной записи ещё нет — берём данные из JWT (как во входе по PIN),
  // иначе кабинет не открывался сам и человек видел экран входа.
  const rec =
    (typeof ownerDriverSessionRecord === 'function' ? ownerDriverSessionRecord() : null)
    || (typeof ownerDriverRecordFromJwtClaims === 'function' ? ownerDriverRecordFromJwtClaims() : null);
  if (!rec) {
    clearOwnerDriverSessionFlag();
    return false;
  }
  if (typeof enterAsDriver === 'function') {
    void enterAsDriver({ ...rec, accountKind: 'owner_driver' });
    return true;
  }
  clearOwnerDriverSessionFlag();
  return false;
}

/** №174 (03.11): раньше — в owner-auth.js (не выполнялся: дубль OWNER_SESSION_FLAG_KEY). /o/ без admin-auth.js — те же имена, что ждёт app.js. */
function isSuperAdmin() {
  return !!(typeof currentAdmin !== 'undefined' && currentAdmin && currentAdmin.isSuper);
}
function superAdminCabinetViewActive() {
  if (!isSuperAdmin()) return false;
  const f = (typeof state !== 'undefined' && state && state.adminOwnerFilter) || 'all';
  return f !== 'all' && f !== '_none';
}
function adminSuperUiActive() {
  return isSuperAdmin() && !superAdminCabinetViewActive();
}

function wireOwnerLoginHandlers() {
  const back = $('owner-login-back');
  if (back && typeof backFromEntryLogin === 'function') {
    back.onclick = () => backFromEntryLogin();
  }
  const ok = $('owner-login-ok');
  if (ok) ok.onclick = () => loginOwnerDriver();
  const pin = $('owner-login-pin');
  if (pin) {
    pin.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loginOwnerDriver();
      }
    };
  }
}
