/* Функции admin-cabinet-theme (cabinetThemePreviewHtml, cabinetThemePaintPreviewNodes, lum, renderCabinetThemeContrastHint) — перенесено без изменений (разделение >200 строк). */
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
