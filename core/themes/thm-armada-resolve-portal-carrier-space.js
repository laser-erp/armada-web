/* Функции из themes.js (armadaResolvePortalCarrierSpace, armadaEntryContextKind, armadaShouldApplySpaceTheme, armadaApplySpaceThemeForSpace …) — перенесено без изменений, фаза 7.4. Грузится ДО themes.js. */

function armadaResolvePortalCarrierSpace() {
  if (typeof findSpaceById !== 'function' || typeof findSpaceByPortalSlug !== 'function') return null;
  try {
    var fromUrl = typeof readPortalScopeFromUrl === 'function' ? readPortalScopeFromUrl() : null;
    if (fromUrl) {
      if (fromUrl.spaceId) return findSpaceById(fromUrl.spaceId);
      if (fromUrl.portalSlug) return findSpaceByPortalSlug(fromUrl.portalSlug);
      if (fromUrl.companyId && typeof findCompanyById === 'function') {
        var coUrl = findCompanyById(fromUrl.companyId);
        if (coUrl && coUrl.spaceId) return findSpaceById(coUrl.spaceId);
      }
    }
    var scope = typeof getPortalScope === 'function' ? getPortalScope() : null;
    if (scope) {
      if (scope.spaceId) return findSpaceById(scope.spaceId);
      if (scope.portalSlug) return findSpaceByPortalSlug(scope.portalSlug);
    }
    var path = String((location.pathname || '').toLowerCase());
    var slugM = path.match(/\/z\/([a-z0-9][a-z0-9_-]{2,31})\/?/i);
    if (slugM) return findSpaceByPortalSlug(slugM[1].toLowerCase());
    if (typeof currentCustomer !== 'undefined' && currentCustomer) {
      if (currentCustomer.spaceId) return findSpaceById(currentCustomer.spaceId);
      if (currentCustomer.companyId && typeof findCompanyById === 'function') {
        var co = findCompanyById(currentCustomer.companyId);
        if (co && co.spaceId) return findSpaceById(co.spaceId);
      }
    }
  } catch (_) {}
  return null;
}

function armadaEntryContextKind() {
  try {
    var p = String((location.pathname || '').toLowerCase());
    if (/\/(a)(\/|$)/.test(p)) return 'cabinet';
    if (/\/(o)(\/|$)/.test(p)) return 'owner';
    if (/\/(v)(\/|$)/.test(p)) return 'driver';
    if (/\/(z)(\/|$)/.test(p)) return 'portal';
  } catch (_) {}
  return null;
}

function armadaShouldApplySpaceTheme(context, themeCfg) {
  var cfg = normalizeSpaceThemeConfig(themeCfg);
  if (!cfg) return false;
  var a = cfg.applyTo || {};
  if (context === 'cabinet' || context === 'owner') return !!a.cabinet;
  if (context === 'driver') return !!a.driver;
  if (context === 'portal') return !!a.portal;
  return false;
}

function armadaApplySpaceThemeForSpace(space, context) {
  if (!space || !context) return;
  var applyCtx = context === 'owner' ? 'cabinet' : context;
  if (!armadaShouldApplySpaceTheme(applyCtx, space.theme)) {
    armadaApplyDefaultAppTheme();
    armadaPaintAdminSidebarBrand(space);
    if (context === 'driver') armadaPaintDriverBrand(space);
    if (context === 'portal') armadaPaintPortalBrand(space);
    return;
  }
  var resolved = armadaResolvedThemeTokens(space.theme, context === 'driver' ? 'driver' : 'cabinet');
  if (!resolved) return;
  applyArmadaTheme(resolved.preset);
  armadaApplyDensity(resolved.density);
  armadaWriteEntryThemeCache(resolved.preset, resolved.density);
  /* Тема пространства выбрана в «Оформлении» → кабинеты следуют ей (не форс-зелёный).
     Без темы / при выключенном «Кабинет логиста» armadaApplyDefaultAppTheme() снимает атрибут. */
  document.documentElement.setAttribute('data-armada-space-id', space.id || '');
  document.documentElement.setAttribute('data-armada-theme-source', 'space');
  if (context === 'cabinet' || context === 'owner') armadaPaintAdminSidebarBrand(space);
  if (context === 'driver') armadaPaintDriverBrand(space);
  if (context === 'portal') armadaPaintPortalBrand(space);
  if (typeof armadaApplyThemeLogos === 'function') armadaApplyThemeLogos();
  return resolved;
}

function armadaEntryLoginScreenIdForCtx(ctx) {
  if (ctx === 'cabinet') return 'admin-pin';
  if (ctx === 'driver') return 'driver-login';
  if (ctx === 'owner') return 'owner-login';
  if (ctx === 'portal') return 'customer-login';
  return null;
}

function armadaIsEntryLoginVisible(ctx) {
  if (!ctx) return false;
  if (ctx === 'portal') {
    var portal = document.getElementById('customer-portal');
    if (portal && portal.classList.contains('show')) return false;
  }
  if (ctx === 'cabinet') {
    var cab = document.getElementById('admin');
    if (cab && cab.classList.contains('show')) return false;
    // 15.12: админ уже вошёл, а открыт подэкран (настройки/оформление/профиль), где у #admin нет .show,
    // а data-armada-entry ещё «admin-pin» → это НЕ экран входа. Иначе обновление состояния (sync) сбрасывало
    // тему кабинета на дефолтную «Светлую» (красный акцент) — «оформление само меняется».
    if (typeof currentAdmin !== 'undefined' && currentAdmin && currentAdmin.id) return false;
  }
  if (ctx === 'driver') {
    var drv = document.getElementById('driver');
    if (drv && drv.classList.contains('show')) return false;
  }
  if (ctx === 'owner') {
    var own = document.getElementById('driver');
    if (own && own.classList.contains('show')) return false;
  }
  var sid = armadaEntryLoginScreenIdForCtx(ctx);
  if (!sid) return false;
  var el = document.getElementById(sid);
  if (el && el.classList.contains('show')) return true;
  return document.documentElement.getAttribute('data-armada-entry') === sid;
}

function armadaPortalEntryAccent(space) {
  var def = '#1E5AA8';
  if (!space || !space.theme) return def;
  var cfg = normalizeSpaceThemeConfig(space.theme);
  if (!cfg || !cfg.accent) return def;
  var chk = armadaButtonContrastLabel(cfg.accent);
  return chk.ok ? cfg.accent : def;
}

function armadaPaintCustomerAuthPanelCarrier(space) {
  var slot = document.getElementById('customer-entry-brand-slot');
  var wm = document.querySelector('#customer-login .auth-panel .armada-wordmark');
  if (!slot || typeof carrierBrandHtml !== 'function') return;
  var label = '';
  var sp = space;
  if (!sp && typeof portalScopeCarrierSpace === 'function') sp = portalScopeCarrierSpace();
  if (sp && sp.name) label = String(sp.name).trim();
  else if (typeof portalScopeCarrierLabel === 'function') label = String(portalScopeCarrierLabel() || '').trim();
  if (!label) {
    slot.innerHTML = '';
    slot.hidden = true;
    if (wm) wm.hidden = false;
    return;
  }
  var paint = sp ? Object.assign({}, sp) : null;
  if (paint && paint.theme && armadaShouldApplySpaceTheme('portal', paint.theme) && paint.theme.logo) {
    paint.portalLogo = paint.theme.logo;
  }
  if (paint && paint.portalLogo) {
    slot.innerHTML = carrierBrandHtml(label, paint);
    slot.hidden = false;
    if (wm) wm.hidden = true;
  } else {
    slot.innerHTML = '';
    slot.hidden = true;
    if (wm) wm.hidden = false;
  }
}

function armadaPaintCustomerEntryCarrier(space) {
  var slot = document.getElementById('customer-entry-carrier-slot');
  if (!slot || typeof carrierBrandHtml !== 'function') return;
  var label = '';
  var sp = space;
  if (!sp && typeof portalScopeCarrierSpace === 'function') sp = portalScopeCarrierSpace();
  if (sp && sp.name) label = String(sp.name).trim();
  else if (typeof portalScopeCarrierLabel === 'function') label = String(portalScopeCarrierLabel() || '').trim();
  if (!label) {
    slot.innerHTML = '';
    slot.hidden = true;
    return;
  }
  var paint = sp ? Object.assign({}, sp) : null;
  if (paint && paint.theme && armadaShouldApplySpaceTheme('portal', paint.theme) && paint.theme.logo) {
    paint.portalLogo = paint.theme.logo;
  }
  slot.innerHTML = carrierBrandHtml(label, paint);
  slot.hidden = false;
  var scopeHint = document.getElementById('cust-login-scope');
  if (scopeHint) scopeHint.style.display = 'none';
  try {
    document.body.classList.add('entry-aside-ready');
  } catch (_) {}
}

function armadaApplyPortalEntryLoginBranding(space) {
  armadaApplyDefaultAppTheme();
  var root = document.documentElement;
  var accent = armadaPortalEntryAccent(space);
  var onBtn = armadaButtonContrastLabel(accent).onColor || '#FFFFFF';
  root.style.setProperty('--entry-accent', accent);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--on-accent', onBtn);
  root.style.setProperty('--link', accent);
  armadaPaintCustomerEntryCarrier(space);
  armadaPaintCustomerAuthPanelCarrier(space);
  if (typeof applyEntrySkin === 'function') {
    try {
      applyEntrySkin('customer-login');
    } catch (_) {}
  }
}

function armadaApplyDedicatedEntryLoginBranding(ctx) {
  armadaApplyDefaultAppTheme();
  var root = document.documentElement;
  try {
    root.style.removeProperty('--entry-accent');
  } catch (_) {}
}
