/* Синхронно в <head>: тема до отрисовки входа /a/ /v/ /z/ (без auth.js). */
(function () {
  'use strict';
  var CACHE_KEY = 'armada_entry_theme_cache_v1';
  var path = (location.pathname || '').toLowerCase();
  var entry =
    /\/(a)(\/|$)/.test(path) ||
    /\/(v)(\/|$)/.test(path) ||
    /\/(z)(\/|$)/.test(path) ||
    /\/(o)(\/|$)/.test(path);
  var root = document.documentElement;
  if (!entry) {
    root.removeAttribute('data-armada-theme-boot');
    return;
  }

  function lum(h) {
    var n = String(h).replace('#', '');
    return [0, 2, 4]
      .map(function (i) {
        return parseInt(n.substr(i, 2), 16) / 255;
      })
      .map(function (v) {
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      })
      .reduce(function (a, v, i) {
        return a + v * [0.2126, 0.7152, 0.0722][i];
      }, 0);
  }
  function contrast(a, b) {
    var A = lum(a);
    var B = lum(b);
    return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
  }
  function onColor(h) {
    return contrast(h, '#FFFFFF') >= contrast(h, '#17181B') ? '#FFFFFF' : '#17181B';
  }
  function varsFromPreset(t) {
    var dark = lum(t.surface) < 0.2;
    var darkMenu = lum(t.menuBg) < 0.3;
    var text = t.ink || (dark ? '#ECECEE' : '#17181B');
    var muted = t.muted || (dark ? '#B8BAC4' : '#5F6168');
    var border = t.border || (dark ? '#7A7D87' : '#7A808A');
    var fieldBorder = t.fieldBorder || (dark ? '#7A7D87' : '#C9C9C4');
    var fieldBg = t.fieldBg || (dark ? '#32343A' : '#F2F2EF');
    var line = t.line || (dark ? '#7A7D87' : '#E2E2DE');
    var lineSoft = t.lineSoft || (dark ? '#2A2C30' : '#EFEFEC');
    var menuText = t.menuText || (darkMenu ? '#D8D9DE' : '#45474D');
    var menuMuted = t.menuMuted || (darkMenu ? '#8B8E94' : '#8A8D92');
    var heroFg = lum(t.menuBg) < 0.35 ? '#ECECEE' : '#17181B';
    var ff = "'" + t.font + "', system-ui, sans-serif";
    var fh = "'" + (t.head || t.font) + "', system-ui, sans-serif";
    return {
      '--accent': t.accent,
      '--on-accent': onColor(t.accent),
      '--link': contrast(t.accent, t.surface) >= 3 ? t.accent : text,
      '--bg0': t.bg,
      '--bg1': t.surface,
      '--surface': t.surface,
      '--text': text,
      '--ink': text,
      '--muted': muted,
      '--border': border,
      '--field': fieldBg,
      '--surface-hover': t.surfaceHover || (dark ? '#2E3036' : '#F2F2EF'),
      '--surface2': t.surface2 || (dark ? '#2A2C30' : '#F0F0ED'),
      '--order-hero-bg':
        'linear-gradient(135deg, color-mix(in srgb, var(--menu-bg) 90%, var(--accent)) 0%, color-mix(in srgb, var(--accent) 38%, var(--menu-bg)) 100%)',
      '--order-hero-fg': heroFg,
      '--menu-bg': t.menuBg,
      '--menu-text': menuText,
      '--radius': t.radius + 'px',
      '--pill': Math.min(t.radius, 20) + 'px',
      '--font': ff,
      '--font-head': fh,
      '--rl-ink': text,
      '--rl-muted': muted,
      '--rl-line': line,
      '--rl-field-border': fieldBorder,
      '--rl-sheet': t.bg,
      '--rl-bg': t.bg,
      '--rl-surface': t.surface,
      '--rl-header': t.menuBg,
      '--rl-header-text': darkMenu ? t.menuText || '#ECECEE' : '#F3F3F1',
      '--th-accent': t.accent,
      '--th-accent-dark': t.accentDark || 'color-mix(in srgb, ' + t.accent + ' 84%, #000)',
      '--th-on-accent': onColor(t.accent),
      '--th-link': contrast(t.accent, t.surface) >= 3 ? t.accent : text,
      '--th-bg': t.bg,
      '--th-bg-top': t.bgTop || t.bg,
      '--th-surface': t.surface,
      '--th-surface-hover': t.surfaceHover || (dark ? '#2E3036' : '#F2F2EF'),
      '--th-surface2': t.surface2 || (dark ? '#2A2C30' : '#F0F0ED'),
      '--th-text': text,
      '--th-ink2': t.ink2 || (dark ? '#ECECEE' : '#1E1F22'),
      '--th-muted': muted,
      '--th-muted2': t.muted2 || (dark ? '#B8BAC4' : '#7A7D77'),
      '--th-muted3': t.muted3 || (dark ? '#9A9CA4' : '#9A9C96'),
      '--th-border': border,
      '--th-line': line,
      '--th-line-soft': lineSoft,
      '--th-field-bg': fieldBg,
      '--th-field-border': fieldBorder,
      '--th-menu-bg': t.menuBg,
      '--th-menu-top': t.menuBgTop || t.menuBg,
      '--th-menu-text': menuText,
      '--th-menu-muted': menuMuted,
      '--th-radius': t.radius + 'px',
      '--th-pill': Math.min(t.radius, 20) + 'px',
      '--th-font': ff,
      '--th-font-head': fh,
    };
  }
  var DENSITY = {
    compact: { '--pad': '8px', '--gap': '6px', '--touch': '40px', '--fs': '14px' },
    normal: { '--pad': '12px', '--gap': '8px', '--touch': '44px', '--fs': '15px' },
    roomy: { '--pad': '16px', '--gap': '12px', '--touch': '48px', '--fs': '16px' },
  };
  var DEFAULT_PRESET = {
    accent: '#E01F26',
    menuBg: '#FFFFFF',
    bg: '#FFFFFF',
    surface: '#FFFFFF',
    font: 'Onest',
    head: 'Onest',
    radius: 6,
  };

  function applyVars(vars, densityKey) {
    if (!vars) return;
    Object.keys(vars).forEach(function (k) {
      root.style.setProperty(k, vars[k]);
    });
    var d = DENSITY[densityKey] || DENSITY.normal;
    Object.keys(d).forEach(function (k) {
      root.style.setProperty(k, d[k]);
    });
    root.style.colorScheme = lum(vars['--surface'] || '#FFFFFF') < 0.2 ? 'dark' : 'light';
    root.setAttribute('data-armada-theme', 'preview');
    root.setAttribute('data-armada-density', densityKey || 'normal');
  }

  /* На /a/ /v/ /z/ /o/ — только светлая база АРМАДЫ; кэш темы кабинета не подмешиваем (иначе тёмная карточка на входе /z/код/). */
  /* Вход уже выполнен (сессия на этом устройстве) — сразу тема кабинета из кэша, без мелькания чужого цвета
   * (Евгений 18.11: «при входе один цвет, потом меняется на синий; если цвет изменён — то он изменён»).
   * На экране входа без сессии — по-прежнему светлая база АРМАДЫ. */
  function sessionKeyForPath() {
    if (/\/(a|o)(\/|$)/.test(path)) return 'armada_admin_session_v1';
    if (/\/(v)(\/|$)/.test(path)) return 'armada_driver_session_v1';
    return '';
  }
  var cached = null;
  try {
    var sk = sessionKeyForPath();
    var sess = sk ? JSON.parse(localStorage.getItem(sk) || 'null') : null;
    if (sess && (sess.id || sess.name || sess.driverId || sess.phone)) {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.vars && c.vars['--accent']) cached = c;
    }
  } catch (_) { cached = null; }
  if (cached) { applyVars(cached.vars, cached.density || 'normal'); window.__armadaThemeFromCache = true; }
  else applyVars(varsFromPreset(DEFAULT_PRESET), 'normal');
  root.removeAttribute('data-armada-theme-boot');
  window.__armadaThemeEarlyDone = true;
})();
