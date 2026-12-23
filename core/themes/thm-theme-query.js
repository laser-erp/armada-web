/* Функции тем (armadaParseThemeQuery, armadaApplyThemeFromUrl, armadaWriteEntryThemeCache, defaultSpaceThemeConfig) — перенесено без изменений (разделение >200 строк). */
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
