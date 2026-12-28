/* АРМАДА — просмотр кабинета роли супером (фаза 5.2) */
(function (g) {
  const api = g.armadaRolePreviewApi;
  const WRITE_SEL = 'button.primary, button.cabinet-theme-save, #cab-staff-save, #cabinet-theme-save, [data-armada-write]';

  function jwtPayload() {
    if (typeof decodeArmadaJwtPayload !== 'function' || typeof armadaApiRoleToken !== 'function') return null;
    const t = armadaApiRoleToken();
    if (!t) return null;
    return decodeArmadaJwtPayload(t);
  }

  function armadaRolePreviewActive() { const p = jwtPayload(); return !!(p && p.isImpersonation); }

  function armadaRolePreviewViewMode() { return armadaRolePreviewActive(); }

  function armadaRolePreviewJwtSessionOk() {
    try {
      if (!armadaRolePreviewActive()) return true;
      if (typeof currentAdmin === 'undefined' || !currentAdmin || !currentAdmin.id) return true;
      const p = jwtPayload();
      if (!p) return false;
      const actor = String(p.superActorId || p.adminId || '').trim();
      return actor === currentAdmin.id;
    } catch (_) {
      return true;
    }
  }

  function roleLabel(staffRole) {
    const r = String(staffRole || 'logist').toLowerCase();
    if (r === 'mechanic') return 'механик';
    if (r === 'medical') return 'медик';
    return 'логист';
  }

  function spaceName(spaceId) {
    const sid = String(spaceId || '');
    const sp = (typeof state !== 'undefined' && state && state.spaces || []).find(function (s) {
      return s && String(s.id) === sid;
    });
    return sp && sp.name ? sp.name : sid;
  }

  function applyWriteGuards() {
    if (!armadaRolePreviewViewMode()) return;
    const root = document.getElementById('admin');
    if (!root) return;
    root.classList.add('armada-role-preview-view');
    root.querySelectorAll(WRITE_SEL).forEach(function (btn) {
      if (!btn || btn.closest('#admin-super-cabinet-bar')) return;
      if (btn.dataset.rolePreviewLocked === '1') return;
      btn.dataset.rolePreviewLocked = '1';
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
    });
  }

  function clearWriteGuards() {
    const root = document.getElementById('admin');
    if (root) root.classList.remove('armada-role-preview-view');
    document.querySelectorAll('[data-role-preview-locked]').forEach(function (btn) {
      btn.disabled = false;
      btn.removeAttribute('aria-disabled');
      delete btn.dataset.rolePreviewLocked;
    });
  }

  function paintRolePreviewBanner() {
    const bar = document.getElementById('admin-super-cabinet-bar');
    if (!bar) return;
    // Вариант 1 (task-34): вне просмотра кабинета полосу рисует тёмный бар «Режим суперадмина»
    // (все кабинеты / выбранный кабинет). Сам просмотр роли остаётся прежним — с «Выйти из просмотра».
    if (!armadaRolePreviewActive() && typeof paintSuperModeBar === 'function' && typeof isSuperAdmin === 'function' && isSuperAdmin()) {
      paintSuperModeBar();
      return;
    }
    if (!armadaRolePreviewActive() && typeof superAdminCabinetViewActive === 'function' && !superAdminCabinetViewActive()) {
      bar.hidden = true;
      bar.innerHTML = '';
      if (typeof document !== 'undefined' && document.body) document.body.classList.remove('super-bar-on');
      if (typeof syncSuperBarMetrics === 'function') syncSuperBarMetrics();
      return;
    }
    if (armadaRolePreviewActive()) {
      const p = jwtPayload() || {};
      const sid = p.impersonateSpaceId || p.spaceId || (state && state.adminOwnerFilter) || '';
      const txt =
        'Просмотр: ' + roleLabel(p.staffRole) + ' · ' + spaceName(sid) + ' (сохранение отключено)';
      bar.hidden = false;
      bar.innerHTML =
        '<span class="admin-super-cabinet-bar-text">' +
        (typeof esc === 'function' ? esc(txt) : txt) +
        '</span>' +
        '<button type="button" class="admin-super-cabinet-bar-exit" id="armada-role-preview-exit">Выйти из просмотра</button>';
      const exitBtn = document.getElementById('armada-role-preview-exit');
      if (exitBtn) exitBtn.onclick = function () { void exitRolePreview(); };
      applyWriteGuards();
      if (typeof document !== 'undefined' && document.body) document.body.classList.add('super-bar-on');
      if (typeof syncSuperBarMetrics === 'function') syncSuperBarMetrics();
      return;
    }
    bar.hidden = true;
    bar.innerHTML = '';
  }

  async function startRolePreview(spaceId, staffRole) {
    if (!api || !apiBaseOk()) return false;
    if (typeof isSuperAdmin !== 'function' || !isSuperAdmin()) return false;
    const sid = String(spaceId || '').trim();
    if (!sid || sid === 'all' || sid === '_none') return false;
    api.rememberSuperJwt();
    const res = await api.impersonateRoleView(sid, staffRole || 'logist');
    if (!res.ok || !res.data || !res.data.token) return false;
    if (typeof setArmadaApiRoleToken === 'function') setArmadaApiRoleToken(res.data.token);
    if (typeof state !== 'undefined' && state) state.adminOwnerFilter = sid;
    if (typeof armadaSuperReloadForFilter === 'function') await armadaSuperReloadForFilter('role-preview');
    if (typeof updateAdminChrome === 'function') updateAdminChrome();
    if (typeof renderAdmin === 'function') renderAdmin();
    paintRolePreviewBanner();
    return true;
  }

  async function exitRolePreview() {
    if (!armadaRolePreviewActive()) {
      if (typeof exitSuperCabinetViewMode === 'function') exitSuperCabinetViewMode();
      return;
    }
    clearWriteGuards();
    let tok = '';
    if (api) {
      const res = await api.impersonateExit();
      if (res.ok && res.data && res.data.token) tok = res.data.token;
      api.clearSuperJwt();
    }
    if (!tok && api) tok = api.restoreSuperJwt();
    if (tok && typeof setArmadaApiRoleToken === 'function') setArmadaApiRoleToken(tok);
    if (typeof state !== 'undefined' && state) state.adminOwnerFilter = 'all';
    if (typeof armadaSuperReloadForFilter === 'function') await armadaSuperReloadForFilter('role-preview-exit');
    if (typeof updateAdminChrome === 'function') updateAdminChrome();
    if (typeof renderAdmin === 'function') renderAdmin();
    paintRolePreviewBanner();
  }

  function apiBaseOk() { return typeof API_BASE === 'string' && !!API_BASE; }

  function maybeStartPreviewForFilter(value) {
    const v = String(value || '').trim();
    if (!v || v === 'all' || v === '_none') {
      if (armadaRolePreviewActive()) void exitRolePreview();
      return;
    }
    if (typeof isSuperAdmin !== 'function' || !isSuperAdmin()) return;
    if (!apiBaseOk()) return;
    if (armadaRolePreviewActive()) {
      const p = jwtPayload();
      const cur = p && (p.impersonateSpaceId || p.spaceId);
      if (String(cur) === v) {
        paintRolePreviewBanner();
        return;
      }
    }
    void startRolePreview(v, 'logist');
  }

  function wireSuperCabinetPreview() {
    if (typeof applySuperAdminOwnerFilter !== 'function') return false;
    if (applySuperAdminOwnerFilter.__rolePreviewWrapped) return true;
    const orig = applySuperAdminOwnerFilter;
    function wrapped(value, onPick) {
      orig(value, onPick);
      maybeStartPreviewForFilter(value);
    }
    wrapped.__rolePreviewWrapped = true;
    g.applySuperAdminOwnerFilter = wrapped;
    return true;
  }

  function hookRenderAdmin() {
    const prev = g.__armadaAfterRenderAdmin;
    g.__armadaAfterRenderAdmin = function () {
      if (typeof prev === 'function') prev();
      paintRolePreviewBanner();
      applyWriteGuards();
    };
  }

  if (typeof armadaLateWrap === 'function') armadaLateWrap(wireSuperCabinetPreview);
  else wireSuperCabinetPreview();
  hookRenderAdmin();

  g.armadaRolePreviewActive = armadaRolePreviewActive;
  g.armadaRolePreviewViewMode = armadaRolePreviewViewMode;
  g.armadaRolePreviewJwtSessionOk = armadaRolePreviewJwtSessionOk;
  g.paintRolePreviewBanner = paintRolePreviewBanner;
  g.startRolePreview = startRolePreview;
  g.exitRolePreview = exitRolePreview;
})(typeof window !== 'undefined' ? window : globalThis);
