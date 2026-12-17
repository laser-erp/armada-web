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

function cabinetThemePreviewHtml(draft, space) {
  const resolved = typeof armadaResolvedThemeTokens === 'function' ? armadaResolvedThemeTokens(draft, 'cabinet') : null;
  const p = resolved && resolved.preset ? resolved.preset : null;
  if (!p) return '<div class="cabinet-theme-live hint">Превью</div>';
  const accent = p.accent;
  const onAcc = typeof armadaOnColor === 'function' ? armadaOnColor(accent) : '#fff';
  const btnLbl =
    typeof armadaButtonContrastLabel === 'function' ? armadaButtonContrastLabel(accent) : { ok: true };
  const btnWeak = !btnLbl.ok;
  const firmName = space && space.name ? space.name : 'Ваша фирма';
  const darkSurf = lum(p.surface) < 0.2;
  const darkMenu = lum(p.menuBg) < 0.3;
  const textMain = p.ink || (darkSurf ? '#ECECEE' : '#17181B');
  const muted = p.muted || (darkSurf ? '#B8BAC4' : '#5F6168');
  const menuText = p.menuText || (darkMenu ? '#D8D9DE' : '#45474D');
  const surface = p.surface;
  const bg = p.bg;
  const line = p.line || (darkSurf ? '#3A3C40' : '#E2E2DE');
  const fontCss = "'" + String(p.font || 'Onest').replace(/['"\\]/g, '') + "', system-ui, sans-serif";
  const radius = Number(p.radius) || 10;
  const logo = draft && draft.logo ? draft.logo : null;
  const official = !!(p.officialLogo && !logo);
  const logoImg = logo || (official ? '/brand/armada-logo-horizontal-white.svg' : '/brand/armada-mark.svg');
  const logoCls = 'cabinet-theme-live-logo-frame' + (official ? ' is-official' : '') + (logo ? ' is-custom' : '');
  const logoHtml = `<span class="${logoCls}"><img src="${esc(logoImg)}" alt="" class="cabinet-theme-live-logo" /></span>`;
  const firmLabel = typeof escDisplay === 'function' ? escDisplay(firmName) : esc(firmName);
  const apply = (draft && draft.applyTo) || { cabinet: true, driver: true, portal: true };
  const zones = [];
  if (apply.cabinet) zones.push('Кабинет логиста');
  if (apply.driver) zones.push('Водители');
  if (apply.portal) zones.push('Портал заказчика');
  const zonesHtml = zones.length
    ? `<div class="cabinet-theme-live-zones">${zones.map((z) => `<span>${esc(z)}</span>`).join('')}</div>`
    : '';
  return `<div class="cabinet-theme-live" style="background:${esc(bg)};color:${esc(textMain)};--ct-accent:${esc(accent)};--ct-on-accent:${esc(onAcc)};--ct-line:${esc(line)};--ct-surface:${esc(surface)};--ct-menu:${esc(p.menuBg)};--ct-menu-text:${esc(menuText)};font-family:${esc(fontCss)};border-radius:${radius}px">
    <div class="cabinet-theme-live-frame">
      <div class="cabinet-theme-live-side" style="background:${esc(p.menuBg)};color:${esc(menuText)}">
        <div class="cabinet-theme-live-head">${logoHtml}<span class="cabinet-theme-live-title">${firmLabel}</span></div>
        <nav class="cabinet-theme-live-menu" aria-hidden="true">
          <span class="cabinet-theme-live-nav on" style="background:${esc(accent)};color:${esc(onAcc)}">Рабочий стол</span>
          <span class="cabinet-theme-live-nav">Заказы</span>
          <span class="cabinet-theme-live-nav">Парк</span>
          <span class="cabinet-theme-live-nav">Настройки</span>
        </nav>
      </div>
      <div class="cabinet-theme-live-main" style="background:${esc(bg)}">
        <div class="cabinet-theme-live-top" style="background:${esc(surface)};border-bottom:1px solid ${esc(line)}">
          <b>Кабинет</b><i>/</i><span style="color:${esc(muted)}">Главная</span>
        </div>
        <div class="cabinet-theme-live-body">
          <div class="cabinet-theme-live-btns">
            <span class="cabinet-theme-live-primary" style="background:${esc(accent)};color:${esc(onAcc)}">Назначить</span>
            <span class="cabinet-theme-live-secondary" style="background:${esc(surface)};border-color:${esc(line)};color:${esc(textMain)}">Отмена</span>
          </div>
          <article class="cabinet-theme-live-card" style="background:${esc(surface)};border-color:${esc(line)}">
            <div class="cabinet-theme-live-card-top"><b>№ 51</b><span class="cabinet-theme-live-status">В работе</span></div>
            <p class="cabinet-theme-live-route">Москва → Тверь · 32 000 ₽</p>
          </article>
          <label class="cabinet-theme-live-field-invalid"><span>Ставка</span><input type="text" value="" readonly tabindex="-1" aria-invalid="true" style="background:${esc(surface)};border-color:${esc(line)};color:${esc(textMain)}" /><em>Укажите сумму</em></label>
          ${btnWeak ? '<p class="hint warn cabinet-theme-live-btn-hint">На кнопках текст станет тёмным</p>' : ''}
        </div>
      </div>
    </div>
    ${zonesHtml}
  </div>`;
}

function cabinetThemePaintPreviewNodes(draft, space) {
  const html = cabinetThemePreviewHtml(draft, space);
  const side = $('cabinet-theme-preview');
  const mob = $('cabinet-theme-preview-mobile-inner');
  if (side) side.innerHTML = html;
  if (mob) mob.innerHTML = html;
}

function lum(hex) {
  return typeof armadaLum === 'function' ? armadaLum(hex) : 0.5;
}

function renderCabinetThemeContrastHint(draft, canEdit) {
  const resolved = typeof armadaResolvedThemeTokens === 'function' ? armadaResolvedThemeTokens(draft, 'cabinet') : null;
  const accent = resolved && resolved.preset ? resolved.preset.accent : '#E01F26';
  const lbl =
    typeof armadaButtonContrastLabel === 'function'
      ? armadaButtonContrastLabel(accent)
      : { ok: true, text: '' };
  const el = $('cabinet-theme-contrast');
  const pick = $('cabinet-theme-pick-readable');
  if (!el) return;
  let msg = lbl.text ? `Контраст на кнопке: ${lbl.text}` : '';
  if (!lbl.ok && lbl.text === 'слабовато') msg += ' — ни светлый, ни тёмный текст не читается.';
  el.textContent = msg;
  el.className = lbl.ok ? 'hint ct-contrast' : 'hint warn ct-contrast';
  if (pick) {
    pick.hidden = !!(lbl.ok || !canEdit);
  }
}
