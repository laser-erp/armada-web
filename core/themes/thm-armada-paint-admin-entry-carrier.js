/* Функции из themes.js (armadaPaintAdminEntryCarrier, armadaApplyCabinetEntryLoginBranding, armadaRequestPortalCatalogOnce, armadaSyncEntryBranding …) — перенесено без изменений, фаза 7.4. Грузится ДО themes.js. */

function armadaPaintAdminEntryCarrier(space) {
  var slot = document.getElementById('admin-entry-brand-slot');
  var wm = document.querySelector('#admin-pin .auth-panel .armada-wordmark');
  if (!slot) return;
  if (!space || !space.name) {
    slot.innerHTML = '';
    slot.hidden = true;
    if (wm) wm.hidden = false;
    return;
  }
  var paint = Object.assign({}, space);
  if (
    paint.theme &&
    armadaShouldApplySpaceTheme('cabinet', paint.theme) &&
    paint.theme.logo
  ) {
    paint.portalLogo = paint.theme.logo;
  }
  if (paint.portalLogo && typeof carrierBrandHtml === 'function') {
    slot.innerHTML = carrierBrandHtml(String(space.name).trim(), paint);
    slot.hidden = false;
    if (wm) wm.hidden = true;
  } else {
    slot.innerHTML = '';
    slot.hidden = true;
    if (wm) wm.hidden = false;
  }
}

function armadaApplyCabinetEntryLoginBranding(space) {
  armadaApplyDefaultAppTheme();
  var root = document.documentElement;
  if (space && space.theme) {
    var accent = armadaPortalEntryAccent(space);
    var onBtn = armadaButtonContrastLabel(accent).onColor || '#FFFFFF';
    root.style.setProperty('--entry-accent', accent);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--on-accent', onBtn);
    root.style.setProperty('--link', accent);
  } else {
    try {
      root.style.removeProperty('--entry-accent');
    } catch (_) {}
  }
  armadaPaintAdminEntryCarrier(space);
  if (typeof applyEntrySkin === 'function') {
    try {
      applyEntrySkin('admin-login');
    } catch (_) {}
  }
}
function armadaRequestPortalCatalogOnce(pscope) {
  var key;
  try { key = JSON.stringify(pscope); } catch (_) { key = 'portal-scope'; }
  if (armadaPortalCatalogAsked[key]) return;
  var st = armadaPortalCatalogAsked[key] = { retried: false };
  function ask() {
    Promise.resolve(ensurePublicTransportCatalogFromApi(pscope)).catch(function () { return false; }).then(function (ok) {
      if (ok) {
        armadaSyncEntryBranding();
        return;
      }
      if (st.retried) return;
      st.retried = true;
      var timer = setTimeout(ask, ARMADA_PORTAL_CATALOG_RETRY_MS);
      if (timer && typeof timer.unref === 'function') timer.unref();
    });
  }
  ask();
}

function armadaSyncEntryBranding() {
  if (armadaParseThemeQuery()) {
    armadaApplyThemeFromUrl();
    return;
  }
  var ctx = armadaEntryContextKind();
  if (!ctx) {
    armadaApplyDefaultAppTheme();
    return;
  }
  var space = null;
  try {
    if (ctx === 'cabinet' && typeof findSpaceById === 'function') {
      var cabSid = null;
      try {
        if (typeof cabinetSettingsEffectiveSpaceId === 'function') cabSid = cabinetSettingsEffectiveSpaceId();
      } catch (_) {}
      if (!cabSid) {
        try {
          if (typeof catalogViewSpaceId === 'function') cabSid = catalogViewSpaceId();
        } catch (_) {}
      }
      if (!cabSid && typeof currentSpaceId === 'function') cabSid = currentSpaceId();
      if (cabSid) space = findSpaceById(cabSid);
      if (!space && cabSid && typeof armadaEnsureAdminSpaceInState === 'function') {
        space = armadaEnsureAdminSpaceInState();
      }
      // Вариант 1 (task-34): в режиме супера «Все кабинеты» бренд сайдбара — Армада (а не последний выбранный кабинет).
      if (
        typeof isSuperAdmin === 'function' &&
        isSuperAdmin() &&
        typeof state !== 'undefined' &&
        state &&
        (state.adminOwnerFilter || 'all') === 'all' &&
        typeof findArmadaSpaceForPicker === 'function'
      ) {
        var armSp = findArmadaSpaceForPicker();
        if (armSp) space = armSp;
      }
    } else if (ctx === 'owner' && typeof ownerDriverTrustedSpaceId === 'function' && typeof findSpaceById === 'function') {
      space = findSpaceById(ownerDriverTrustedSpaceId());
    } else if (ctx === 'driver' && typeof DRIVER !== 'undefined' && typeof spaceIdForDriverCompany === 'function') {
      var cid = typeof DRIVER_COMPANY_ID !== 'undefined' ? DRIVER_COMPANY_ID : null;
      var sid = spaceIdForDriverCompany(cid);
      if (sid && typeof findSpaceById === 'function') space = findSpaceById(sid);
    } else if (ctx === 'portal') {
      space = armadaResolvePortalCarrierSpace();
      if (
        (!space || !space.theme || !space.theme.logo) &&
        typeof getPortalScope === 'function' &&
        typeof ensurePublicTransportCatalogFromApi === 'function'
      ) {
        var pscope = getPortalScope();
        if (pscope && (pscope.portalSlug || pscope.spaceId || pscope.companyId)) {
          armadaRequestPortalCatalogOnce(pscope);
        }
      }
    }
  } catch (_) {}
  if (armadaIsEntryLoginVisible(ctx)) {
    if (ctx === 'portal') {
      if (!space) space = armadaResolvePortalCarrierSpace();
      armadaApplyPortalEntryLoginBranding(space);
    } else if (ctx === 'cabinet') {
      if (!space) {
        try {
          var cabSid2 = null;
          if (typeof cabinetSettingsEffectiveSpaceId === 'function') cabSid2 = cabinetSettingsEffectiveSpaceId();
          if (!cabSid2 && typeof catalogViewSpaceId === 'function') cabSid2 = catalogViewSpaceId();
          if (!cabSid2 && typeof currentSpaceId === 'function') cabSid2 = currentSpaceId();
          if (cabSid2 && typeof findSpaceById === 'function') space = findSpaceById(cabSid2);
        } catch (_) {}
      }
      armadaApplyCabinetEntryLoginBranding(space);
    } else {
      armadaApplyDedicatedEntryLoginBranding(ctx);
    }
    return;
  }
  if (!space && window.__armadaThemeFromCache) return; // кабинет не загружен, тема кабинета из кэша — не сбрасывать (мелькание, 18.11)
  if (!space || !space.theme) {
    armadaApplyDefaultAppTheme();
    if (space) {
      armadaPaintAdminSidebarBrand(space);
      if (ctx === 'driver') armadaPaintDriverBrand(space);
      if (ctx === 'portal') armadaPaintPortalBrand(space);
    }
    return;
  }
  armadaApplySpaceThemeForSpace(space, ctx === 'owner' ? 'owner' : ctx);
}

function armadaContrastLabel(accent, surface) {
  var surf = surface || '#FFFFFF';
  var c = contrast(accent, surf);
  if (c >= 4.5) return { ok: true, text: 'читается' };
  if (c >= 3) return { ok: false, text: 'слабовато' };
  return { ok: false, text: 'плохо читается' };
}

/** Контраст текста на акцентной кнопке (как armadaOnColor в UI). */
function armadaButtonContrastLabel(accent) {
  var acc = String(accent || '#E01F26').trim();
  if (!/^#[0-9A-F]{6}$/i.test(acc)) acc = '#E01F26';
  var on = onColor(acc);
  var cOn = contrast(on, acc);
  if (cOn >= 4.5) return { ok: true, text: 'читается', onColor: on };
  var cW = contrast('#FFFFFF', acc);
  var cD = contrast('#17181B', acc);
  if (cW >= 4.5 || cD >= 4.5) {
    return { ok: true, text: 'читается', onColor: cW >= cD ? '#FFFFFF' : '#17181B' };
  }
  if (Math.max(cW, cD) >= 3) return { ok: false, text: 'слабовато', onColor: on };
  return { ok: false, text: 'плохо читается', onColor: on };
}

function mixHex(a, b, t) {
  var pa = parseInt(String(a || '#000000').replace('#', ''), 16);
  var pb = parseInt(String(b || '#ffffff').replace('#', ''), 16);
  var ar = (pa >> 16) & 255;
  var ag = (pa >> 8) & 255;
  var ab = pa & 255;
  var br = (pb >> 16) & 255;
  var bg = (pb >> 8) & 255;
  var bb = pb & 255;
  var u = Math.max(0, Math.min(1, Number(t) || 0));
  var r = Math.round(ar + (br - ar) * u);
  var g = Math.round(ag + (bg - ag) * u);
  var bl = Math.round(ab + (bb - ab) * u);
  return (
    '#' +
    [r, g, bl]
      .map(function (x) {
        return ('0' + x.toString(16)).slice(-2);
      })
      .join('')
      .toUpperCase()
  );
}
