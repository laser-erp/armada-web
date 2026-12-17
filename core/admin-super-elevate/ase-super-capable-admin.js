/* Функции из admin-super-elevate.js (superCapableAdmin, armadaJwtSuperElevated, armadaApiSuperElevate, armadaApiSuperDeElevate …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-super-elevate.js. */
function superCapableAdmin() {
  try {
    if (typeof currentAdmin !== 'undefined' && currentAdmin && currentAdmin.id === 'admin-super') {
      return true;
    }
    const loc =
      typeof currentAdmin !== 'undefined' &&
      currentAdmin &&
      currentAdmin.id &&
      typeof state !== 'undefined' &&
      state
        ? (state.admins || []).find((a) => a && a.id === currentAdmin.id)
        : null;
    if (loc && (loc.id === 'admin-super' || loc.superCapable)) return true;
  } catch (_) {}
  if (typeof API_BASE !== 'string' || !API_BASE) {
    return typeof isSuperAdmin === 'function' && !!(currentAdmin && currentAdmin.isSuper);
  }
  const pr = typeof armadaVerifiedAdminJwtPrincipal === 'function' ? armadaVerifiedAdminJwtPrincipal() : null;
  if (pr && pr.superCapable) return true;
  try {
    const rawTok = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
    if (!rawTok) return false;
    const pl = decodeArmadaJwtPayload(rawTok);
    if (pl && pl.superCapable) return true;
    if (pl && pl.adminId === 'admin-super' && pl.superCapable === undefined) return true;
  } catch (_) {
    return false;
  }
  return false;
}

function armadaJwtSuperElevated(pl) {
  if (!pl || String(pl.role || '').trim() !== 'admin' || !pl.isSuper) return false;
  const until = Number(pl.superUntil || 0);
  const now = Math.floor(Date.now() / 1000);
  if (until > 0) return until > now;
  if (pl.superCapable === undefined) return true;
  return false;
}

async function armadaApiSuperElevate(pin) {
  const base = typeof API_BASE === 'string' ? API_BASE.replace(/\/$/, '') : '';
  if (!base) return { ok: false, error: 'no_api' };
  const token = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
  const r = await fetch(`${base}/auth/super-elevate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ pin: String(pin || '').trim() }),
  });
  let data = null;
  try {
    data = await r.json();
  } catch (_) {
    data = null;
  }
  // №182: 401 invalid_pin — неверный PIN; любой другой 401 — истёк срок входа (проверка токена)
  if (r.status === 401) return data && data.error === 'invalid_pin' ? { ok: false, invalidPin: true } : { ok: false, sessionExpired: true };
  if (r.status === 403) return { ok: false, forbidden: true };
  if (r.status === 429) return { ok: false, rateLimited: true };
  if (!r.ok) return { ok: false, status: r.status };
  if (data && data.token) {
    if (typeof setArmadaApiRoleToken === 'function') setArmadaApiRoleToken(data.token);
  }
  return { ok: true, data };
}

async function armadaApiSuperDeElevate() {
  const base = typeof API_BASE === 'string' ? API_BASE.replace(/\/$/, '') : '';
  if (!base) return { ok: false };
  const token = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
  const r = await fetch(`${base}/auth/super-de-elevate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  let data = null;
  try {
    data = await r.json();
  } catch (_) {
    data = null;
  }
  if (!r.ok) return { ok: false, status: r.status };
  if (data && data.token && typeof setArmadaApiRoleToken === 'function') {
    setArmadaApiRoleToken(data.token);
  }
  return { ok: true, data };
}

function adminSuperElevateUiAllowed() {
  if (typeof superCapableAdmin !== 'function' || !superCapableAdmin()) return false;
  if (typeof currentAdminStaffRole === 'function') {
    const sr = currentAdminStaffRole();
    if (sr === 'mechanic' || sr === 'medical') return false;
  }
  return true;
}

function syncAdminSuperElevateChrome() {
  const btn = $('admin-super-elevate-btn');
  if (!btn) return;
  const show = adminSuperElevateUiAllowed();
  btn.hidden = !show;
  const elevated = typeof isSuperAdmin === 'function' && isSuperAdmin();
  btn.classList.toggle('is-elevated', elevated);
  // Вариант 1 (task-34): раздел «Супер-админ» и группа «Кабинет» в сайдбаре — только в режиме супера.
  try {
    if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('super-elevated', elevated);
    const gc = typeof document !== 'undefined' ? document.getElementById('admin-nav-group-cabinet') : null;
    const gs = typeof document !== 'undefined' ? document.getElementById('admin-nav-group-super') : null;
    if (gc) gc.hidden = !elevated;
    if (gs) gs.hidden = !elevated;
  } catch (_) {}
  const label = elevated ? 'Выйти из суперадмина' : 'Войти в суперадмина';
  btn.title = label;
  btn.setAttribute('aria-label', elevated ? 'Суперадмин: выйти' : 'Суперадмин: войти');
  btn.setAttribute('aria-pressed', elevated ? 'true' : 'false');
  const lbl = btn.querySelector('.admin-super-elevate-label');
  if (lbl) lbl.textContent = elevated ? 'Суперадмин · выход' : 'Суперадмин';
}

async function adminSuperElevateAlert(message, title) {
  if (typeof armadaAlert === 'function') {
    await armadaAlert({ title: title || 'Суперадмин', message: String(message || '') });
    return;
  }
  alert(message);
}

function openSuperAdminCabinetAfterElevate() {
  if (state) state.adminOwnerFilter = 'all';
  if (typeof paintAdminOwnerFilters === 'function') paintAdminOwnerFilters();
  if (typeof updateAdminChrome === 'function') updateAdminChrome();
  if (typeof renderAdmin === 'function') renderAdmin();
  // 17.12 P0: после входа в супер-режим «Все кабинеты» грузим штатным super-merge (/admin/super/hub),
  // а не через сырой payload entity-ответов (он затирал state.spaces/компании — инцидент staging 01:06).
  if (typeof armadaSuperReloadForFilter === 'function') {
    void armadaSuperReloadForFilter('super-elevate').then(() => {
      if (typeof updateAdminChrome === 'function') updateAdminChrome();
      if (typeof renderAdmin === 'function') renderAdmin();
    }).catch(() => {});
  }
  const top = $('admin-topbar-cabinet');
  if (top && !top.hidden) {
    const trig = top.querySelector('.super-cabinet-picker-trigger');
    if (trig && typeof trig.focus === 'function') trig.focus();
  }
}
