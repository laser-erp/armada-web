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
  if (
    typeof armadaAdminSessionSpaceId === 'function' &&
    armadaAdminSessionSpaceId() === sid &&
    typeof armadaEnsureAdminSpaceInState === 'function'
  ) {
    const ensured = armadaEnsureAdminSpaceInState();
    if (ensured && ensured.id === sid) return ensured;
  }
  if (typeof normalizeSpace === 'function') {
    const stub = normalizeSpace({ id: sid, name: 'Кабинет' });
    state.spaces = state.spaces || [];
    if (typeof findSpaceById === 'function' && !findSpaceById(sid)) state.spaces.unshift(stub);
    return stub;
  }
  return { id: sid };
}

function cabinetThemeSetStatus(msg, isErr) {
  const st = $('cabinet-theme-status');
  if (!st) return;
  st.textContent = msg || '';
  st.className = isErr ? 'hint warn' : 'hint';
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
  const sel = selected === id ? ' cabinet-theme-tile on' : ' cabinet-theme-tile';
  const note = t.note ? `<small class="cabinet-theme-tile-note">${esc(t.note)}</small>` : '';
  return `<button type="button" class="${sel.trim()}" data-theme-preset="${esc(id)}" aria-pressed="${selected === id ? 'true' : 'false'}" style="--tile-accent:${esc(t.accent)};--tile-menu:${esc(t.menuBg)};--tile-bg:${esc(t.bg)};--tile-surface:${esc(t.surface)}">
    <span class="cabinet-theme-tile-thumb" aria-hidden="true"><i class="cabinet-theme-tile-thumb-menu"></i><i class="cabinet-theme-tile-thumb-body"></i></span>
    <span class="cabinet-theme-tile-name">${esc(t.name)}</span>
    ${note}
  </button>`;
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
  const textMain = lum(p.surface) < 0.2 ? '#ECECEE' : '#17181B';
  const menuText = lum(p.menuBg) < 0.45 ? '#ECECEE' : '#17181B';
  const logo = draft && draft.logo ? draft.logo : null;
  const logoHtml = logo
    ? `<span class="cabinet-theme-live-logo-frame"><img src="${esc(logo)}" alt="" class="cabinet-theme-live-logo" /></span>`
    : '<span class="cabinet-theme-live-logo-frame cabinet-theme-live-logo-ph" aria-hidden="true"></span>';
  const firmLabel=typeof escDisplay==='function'?escDisplay(firmName):esc(firmName);
  return `<div class="cabinet-theme-live" style="background:${esc(p.bg)};color:${esc(textMain)};border-radius:${esc(String(p.radius))}px">
    <div class="cabinet-theme-live-head">${logoHtml}<span class="cabinet-theme-live-title">${firmLabel}</span></div>
    <nav class="cabinet-theme-live-menu" style="background:${esc(p.menuBg)};color:${esc(menuText)}">Заявки · Парк · Настройки</nav>
    <div class="cabinet-theme-live-btns">
      <button type="button" class="cabinet-theme-live-primary" style="background:${esc(accent)};color:${esc(onAcc)}">Назначить</button>
      <button type="button" class="cabinet-theme-live-secondary">Отмена</button>
    </div>
    <article class="cabinet-theme-live-card" style="background:${esc(p.surface)}">
      <div class="cabinet-theme-live-card-top"><b>№ 51</b><span class="cabinet-theme-live-status">В работе</span></div>
      <p class="cabinet-theme-live-route">Москва → Тверь</p>
    </article>
    <label class="cabinet-theme-live-field-invalid"><span>Ставка</span><input type="text" value="" readonly tabindex="-1" aria-invalid="true" /><em>Укажите сумму</em></label>
    ${btnWeak ? '<p class="hint warn cabinet-theme-live-btn-hint">На кнопках текст станет тёмным</p>' : ''}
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
  el.className = lbl.ok ? 'hint' : 'hint warn';
  if (pick) {
    pick.hidden = !!(lbl.ok || !canEdit);
  }
}
