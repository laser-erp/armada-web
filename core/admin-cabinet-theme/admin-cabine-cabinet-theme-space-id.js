/* Функции из admin-cabinet-theme.js (cabinetThemeSpaceId, cabinetThemeSpace, cabinetThemeSetStatus, isCabinetThemeOwnerEditor …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-theme.js. */

function cabinetThemeSpaceId() {
  if (typeof ownerDriverTrustedSpaceId === 'function' && ownerDriverTrustedSpaceId()) {
    return ownerDriverTrustedSpaceId();
  }
  if (typeof cabinetSettingsEffectiveSpaceId === 'function') {
    const eff = cabinetSettingsEffectiveSpaceId();
    if (eff) return eff;
  }
  return typeof currentSpaceId === 'function' ? currentSpaceId() : null;
}

function cabinetThemeSpace() {
  const sid = cabinetThemeSpaceId();
  if (!sid) {
    if (typeof armadaEnsureAdminSpaceInState === 'function') return armadaEnsureAdminSpaceInState();
    return null;
  }
  if (typeof findSpaceById === 'function') {
    const found = findSpaceById(sid);
    if (found) return found;
  }
  // 17.12 P0: не создаём и не мутируем stub в state.spaces — он мог уйти PATCH /spaces/:id и затереть
  // реальный кабинет (инцидент staging 01:06). Только подтягиваем с сервера; для рендера отдаём
  // несохраняемый объект (в state/push не попадает).
  if (typeof armadaHydrateAdminTenantFromApi === 'function') {
    try { armadaHydrateAdminTenantFromApi(sid).catch(() => {}); } catch (_) {}
  }
  if (typeof normalizeSpace === 'function') return normalizeSpace({ id: sid, name: 'Кабинет' });
  return { id: sid };
}

function cabinetThemeSetStatus(msg, isErr) {
  const st = $('cabinet-theme-status');
  if (!st) return;
  st.textContent = msg || '';
  st.className = isErr ? 'hint warn ct-status' : 'hint ct-status';
}

function isCabinetThemeOwnerEditor() {
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  if (typeof ownerDriverSessionRecord === 'function' && ownerDriverSessionRecord()) {
    const sp = cabinetThemeSpace();
    return sp && typeof spaceModuleEnabled === 'function' && spaceModuleEnabled(sp, 'branding');
  }
  if (!currentAdmin) return false;
  const sp = cabinetThemeSpace();
  if (!sp) return false;
  if (!sp.adminId) return true;
  return sp.adminId === currentAdmin.id;
}

function cabinetThemeOwnerTariffLocked() {
  if (typeof ownerDriverSessionRecord !== 'function' || !ownerDriverSessionRecord()) return false;
  const sp = cabinetThemeSpace();
  return !!(sp && typeof spaceModuleEnabled === 'function' && !spaceModuleEnabled(sp, 'branding'));
}

function cabinetThemeLockedHint() {
  const sp = cabinetThemeSpace();
  if (cabinetThemeOwnerTariffLocked()) {
    return 'Оформление доступно в тарифе «Максимальный» — обратитесь к администратору.';
  }
  if (currentAdmin && sp && sp.adminId && sp.adminId !== currentAdmin.id) {
    return 'Менять оформление может только владелец кабинета. Вы можете посмотреть текущие настройки.';
  }
  return '';
}

function cloneThemeDraft(cfg) {
  const base = typeof normalizeSpaceThemeConfig === 'function' ? normalizeSpaceThemeConfig(cfg) : cfg;
  const d = JSON.parse(JSON.stringify(base || defaultSpaceThemeConfig()));
  if (d.radius === 0) d.radius = null;
  return d;
}

function cabinetThemeAccentPalette() {
  return ['#E01F26', '#157A4A', '#2F6FED', '#F5C400', '#7C5CFF', '#B4532A', '#0E9AAE', '#17181B'];
}

function cabinetThemePresetIds() {
  if (typeof ARMADA_THEME_IDS !== 'undefined' && ARMADA_THEME_IDS.length) return ARMADA_THEME_IDS.slice();
  return Object.keys(ARMADA_THEMES || {});
}

function cabinetThemePresetTile(id, selected) {
  const preset = typeof armadaThemePresetFromId === 'function' ? armadaThemePresetFromId(id) : null;
  const t = ARMADA_THEMES[id];
  if (!t || !preset) return '';
  const on = selected === id;
  const sel = on ? ' cabinet-theme-tile on' : ' cabinet-theme-tile';
  const font = t.font || 'Onest';
  /* Мини-превью темы: сайдбар/меню, фон, карточка, акцент и образец шрифта. */
  const fontCss = "'" + String(font).replace(/['"\\]/g, '') + "', system-ui, sans-serif";
  const darkSurf = lum(t.surface) < 0.2;
  const darkMenu = lum(t.menuBg) < 0.3;
  const tileInk = t.ink || (darkSurf ? '#ECECEE' : '#17181B');
  const tileLine = t.line || (darkSurf ? '#3A3C40' : '#E2E2DE');
  const tileVars = [
    '--tile-accent:' + esc(t.accent),
    '--tile-menu:' + esc(t.menuBg),
    '--tile-bg:' + esc(t.bg),
    '--tile-surface:' + esc(t.surface),
    '--tile-line:' + esc(tileLine),
    '--tile-ink:' + esc(tileInk),
    '--tile-radius:' + esc(String(Math.max(4, Math.min(18, Number(t.radius) || 8))) + 'px'),
    '--tile-font:' + esc(fontCss),
    '--tile-menu-ink:' + esc(t.menuText || (darkMenu ? '#D8D9DE' : '#45474D')),
  ].join(';');
  const note = t.note ? `<small class="cabinet-theme-tile-note">${esc(t.note)}</small>` : '';
  const official = t.officialLogo ? '<span class="cabinet-theme-tile-official" title="Официальный логотип АРМАДЫ">логотип</span>' : '';
  return `<button type="button" class="${sel.trim()}" data-theme-preset="${esc(id)}" aria-pressed="${on ? 'true' : 'false'}" style="${tileVars}">
    <span class="cabinet-theme-tile-thumb" aria-hidden="true">
      <i class="cabinet-theme-tile-thumb-menu">
        <b class="cabinet-theme-tile-thumb-brand"></b>
        <b class="cabinet-theme-tile-thumb-nav on"></b>
        <b class="cabinet-theme-tile-thumb-nav"></b>
        <b class="cabinet-theme-tile-thumb-nav short"></b>
      </i>
      <i class="cabinet-theme-tile-thumb-body">
        <b class="cabinet-theme-tile-thumb-top"></b>
        <b class="cabinet-theme-tile-thumb-card"></b>
        <b class="cabinet-theme-tile-thumb-card short"></b>
        <b class="cabinet-theme-tile-thumb-accent"></b>
        <em class="cabinet-theme-tile-thumb-aa">Aa</em>
      </i>
      <span class="cabinet-theme-tile-check" aria-hidden="true">✓</span>
    </span>
    <span class="cabinet-theme-tile-name">${esc(t.name)}</span>
    ${note}
    <span class="cabinet-theme-tile-meta"><i class="cabinet-theme-tile-dot" aria-hidden="true"></i>${esc(font)}${official}</span>
  </button>`;
}

/** Черновик совпадает с «темой по умолчанию» (пресет «Светлый», без правок)?
 *  Нужно, чтобы у компании БЕЗ сохранённой темы открытие «Оформления» не перекрашивало
 *  кабинет в «Светлую» тему, а сохраняло прежний вид (тёмно-зелёный/красный/Onest). */
function cabinetThemeDraftIsDefault() {
  if (typeof normalizeSpaceThemeConfig !== 'function') return false;
  const n = normalizeSpaceThemeConfig(cabinetThemeDraft);
  const d = normalizeSpaceThemeConfig(typeof defaultSpaceThemeConfig === 'function' ? defaultSpaceThemeConfig() : null);
  if (!n || !d) return false;
  if (n.preset !== d.preset) return false;
  if (n.accent || n.logo || n.font) return false;
  if (n.radius !== d.radius || n.density !== d.density || n.driverTheme !== d.driverTheme) return false;
  const a = n.applyTo || {};
  const b = d.applyTo || {};
  return !!a.cabinet === !!b.cabinet && !!a.driver === !!b.driver && !!a.portal === !!b.portal && !!a.docs === !!b.docs;
}

/* Превью/контраст темы вынесены в admin-cabine-cabinet-theme-preview.js (разделение >200 строк). */
