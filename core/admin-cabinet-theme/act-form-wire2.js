/* Экран темы кабинета (renderCabinetSettingsTheme): HTML формы и кнопки «Сохранить/Отмена/Сброс». Разделение 7.4, пачка 29 — код перенесён без изменений, локальные переменные переданы параметрами. */
function cabinetThemeRenderForm(form, ctx) {
  const { locked, layoutCls, previewHtml, presets, canEdit, logoPreview, showSaveActions, logoWarn, fontOpts } = ctx;
  form.innerHTML = `
    <p class="cat-panel-hint">Тема, цвет и логотип для кабинета, водителей и портала заказчика. Сайт и правовые страницы — всегда стиль АРМАДА.</p>
    ${locked ? `<p class="hint warn cabinet-theme-lock-banner">${esc(locked)}</p>` : ''}
    <div class="${layoutCls}">
      <div class="cabinet-theme-preview-mobile" id="cabinet-theme-preview-mobile">
        <button type="button" class="cabinet-theme-preview-toggle" id="cabinet-theme-preview-toggle" aria-expanded="false">Как будет выглядеть ▾</button>
        <div class="cabinet-theme-preview-wrap" id="cabinet-theme-preview-mobile-inner" hidden>${previewHtml}</div>
      </div>
      <div class="cabinet-theme-main">
        <h4 class="form-section-title">Основа</h4>
        <div class="cabinet-theme-presets">${presets.map((id) => cabinetThemePresetTile(id, cabinetThemeDraft.preset)).join('')}</div>
        <h4 class="form-section-title">Цвет фирмы</h4>
        <div class="cabinet-theme-colors" id="cabinet-theme-colors"></div>
        <label class="fld"><span>Свой цвет</span><input id="cabinet-theme-accent" type="text" inputmode="text" value="${esc(cabinetThemeDraft.accent || '')}" placeholder="#E01F26" ${canEdit ? '' : 'disabled'} /></label>
        <p id="cabinet-theme-contrast" class="hint"></p>
        <button type="button" class="secondary cabinet-theme-pick-readable" id="cabinet-theme-pick-readable" hidden style="width:auto;margin-bottom:8px">Подобрать читаемый</button>
        <h4 class="form-section-title">Логотип</h4>
        <div class="cabinet-theme-logo-row">
          <div class="cabinet-theme-logo-box">${logoPreview}</div>
          ${showSaveActions ? `<div class="cabinet-theme-logo-actions">
            <input type="file" id="cabinet-theme-logo-file" accept="image/*" hidden />
            <button type="button" class="secondary" id="cabinet-theme-logo-upload" style="width:auto">Загрузить</button>
            <button type="button" class="secondary" id="cabinet-theme-logo-color" style="width:auto" ${cabinetThemeDraft.logo ? '' : 'disabled'}>Взять цвет из логотипа</button>
            <button type="button" class="secondary" id="cabinet-theme-logo-clear" style="width:auto" ${cabinetThemeDraft.logo ? '' : 'disabled'}>Убрать</button>
          </div>` : ''}
        </div>
        ${logoWarn}
        ${typeof portalRoleLabelFieldHtml === 'function' ? portalRoleLabelFieldHtml(typeof cabinetThemeSpace === 'function' ? cabinetThemeSpace() : null, canEdit) : ''}
        <h4 class="form-section-title">Шрифт и форма</h4>
        <label class="fld"><span>Шрифт</span><select id="cabinet-theme-font" ${canEdit ? '' : 'disabled'}>${fontOpts}</select></label>
        <label class="fld"><span>Скругление, px</span><input id="cabinet-theme-radius" type="text" inputmode="numeric" autocomplete="off" value="${cabinetThemeDraft.radius != null ? esc(String(cabinetThemeDraft.radius)) : ''}" placeholder="как в теме" ${canEdit ? '' : 'disabled'} /></label>
        <label class="fld"><span>Плотность</span><select id="cabinet-theme-density" ${canEdit ? '' : 'disabled'}>
          <option value="compact"${cabinetThemeDraft.density === 'compact' ? ' selected' : ''}>Компактно</option>
          <option value="normal"${cabinetThemeDraft.density === 'normal' ? ' selected' : ''}>Обычно</option>
          <option value="roomy"${cabinetThemeDraft.density === 'roomy' ? ' selected' : ''}>Просторно</option>
        </select></label>
        <h4 class="form-section-title">Где применять</h4>
        <div class="cabinet-theme-apply-list">
          <label class="check cabinet-theme-apply-item"><input type="checkbox" id="cabinet-theme-apply-cabinet" ${cabinetThemeDraft.applyTo.cabinet ? 'checked' : ''} ${canEdit ? '' : 'disabled'} /><span>Кабинет логиста</span></label>
          <label class="check cabinet-theme-apply-item"><input type="checkbox" id="cabinet-theme-apply-driver" ${cabinetThemeDraft.applyTo.driver ? 'checked' : ''} ${canEdit ? '' : 'disabled'} /><span>Водители</span></label>
          <label class="check cabinet-theme-apply-item"><input type="checkbox" id="cabinet-theme-apply-portal" ${cabinetThemeDraft.applyTo.portal ? 'checked' : ''} ${canEdit ? '' : 'disabled'} /><span>Портал заказчика</span></label>
        </div>
        <label class="fld"><span>Тема для водителей</span><select id="cabinet-theme-driver-theme" ${canEdit ? '' : 'disabled'}>
          <option value="same"${cabinetThemeDraft.driverTheme === 'same' ? ' selected' : ''}>Как у кабинета</option>
          <option value="night"${cabinetThemeDraft.driverTheme === 'night' ? ' selected' : ''}>Ночь (тёмный)</option>
        </select></label>
      </div>
      <aside class="cabinet-theme-side" aria-label="Превью оформления">
        <h4 class="form-section-title">Превью</h4>
        <div id="cabinet-theme-preview">${previewHtml}</div>
      </aside>
    </div>
    ${showSaveActions ? `<div class="row cabinet-theme-actions" style="gap:8px;margin-top:16px;flex-wrap:wrap">
      <button type="button" class="primary" id="cabinet-theme-save">Сохранить</button>
      <button type="button" class="secondary" id="cabinet-theme-cancel" style="width:auto">Отменить</button>
      <button type="button" class="secondary" id="cabinet-theme-reset" style="width:auto">Вернуть как было</button>
    </div>` : canEdit ? '' : `<div class="row cabinet-theme-actions" style="gap:8px;margin-top:16px"><button type="button" class="secondary" id="cabinet-theme-cancel" style="width:auto">Закрыть</button></div>`}
    <p id="cabinet-theme-status" class="hint" aria-live="polite"></p>`;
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
