/* Экран темы кабинета (renderCabinetSettingsTheme): палитра, предпросмотр, логотип. Разделение 7.4, пачка 29 — код перенесён без изменений, локальные переменные переданы параметрами. */
function cabinetThemeWire1(form, sp, canEdit, showSaveActions) {

  const pal = $('cabinet-theme-colors');
  if (pal) {
    pal.innerHTML = cabinetThemeAccentPalette()
      .map(
        (c) =>
          `<button type="button" class="cabinet-theme-swatch${cabinetThemeDraft.accent === c ? ' on' : ''}" data-accent="${esc(c)}" style="background:${esc(c)}" title="${esc(c)}" ${canEdit ? '' : 'disabled'}></button>`
      )
      .join('');
  }

  function refreshPreview() {
    cabinetThemePaintPreviewNodes(cabinetThemeDraft, sp);
    renderCabinetThemeContrastHint(cabinetThemeDraft, canEdit);
    const cur = $('cabinet-theme-current');
    if (cur) {
      const t = (typeof ARMADA_THEMES !== 'undefined' && ARMADA_THEMES[cabinetThemeDraft.preset]) || null;
      cur.textContent = t && t.name ? t.name : 'Своя';
    }
    if (sp) {
      if (typeof cabinetThemeDraftIsDefault === 'function' && !cabinetThemeSaved && cabinetThemeDraftIsDefault()) {
        /* Нет сохранённой темы и черновик = «как по умолчанию» → возвращаем прежний вид
           (тёмно-зелёный/красный/Onest), а не «Светлую» тему. Иначе на /a при открытии
           «Оформления» у компании без темы сайдбар становился бы светлым. */
        if (typeof armadaApplyDefaultAppTheme === 'function') armadaApplyDefaultAppTheme();
        if (typeof armadaPaintAdminSidebarBrand === 'function') armadaPaintAdminSidebarBrand(sp);
      } else if (typeof armadaApplySpaceThemeForSpace === 'function') {
        const tmp = { ...sp, theme: cabinetThemeDraft };
        armadaApplySpaceThemeForSpace(tmp, 'cabinet');
      }
    }
  }

  const previewToggle = $('cabinet-theme-preview-toggle');
  const previewMobWrap = $('cabinet-theme-preview-mobile-inner');
  if (previewToggle && previewMobWrap) {
    previewToggle.onclick = () => {
      const open = previewMobWrap.hidden;
      previewMobWrap.hidden = !open;
      previewToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      previewToggle.textContent = open ? 'Как будет выглядеть ▴' : 'Как будет выглядеть ▾';
    };
  }

  const pickReadable = $('cabinet-theme-pick-readable');
  if (pickReadable) {
    pickReadable.onclick = () => {
      if (!canEdit) return;
      const resolved = typeof armadaResolvedThemeTokens === 'function' ? armadaResolvedThemeTokens(cabinetThemeDraft, 'cabinet') : null;
      const surf = resolved && resolved.preset ? resolved.preset.surface : '#FFFFFF';
      const acc = cabinetThemeDraft.accent || (resolved && resolved.preset ? resolved.preset.accent : '#E01F26');
      const next = typeof armadaSuggestReadableAccent === 'function' ? armadaSuggestReadableAccent(acc, surf) : acc;
      if (next) {
        cabinetThemeDraft.accent = next;
        if ($('cabinet-theme-accent')) $('cabinet-theme-accent').value = next;
        form.querySelectorAll('[data-accent]').forEach((x) => x.classList.toggle('on', x.dataset.accent === next));
        refreshPreview();
      }
    };
  }

  function readDraftFromForm() {
    const acc = ($('cabinet-theme-accent') && $('cabinet-theme-accent').value || '').trim();
    if (/^#?[0-9A-Fa-f]{6}$/.test(acc)) cabinetThemeDraft.accent = '#' + acc.replace('#', '').toUpperCase();
    else cabinetThemeDraft.accent = null;
    const font = $('cabinet-theme-font') && $('cabinet-theme-font').value;
    cabinetThemeDraft.font = font || null;
    const rad = ($('cabinet-theme-radius') && $('cabinet-theme-radius').value || '').trim();
    if (rad === '') cabinetThemeDraft.radius = null;
    else {
      const n = Number(rad);
      cabinetThemeDraft.radius = Number.isFinite(n) && n >= 0 && n <= 24 ? Math.round(n) : null;
    }
    cabinetThemeDraft.density = ($('cabinet-theme-density') && $('cabinet-theme-density').value) || 'normal';
    cabinetThemeDraft.applyTo = {
      cabinet: !!($('cabinet-theme-apply-cabinet') && $('cabinet-theme-apply-cabinet').checked),
      driver: !!($('cabinet-theme-apply-driver') && $('cabinet-theme-apply-driver').checked),
      portal: !!($('cabinet-theme-apply-portal') && $('cabinet-theme-apply-portal').checked),
      docs: false,
    };
    cabinetThemeDraft.driverTheme = ($('cabinet-theme-driver-theme') && $('cabinet-theme-driver-theme').value) || 'same';
  }

  form.querySelectorAll('[data-theme-preset]').forEach((b) => {
    b.onclick = () => {
      if (!canEdit) return;
      cabinetThemeDraft.preset = b.dataset.themePreset;
      form.querySelectorAll('[data-theme-preset]').forEach((x) => {
        const on = x === b;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      refreshPreview();
    };
  });
  form.querySelectorAll('[data-accent]').forEach((b) => {
    b.onclick = () => {
      if (!canEdit) return;
      cabinetThemeDraft.accent = b.dataset.accent;
      if ($('cabinet-theme-accent')) $('cabinet-theme-accent').value = cabinetThemeDraft.accent;
      form.querySelectorAll('[data-accent]').forEach((x) => x.classList.toggle('on', x === b));
      refreshPreview();
    };
  });
  const accIn = $('cabinet-theme-accent');
  if (accIn) accIn.oninput = () => {
    readDraftFromForm();
    refreshPreview();
  };
  ['cabinet-theme-font', 'cabinet-theme-radius', 'cabinet-theme-density', 'cabinet-theme-driver-theme'].forEach((id) => {
    const el = $(id);
    if (el) el.onchange = () => {
      readDraftFromForm();
      refreshPreview();
    };
  });
  ['cabinet-theme-apply-cabinet', 'cabinet-theme-apply-driver', 'cabinet-theme-apply-portal'].forEach((id) => {
    const el = $(id);
    if (el) el.onchange = () => {
      readDraftFromForm();
      refreshPreview(); // зоны применения в превью обновляются сразу
    };
  });

  const uploadBtn = $('cabinet-theme-logo-upload');
  const fileIn = $('cabinet-theme-logo-file');
  if (uploadBtn && fileIn) {
    uploadBtn.onclick = () => {
      if (!showSaveActions) return;
      fileIn.click();
    };
  }
  if (fileIn) {
    fileIn.onchange = async () => {
      if (!canEdit || !fileIn.files || !fileIn.files[0]) return;
      const st = $('cabinet-theme-status');
      try {
        const dataUrl = await armadaCompressImageFile(fileIn.files[0], 200 * 1024);
        cabinetThemeDraft.logo = dataUrl;
        cabinetThemePreserveDraft = true;
        if (st) st.textContent = 'Логотип загружен. Нажмите «Сохранить», чтобы записать в кабинет.';
        openCabinetSettings('theme');
      } catch (e) {
        if (st) st.textContent = 'Не удалось сжать логотип до 200 КБ.';
      }
      fileIn.value = '';
    };
  }
  const clr = $('cabinet-theme-logo-clear');
  if (clr) clr.onclick = () => {
    if (!canEdit) return;
    cabinetThemeDraft.logo = null;
    cabinetThemePreserveDraft = true;
    openCabinetSettings('theme');
  };
  const fromLogo = $('cabinet-theme-logo-color');
  if (fromLogo) {
    fromLogo.onclick = async () => {
      if (!canEdit || !cabinetThemeDraft.logo) return;
      const colors = await armadaColorsFromLogo(cabinetThemeDraft.logo, 3);
      if (colors[0]) {
        cabinetThemeDraft.accent = colors[0];
        if ($('cabinet-theme-accent')) $('cabinet-theme-accent').value = colors[0];
        refreshPreview();
      }
    };
  }

  return { readDraftFromForm, refreshPreview };
}
