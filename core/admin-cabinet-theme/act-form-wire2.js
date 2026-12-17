/* Экран темы кабинета (renderCabinetSettingsTheme): HTML формы и кнопки «Сохранить/Отмена/Сброс». Разделение 7.4, пачка 29 — код перенесён без изменений, локальные переменные переданы параметрами. */
function cabinetThemeRenderForm(form, ctx) {
  const { locked, layoutCls, previewHtml, presets, canEdit, logoPreview, showSaveActions, logoWarn, fontOpts } = ctx;
  const draft = cabinetThemeDraft || {};
  const curTheme = (typeof ARMADA_THEMES !== 'undefined' && ARMADA_THEMES[draft.preset]) || null;
  const curName = curTheme && curTheme.name ? curTheme.name : 'Своя';
  const phAccent = (curTheme && curTheme.accent) || '#E01F26';
  const canCustomize = canEdit;
  const dis = canCustomize ? '' : 'disabled';
  const applyItem = (id, checked, title, sub) => `<label class="check cabinet-theme-apply-item ct-apply-item">
      <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} ${dis} />
      <span class="ct-apply-text"><b>${esc(title)}</b><i>${esc(sub)}</i></span>
    </label>`;
  form.innerHTML = `
    <p class="cat-panel-hint ct-lead">Тема, цвет и логотип для кабинета, водителей и портала заказчика. Сайт и правовые страницы — всегда стиль АРМАДА.</p>
    ${locked ? `<p class="hint warn cabinet-theme-lock-banner">${esc(locked)}</p>` : ''}
    <div class="${layoutCls} cabinet-theme-layout ct-layout">
      <div class="cabinet-theme-preview-mobile ct-preview-mobile" id="cabinet-theme-preview-mobile">
        <button type="button" class="cabinet-theme-preview-toggle ct-preview-toggle" id="cabinet-theme-preview-toggle" aria-expanded="false">Как будет выглядеть ▾</button>
        <div class="cabinet-theme-preview-wrap ct-preview-wrap" id="cabinet-theme-preview-mobile-inner" hidden>${previewHtml}</div>
      </div>
      <div class="cabinet-theme-main ct-main">
        <section class="ct-card ct-card--presets">
          <header class="ct-card-head">
            <div>
              <h2 class="ct-card-title">Тема</h2>
              <p class="ct-card-sub">Готовый стиль кабинета: сайдбар, акцент, фон и шрифт. Выберите ближайший — цвет, шрифт и логотип можно уточнить ниже.</p>
            </div>
            <span class="ct-current" id="cabinet-theme-current" title="Выбранная тема">${esc(curName)}</span>
          </header>
          <div class="ct-card-body">
            <div class="cabinet-theme-presets ct-presets">${presets.map((id) => cabinetThemePresetTile(id, draft.preset)).join('')}</div>
          </div>
        </section>

        <section class="ct-card ct-card--color">
          <header class="ct-card-head">
            <div>
              <h2 class="ct-card-title">Цвет фирмы</h2>
              <p class="ct-card-sub">Кнопки, активная вкладка, активный пункт меню и ссылки. Проверим, читается ли текст на кнопке.</p>
            </div>
          </header>
          <div class="ct-card-body">
            <div class="cabinet-theme-colors ct-colors" id="cabinet-theme-colors"></div>
            <div class="ct-field-row">
              <label class="fld ct-fld"><span>Свой цвет (HEX)</span><input id="cabinet-theme-accent" type="text" inputmode="text" value="${esc(draft.accent || '')}" placeholder="${esc(phAccent)}" ${dis} /></label>
              <button type="button" class="secondary cabinet-theme-pick-readable ct-btn-inline" id="cabinet-theme-pick-readable" hidden style="width:auto">Подобрать читаемый</button>
            </div>
            <p id="cabinet-theme-contrast" class="hint ct-contrast"></p>
          </div>
        </section>

        <section class="ct-card ct-card--font">
          <header class="ct-card-head">
            <div>
              <h2 class="ct-card-title">Шрифт и форма</h2>
              <p class="ct-card-sub">Шрифт заголовков и текста, скругление углов и плотность интерфейса.</p>
            </div>
          </header>
          <div class="ct-card-body ct-grid ct-grid--3">
            <label class="fld ct-fld"><span>Шрифт</span><select id="cabinet-theme-font" ${dis}>${fontOpts}</select></label>
            <label class="fld ct-fld"><span>Скругление, px</span><input id="cabinet-theme-radius" type="text" inputmode="numeric" autocomplete="off" value="${draft.radius != null ? esc(String(draft.radius)) : ''}" placeholder="как в теме" ${dis} /></label>
            <label class="fld ct-fld"><span>Плотность</span><select id="cabinet-theme-density" ${dis}>
              <option value="compact"${draft.density === 'compact' ? ' selected' : ''}>Компактно</option>
              <option value="normal"${draft.density === 'normal' ? ' selected' : ''}>Обычно</option>
              <option value="roomy"${draft.density === 'roomy' ? ' selected' : ''}>Просторно</option>
            </select></label>
          </div>
        </section>

        <section class="ct-card ct-card--logo">
          <header class="ct-card-head">
            <div>
              <h2 class="ct-card-title">Логотип</h2>
              <p class="ct-card-sub">Показывается в сайдбаре кабинета и в шапке. Без своего логотипа остаётся фирменный знак АРМАДЫ.</p>
            </div>
          </header>
          <div class="ct-card-body">
            <div class="cabinet-theme-logo-row ct-logo-row">
              <div class="cabinet-theme-logo-box ct-logo-box">${logoPreview}</div>
              ${showSaveActions ? `<div class="cabinet-theme-logo-actions ct-logo-actions">
                <input type="file" id="cabinet-theme-logo-file" accept="image/*" hidden />
                <button type="button" class="secondary ct-btn" id="cabinet-theme-logo-upload">Загрузить</button>
                <button type="button" class="secondary ct-btn" id="cabinet-theme-logo-color" ${draft.logo ? '' : 'disabled'}>Взять цвет из логотипа</button>
                <button type="button" class="secondary ct-btn" id="cabinet-theme-logo-clear" ${draft.logo ? '' : 'disabled'}>Убрать</button>
              </div>` : ''}
            </div>
            ${logoWarn}
          </div>
        </section>

        ${typeof portalRoleLabelFieldHtml === 'function' ? `<section class="ct-card ct-card--sign">${portalRoleLabelFieldHtml(typeof cabinetThemeSpace === 'function' ? cabinetThemeSpace() : null, canEdit)}</section>` : ''}

        <section class="ct-card ct-card--apply">
          <header class="ct-card-head">
            <div>
              <h2 class="ct-card-title">Где применять</h2>
              <p class="ct-card-sub">Одна тема на компанию: отметьте, где показывать выбранное оформление.</p>
            </div>
          </header>
          <div class="ct-card-body">
            <div class="cabinet-theme-apply-list ct-apply-list">
              ${applyItem('cabinet-theme-apply-cabinet', draft.applyTo.cabinet, 'Кабинет логиста', 'Рабочий стол, заказы, справочники, настройки')}
              ${applyItem('cabinet-theme-apply-driver', draft.applyTo.driver, 'Водители', 'Кабинет водителя /v')}
              ${applyItem('cabinet-theme-apply-portal', draft.applyTo.portal, 'Портал заказчика', 'Кабинет заказчика /z и вход')}
            </div>
            <label class="fld ct-fld ct-fld--narrow"><span>Тема для водителей</span><select id="cabinet-theme-driver-theme" ${dis}>
              <option value="same"${draft.driverTheme === 'same' ? ' selected' : ''}>Как у кабинета</option>
              <option value="night"${draft.driverTheme === 'night' ? ' selected' : ''}>Ночь (тёмный)</option>
            </select></label>
          </div>
        </section>
      </div>

      <aside class="cabinet-theme-side ct-side" aria-label="Превью оформления">
        <section class="ct-card ct-card--preview">
          <header class="ct-card-head">
            <div>
              <h2 class="ct-card-title">Превью</h2>
              <p class="ct-card-sub">Обновляется сразу при выборе темы, цвета и шрифта.</p>
            </div>
          </header>
          <div class="ct-card-body">
            <div id="cabinet-theme-preview" class="ct-preview-box">${previewHtml}</div>
          </div>
        </section>
      </aside>
    </div>
    ${showSaveActions ? `<div class="row cabinet-theme-actions ct-actions">
      <button type="button" class="primary" id="cabinet-theme-save">Сохранить</button>
      <button type="button" class="secondary" id="cabinet-theme-cancel" style="width:auto">Отменить</button>
      <button type="button" class="secondary" id="cabinet-theme-reset" style="width:auto">Вернуть как было</button>
      <p id="cabinet-theme-status" class="hint ct-status" aria-live="polite"></p>
    </div>` : canEdit ? `<p id="cabinet-theme-status" class="hint ct-status" aria-live="polite"></p>` : `<div class="row cabinet-theme-actions ct-actions">
      <button type="button" class="secondary" id="cabinet-theme-cancel" style="width:auto">Закрыть</button>
      <p id="cabinet-theme-status" class="hint ct-status" aria-live="polite"></p>
    </div>`}`;
}
function cabinetThemeWire2(sp, canEdit, readDraftFromForm, refreshPreview) {
  if (typeof portalRoleLabelWireField === 'function') portalRoleLabelWireField();
  const saveBtn = $('cabinet-theme-save');
  if (saveBtn) {
    saveBtn.onclick = async () => {
      if (!canEdit) return;
      readDraftFromForm();
      const sp = cabinetThemeSpace();
      if (!sp || !sp.id) {
        cabinetThemeSetStatus('Не удалось определить кабинет. Обновите страницу (F5) и повторите.', true);
        return;
      }
      let idx = (state.spaces || []).findIndex((s) => s && s.id === sp.id);
      if (idx < 0) {
        state.spaces = state.spaces || [];
        state.spaces.unshift({ ...sp });
        idx = 0;
      }
      const norm = normalizeSpaceThemeConfig(cabinetThemeDraft);
      if (norm && cabinetThemeDraft.logo && !norm.logo) {
        cabinetThemeSetStatus('Логотип больше 200 КБ — сожмите файл и загрузите снова.', true);
        return;
      }
      state.spaces[idx] = { ...state.spaces[idx], theme: norm };
      const roleLbl = typeof portalRoleLabelFromForm === 'function' ? portalRoleLabelFromForm() : null;
      if (roleLbl !== null) state.spaces[idx].portalRoleLabel = roleLbl;
      cabinetThemeSaved = cloneThemeDraft(norm);
      if (typeof persistLocalOnly === 'function') persistLocalOnly();
      cabinetThemeSetStatus('Сохраняем на сервер…');
      saveBtn.disabled = true;
      let pushOk = true;
      let pushMsg = '';
      if (typeof persistCabinetSpaceImmediate === 'function') {
        const r = await persistCabinetSpaceImmediate(sp.id);
        pushOk = !!(r && r.ok);
        pushMsg = (r && r.message) || (r && r.err) || '';
      } else if (typeof persist === 'function') {
        persist();
      }
      saveBtn.disabled = false;
      const savedSpace = state.spaces[idx];
      if (typeof armadaApplySpaceThemeForSpace === 'function' && savedSpace) {
        armadaApplySpaceThemeForSpace(savedSpace, 'cabinet');
      }
      if (typeof armadaSyncEntryBranding === 'function') armadaSyncEntryBranding();
      if (!pushOk) {
        cabinetThemeSetStatus(pushMsg || 'Не удалось записать на сервер. Проверьте сеть и повторите.', true);
        return;
      }
      cabinetThemeSetStatus('Сохранено. Логотип в шапке кабинета, водителя и портала (если включено в оформлении).');
    };
  }
  const cancelBtn = $('cabinet-theme-cancel');
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      cabinetThemeDraft = cloneThemeDraft(cabinetThemeSaved || defaultSpaceThemeConfig());
      openCabinetSettings('theme');
      if (typeof armadaSyncEntryBranding === 'function') armadaSyncEntryBranding();
    };
  }
  const resetBtn = $('cabinet-theme-reset');
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (!canEdit) return;
      const sp = cabinetThemeSpace();
      if (!sp || !sp.id) {
        cabinetThemeSetStatus('Не удалось определить кабинет. Обновите страницу (F5).', true);
        return;
      }
      const idx = (state.spaces || []).findIndex((s) => s && s.id === sp.id);
      if (idx < 0) {
        cabinetThemeSetStatus('Кабинет не найден в данных. Обновите страницу (F5).', true);
        return;
      }
      const next = { ...state.spaces[idx] };
      delete next.theme;
      state.spaces[idx] = next;
      cabinetThemeSaved = null;
      cabinetThemeDraft = cloneThemeDraft(defaultSpaceThemeConfig());
      if (typeof persist === 'function') persist();
      if (typeof armadaSyncEntryBranding === 'function') armadaSyncEntryBranding();
      openCabinetSettings('theme');
    };
  }

  refreshPreview();
}
