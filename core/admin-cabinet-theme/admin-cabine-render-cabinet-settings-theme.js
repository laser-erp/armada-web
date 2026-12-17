/* Функции из admin-cabinet-theme.js (renderCabinetSettingsTheme) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-theme.js. */

function renderCabinetSettingsTheme(form) {
  if (typeof armadaSyncEntryBranding === 'function') armadaSyncEntryBranding();
  const sp = cabinetThemeSpace();
  const locked = cabinetThemeLockedHint();
  const tariffLocked = cabinetThemeOwnerTariffLocked();
  const canEdit = isCabinetThemeOwnerEditor();
  const showSaveActions = canEdit && !tariffLocked;
  cabinetThemeSaved = sp && sp.theme ? cloneThemeDraft(sp.theme) : null;
  if (cabinetThemePreserveDraft && cabinetThemeDraft) {
    cabinetThemePreserveDraft = false;
  } else {
    /* На staging/localhost с ?theme=… (предпросмотр темы) «Оформление» открываем с этой же темой
       в черновике, чтобы предпросмотр не переключался на сохранённую. В проде ?theme= игнорируется. */
    const urlPreset = typeof armadaParseThemeQuery === 'function' ? armadaParseThemeQuery() : null;
    const draftBase = cabinetThemeSaved || (urlPreset ? { ...defaultSpaceThemeConfig(), preset: urlPreset.id || urlPreset.preset } : null) || defaultSpaceThemeConfig();
    cabinetThemeDraft = cloneThemeDraft(draftBase);
  }
  const presets = cabinetThemePresetIds();
  const fonts = typeof ARMADA_THEME_FONT_OPTIONS !== 'undefined' ? ARMADA_THEME_FONT_OPTIONS : ['Onest'];
  const logoBytes = typeof armadaThemeLogoBytes === 'function' ? armadaThemeLogoBytes(cabinetThemeDraft.logo) : 0;
  const logoWarn = logoBytes > 50 * 1024 ? `<p class="hint warn">Логотип ${Math.round(logoBytes / 1024)} КБ — большой для общего state. Рекомендуем до 50 КБ.</p>` : '';
  const logoPreview = cabinetThemeDraft.logo
    ? `<img src="${esc(cabinetThemeDraft.logo)}" alt="" class="cabinet-theme-logo-preview" />`
    : '<span class="cabinet-theme-logo-empty hint">Нет логотипа</span>';
  const layoutCls = `cabinet-theme-layout${tariffLocked ? ' cabinet-theme--tariff-lock' : ''}${!canEdit ? ' cabinet-theme--readonly' : ''}`;
  const fontOpts = `<option value=""${!cabinetThemeDraft.font ? ' selected' : ''}>как в теме</option>${fonts.map((f) => `<option value="${esc(f)}"${cabinetThemeDraft.font === f ? ' selected' : ''}>${esc(f)}</option>`).join('')}`;
  const previewHtml = cabinetThemePreviewHtml(cabinetThemeDraft, sp);
  form.classList.add('cabinet-theme-form');
  cabinetThemeRenderForm(form, { locked, layoutCls, previewHtml, presets, canEdit, logoPreview, showSaveActions, logoWarn, fontOpts }); // фаза 7.4 (пачка 29): части — act-form-wire2.js, act-wire1.js
  const w = cabinetThemeWire1(form, sp, canEdit, showSaveActions);
  cabinetThemeWire2(sp, canEdit, w.readDraftFromForm, w.refreshPreview);
}
