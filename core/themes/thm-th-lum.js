/* Функции из themes.js (thLum, contrast, onColor, armadaThemeVars …) — перенесено без изменений, фаза 7.4. Грузится ДО themes.js. */

function thLum(h) {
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
  var A = thLum(a);
  var B = thLum(b);
  return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
}

function onColor(h) {
  return contrast(h, '#FFFFFF') >= contrast(h, '#17181B') ? '#FFFFFF' : '#17181B';
}

function armadaThemeVars(t) {
  var dark = thLum(t.surface) < 0.2;
  var darkMenu = thLum(t.menuBg) < 0.3;
  /* Опциональные поля пресета (line, border, fieldBorder, fieldBg, ink, muted, menuText,
     menuBgTop, bgTop, lineSoft, accentDark …) — только у «Брендбук 2.0». Для остальных
     пресетов они не заданы → значения ровно как раньше (вид тем не меняется). */
  var text = t.ink || (dark ? '#ECECEE' : '#17181B');
  var muted = t.muted || (dark ? '#B8BAC4' : '#5F6168');
  var muted2 = t.muted2 || (dark ? '#B8BAC4' : '#7A7D77');
  var muted3 = t.muted3 || (dark ? '#9A9CA4' : '#9A9C96');
  var border = t.border || (dark ? '#7A7D87' : '#7A808A');
  var fieldBorder = t.fieldBorder || (dark ? '#7A7D87' : '#C9C9C4');
  var fieldBg = t.fieldBg || (dark ? '#32343A' : '#F2F2EF');
  var surfaceHover = t.surfaceHover || (dark ? '#2E3036' : '#F2F2EF');
  var surface2 = t.surface2 || (dark ? '#2A2C30' : '#F0F0ED');
  var line = t.line || (dark ? '#7A7D87' : '#E2E2DE');
  var lineSoft = t.lineSoft || (dark ? '#2A2C30' : '#EFEFEC');
  var menuText = t.menuText || (darkMenu ? '#D8D9DE' : '#45474D');
  var menuMuted = t.menuMuted || (darkMenu ? '#8B8E94' : '#8A8D92');
  var ink2 = t.ink2 || (dark ? '#ECECEE' : '#1E1F22');
  var heroFg = thLum(t.menuBg) < 0.35 ? '#ECECEE' : '#17181B';
  var fontFamily = "'" + t.font + "', system-ui, sans-serif";
  var fontHead = "'" + (t.head || t.font) + "', system-ui, sans-serif";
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
    '--surface-hover': surfaceHover,
    '--surface2': surface2,
    '--order-hero-bg':
      'linear-gradient(135deg, color-mix(in srgb, var(--menu-bg) 90%, var(--accent)) 0%, color-mix(in srgb, var(--accent) 38%, var(--menu-bg)) 100%)',
    '--order-hero-fg': heroFg,
    '--menu-bg': t.menuBg,
    '--menu-text': menuText,
    '--radius': t.radius + 'px',
    '--pill': Math.min(t.radius, 20) + 'px',
    '--font': fontFamily,
    '--font-head': fontHead,
    '--rl-ink': text,
    '--rl-muted': muted,
    '--rl-line': line,
    '--rl-field-border': fieldBorder,
    '--rl-sheet': t.bg,
    '--rl-bg': t.bg,
    '--rl-surface': t.surface,
    '--rl-header': t.menuBg,
    '--rl-header-text': darkMenu ? t.menuText || '#ECECEE' : '#F3F3F1',
    /* Алиасы темы для переопределения форсированных стилей кабинетов
       (redesign-theme-cabinets.css): не конфликтуют с --accent/--menu-bg,
       которые перебивают старые форс-правила /a, /o, staff, /v. */
    '--th-accent': t.accent,
    '--th-accent-dark': t.accentDark || 'color-mix(in srgb, ' + t.accent + ' 84%, #000)',
    '--th-on-accent': onColor(t.accent),
    '--th-link': contrast(t.accent, t.surface) >= 3 ? t.accent : text,
    '--th-bg': t.bg,
    '--th-bg-top': t.bgTop || t.bg,
    '--th-surface': t.surface,
    '--th-surface-hover': surfaceHover,
    '--th-surface2': surface2,
    '--th-text': text,
    '--th-ink2': ink2,
    '--th-muted': muted,
    '--th-muted2': muted2,
    '--th-muted3': muted3,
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
    '--th-font': fontFamily,
    '--th-font-head': fontHead,
  };
}

function googleFontHref(name) {
  var q = String(name || '').trim().replace(/\s+/g, '+');
  return 'https://fonts.googleapis.com/css2?family=' + q + ':wght@400;500;600;700&display=swap';
}

function ensureThemeFont(name) {
  /* Golos Text (тема «Брендбук 2.0») подключён локально: /fonts/golos/golos.css (woff2 из docs/бренд/шрифты/web),
     поэтому Google Fonts для него не тянем. */
  if (!name || name === 'Inter' || name === 'Golos Text' || fontsLoaded[name]) return;
  fontsLoaded[name] = true;
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = googleFontHref(name);
  document.head.appendChild(link);
}

function applyArmadaTheme(t) {
  if (!t) return;
  var ui = armadaThemePresetForUi(t);
  var vars = armadaThemeVars(ui);
  var root = document.documentElement;
  Object.keys(vars).forEach(function (k) {
    root.style.setProperty(k, vars[k]);
  });
  var isDark = thLum(ui.surface) < 0.2;
  root.style.colorScheme = isDark ? 'dark' : 'light';
  root.setAttribute('data-armada-theme', 'preview');
  root.setAttribute('data-armada-preset', String(ui.id || ui.preset || '').toLowerCase());
  root.setAttribute('data-armada-theme-dark', isDark ? '1' : '0');
  ensureThemeFont(ui.font);
  if (ui.head && ui.head !== ui.font) ensureThemeFont(ui.head);
}

function armadaThemeStagingHost() {
  try {
    var h = (location.hostname || '').toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1') return true;
    if (h === 'staging.app.armada.sx') return true;
    if (h.endsWith('.localtest.me')) return true;
  } catch (_) {}
  return false;
}

function armadaThemePresetFromId(id) {
  var key = String(id || '').toLowerCase();
  if (!thARMADA_THEMES[key]) return null;
  var base = thARMADA_THEMES[key];
  var out = {};
  Object.keys(base).forEach(function (k) {
    out[k] = base[k];
  });
  if (!out.head) out.head = out.font;
  out.id = key;
  return out;
}

/** Скругление UI: квадрат только у «Бруталист»; остальным пресетам — не меньше 10px (№102). */
function armadaThemeEffectiveRadius(presetId, radius) {
  var id = String(presetId || '').toLowerCase();
  var r = Number(radius);
  if (!Number.isFinite(r) || r < 0) r = 11;
  if (id === 'brutal') return Math.round(r);
  if (r === 0) return 11;
  if (r < 8) return 10;
  return Math.round(r);
}

function armadaThemePresetForUi(preset) {
  if (!preset || typeof preset !== 'object') return preset;
  var out = {};
  Object.keys(preset).forEach(function (k) {
    out[k] = preset[k];
  });
  var pid = out.id || out.preset || '';
  out.radius = armadaThemeEffectiveRadius(pid, out.radius);
  return out;
}

function armadaParseThemeQuery() {
  if (!armadaThemeStagingHost()) return null;
  try {
    var q = new URLSearchParams(location.search || '');
    var themeId = (q.get('theme') || '').toLowerCase();
    if (!thARMADA_THEMES[themeId]) return null;
    var preset = armadaThemePresetFromId(themeId);
    if (!preset) return null;
    var accentRaw = (q.get('accent') || '').replace(/^#/, '');
    if (/^[0-9A-Fa-f]{6}$/.test(accentRaw)) preset.accent = '#' + accentRaw.toUpperCase();
    return preset;
  } catch (_) {
    return null;
  }
}

function armadaApplyThemeFromUrl() {
  var preset = armadaParseThemeQuery();
  if (preset) {
    applyArmadaTheme(preset);
    /* Тема из ?theme= (staging/localhost) — кабинеты следуют ей, а не форс-зелёному.
       См. redesign-theme-cabinets.css: html[data-armada-theme-source]. */
    try {
      document.documentElement.setAttribute('data-armada-theme-source', 'preview');
    } catch (_) {}
    if (typeof armadaApplyThemeLogos === 'function') armadaApplyThemeLogos();
  }
  return preset;
}

function armadaWriteEntryThemeCache(preset, density) {
  if (!preset) return;
  try {
    var vars = armadaThemeVars(preset);
    var d = DENSITY_VARS[density] || DENSITY_VARS.normal;
    localStorage.setItem(
      ENTRY_THEME_CACHE_KEY,
      JSON.stringify({
        v: 1,
        vars: vars,
        density: density || 'normal',
        densityVars: d,
        at: Date.now(),
      })
    );
  } catch (_) {}
}

function defaultSpaceThemeConfig() {
  return {
    preset: 'light',
    accent: null,
    logo: null,
    font: null,
    radius: null,
    density: 'normal',
    applyTo: { cabinet: true, driver: true, portal: true, docs: false },
    driverTheme: 'same',
  };
}
