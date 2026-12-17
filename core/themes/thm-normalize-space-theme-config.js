/* Функции из themes.js (normalizeSpaceThemeConfig, armadaThemeLogoBytes, armadaResolvedThemeTokens, armadaResetThemeInline …) — перенесено без изменений, фаза 7.4. Грузится ДО themes.js. */

function normalizeSpaceThemeConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;
  var base = defaultSpaceThemeConfig();
  var preset = String(raw.preset || base.preset).toLowerCase();
  if (!thARMADA_THEMES[preset]) preset = 'light';
  base.preset = preset;
  var acc = String(raw.accent || '').trim();
  if (/^#?[0-9A-Fa-f]{6}$/.test(acc)) base.accent = '#' + acc.replace('#', '').toUpperCase();
  if (raw.logo && String(raw.logo).indexOf('data:image/') === 0) {
    var logoStr = String(raw.logo);
    if (armadaThemeLogoBytes(logoStr) <= 200 * 1024) base.logo = logoStr;
  }
  if (raw.font && THEME_FONT_OPTIONS.indexOf(String(raw.font)) >= 0) base.font = String(raw.font);
  var r = Number(raw.radius);
  if (Number.isFinite(r) && r >= 0 && r <= 24) base.radius = Math.round(r);
  if (raw.density === 'compact' || raw.density === 'roomy' || raw.density === 'normal') base.density = raw.density;
  if (raw.driverTheme === 'night' || raw.driverTheme === 'same') base.driverTheme = raw.driverTheme;
  if (raw.applyTo && typeof raw.applyTo === 'object') {
    base.applyTo = {
      cabinet: raw.applyTo.cabinet !== false,
      driver: raw.applyTo.driver !== false,
      portal: raw.applyTo.portal !== false,
      docs: !!raw.applyTo.docs,
    };
  }
  return base;
}

function armadaThemeLogoBytes(logo) {
  if (!logo || typeof logo !== 'string') return 0;
  var m = logo.match(/^data:image\/[a-z+]+;base64,(.+)$/i);
  if (!m) return logo.length;
  return Math.floor((m[1].length * 3) / 4);
}

function armadaResolvedThemeTokens(themeCfg, context) {
  var cfg = normalizeSpaceThemeConfig(themeCfg);
  if (!cfg) return null;
  var presetId = cfg.preset;
  if (context === 'driver' && cfg.driverTheme === 'night') presetId = 'night';
  var preset = armadaThemePresetFromId(presetId);
  if (!preset) return null;
  if (cfg.accent) preset.accent = cfg.accent;
  if (cfg.font) {
    preset.font = cfg.font;
    preset.head = cfg.font;
  }
  if (cfg.radius != null) preset.radius = cfg.radius;
  preset = armadaThemePresetForUi(preset);
  return { preset: preset, density: cfg.density || 'normal', logo: cfg.logo || null };
}

function armadaResetThemeInline() {
  var root = document.documentElement;
  var sample = armadaThemeVars({
    accent: '#E01F26',
    menuBg: '#FFFFFF',
    bg: '#F3F3F1',
    surface: '#FFFFFF',
    font: 'Onest',
    head: 'Onest',
    radius: 6,
  });
  Object.keys(sample).forEach(function (k) {
    root.style.removeProperty(k);
  });
  Object.keys(DENSITY_VARS.normal).forEach(function (k) {
    root.style.removeProperty(k);
  });
  root.style.removeProperty('color-scheme');
  root.removeAttribute('data-armada-theme');
  root.removeAttribute('data-armada-theme-source');
  root.removeAttribute('data-armada-density');
  root.removeAttribute('data-armada-space-id');
}

function armadaApplyDefaultAppTheme() {
  var preset = armadaThemePresetFromId('light');
  if (!preset) return null;
  applyArmadaTheme(preset);
  armadaApplyDensity('normal');
  armadaWriteEntryThemeCache(preset, 'normal');
  try {
    var root = document.documentElement;
    root.removeAttribute('data-armada-space-id');
    /* Нет темы пространства / ?theme= — кабинеты в прежнем виде (тёмно-зелёный/красный/Onest),
       форс-правила redesign-cabinet-unified.css снова активны. */
    root.removeAttribute('data-armada-theme-source');
  } catch (_) {}
  if (typeof armadaApplyThemeLogos === 'function') armadaApplyThemeLogos();
  return preset;
}

/** Активна ли тема «Брендбук 2.0» (официальный логотип АРМАДЫ). */
function armadaPresetOfficialLogo() {
  try {
    return document.documentElement.getAttribute('data-armada-preset') === 'brandbook';
  } catch (_) {
    return false;
  }
}

/** Официальный логотип для темы «Брендбук 2.0»: белый горизонтальный на тёмном
 *  (сайдбары /a, /o, staff, тёмная шапка /v), цветной знак — в мобильной шапке /o.
 *  Другие темы: прежний /brand/armada-mark.svg и /icons/icon-192.png. */
function armadaApplyThemeLogos() {
  var bb = armadaPresetOfficialLogo();
  var white = bb ? '/brand/armada-logo-horizontal-white.svg' : '/brand/armada-mark.svg';
  var symbol = bb ? '/brand/armada-symbol-color.svg' : '/brand/armada-mark.svg';
  try {
    var adminImg = document.querySelector('.admin-sidebar-logo');
    if (adminImg && !adminImg.classList.contains('has-space-logo')) {
      adminImg.src = bb ? '/brand/armada-logo-horizontal-white.svg' : '/icons/icon-192.png';
    }
    document.querySelectorAll('.staff-side-logo img').forEach(function (img) {
      img.src = white;
    });
    document.querySelectorAll('.owner-driver-sidebar-logo img').forEach(function (img) {
      img.src = white;
    });
    document.querySelectorAll('.od-mhead-logo img').forEach(function (img) {
      img.src = symbol;
    });
    document.querySelectorAll('.cust-side-logo img').forEach(function (img) {
      img.src = white;
    });
    document.querySelectorAll('.drv-uni-logo img').forEach(function (img) {
      img.src = white;
    });
    var root = document.documentElement;
    if (bb) root.setAttribute('data-armada-brand-logo', 'brandbook');
    else root.removeAttribute('data-armada-brand-logo');
  } catch (_) {}
}

function armadaApplyDensity(density) {
  var d = DENSITY_VARS[density] || DENSITY_VARS.normal;
  var root = document.documentElement;
  Object.keys(d).forEach(function (k) {
    root.style.setProperty(k, d[k]);
  });
  root.setAttribute('data-armada-density', density || 'normal');
}

function armadaPaintBrandLogo(logoUrl, imgEl, fallbackSrc) {
  if (!imgEl) return;
  if (logoUrl) {
    imgEl.src = logoUrl;
    imgEl.hidden = false;
    imgEl.classList.add('has-space-logo');
  } else if (fallbackSrc) {
    imgEl.src = fallbackSrc;
    imgEl.hidden = false;
    imgEl.classList.remove('has-space-logo');
  }
}

function armadaPaintAdminSidebarBrand(space) {
  var brand = document.querySelector('.admin-sidebar-brand span');
  var img = document.querySelector('.admin-sidebar-logo');
  if (brand && space && space.name) brand.textContent = space.name;
  else if (brand) brand.textContent = 'АРМАДА';
  var logo =
    space && space.theme && armadaShouldApplySpaceTheme('cabinet', space.theme) && space.theme.logo
      ? space.theme.logo
      : null;
  /* Тема «Брендбук 2.0»: без своего логотипа компании — официальный белый горизонтальный. */
  var fallback = armadaPresetOfficialLogo() ? '/brand/armada-logo-horizontal-white.svg' : '/icons/icon-192.png';
  armadaPaintBrandLogo(logo, img, fallback);
  if (armadaPresetOfficialLogo() && !logo) {
    try { img && img.classList.add('has-official-logo'); } catch (_) {}
  } else {
    try { img && img.classList.remove('has-official-logo'); } catch (_) {}
  }
}

function armadaPaintDriverBrand(space) {
  var who = document.querySelector('.driver-topbar .driver-who');
  if (!who) return;
  var img = document.getElementById('driver-space-logo');
  if (!img) {
    img = document.createElement('img');
    img.id = 'driver-space-logo';
    img.className = 'driver-space-logo';
    img.classList.add('armada-brand-logo-wide');
    img.removeAttribute('width');
    img.removeAttribute('height');
    img.alt = '';
    who.insertBefore(img, who.firstChild);
  }
  var logo =
    space && space.theme && armadaShouldApplySpaceTheme('driver', space.theme) && space.theme.logo
      ? space.theme.logo
      : null;
  if (logo) {
    img.src = logo;
    img.hidden = false;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
  }
}

function armadaPaintPortalBrand(space) {
  var bar = document.querySelector('#customer-portal .form-topbar');
  if (!bar) return;
  var img = document.getElementById('cust-portal-logo');
  if (!img) {
    img = document.createElement('img');
    img.id = 'cust-portal-logo';
    img.className = 'cust-portal-logo';
    img.classList.add('armada-brand-logo-wide');
    img.removeAttribute('width');
    img.removeAttribute('height');
    img.alt = '';
    var head = document.getElementById('cust-portal-head');
    // 17.12: в едином каркасе /z заголовок-бренд лежит внутри .cust-top-crumb — вставляем логотип
    // в его реального родителя (иначе insertBefore падал и renderCustomerPortal обрывался).
    if (head && head.parentNode) head.parentNode.insertBefore(img, head);
    else if (head) bar.insertBefore(img, head);
    else bar.appendChild(img);
  }
  var logo =
    space && space.theme && armadaShouldApplySpaceTheme('portal', space.theme) && space.theme.logo
      ? space.theme.logo
      : null;
  if (logo) {
    img.src = logo;
    img.hidden = false;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
  }
}
