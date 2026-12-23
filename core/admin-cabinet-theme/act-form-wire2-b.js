/* Функция admin-cabinet-theme.js (cabinetThemeWire2) — перенесено без изменений (разделение >200 строк). */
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
