/* Функции из vehicle-catalog-ui.js (setAddFieldLocked, toggleCatalogRefMarks, fillAddFormFromVehicle, wireOwnVehicleAddForm) — перенесено без изменений, фаза 7.4. Грузится ДО vehicle-catalog-ui.js. */

function setAddFieldLocked(root, locked, hint) {
  const ids = ['own-veh-body', 'own-veh-pay', 'own-veh-l', 'own-veh-w', 'own-veh-h', 'own-veh-floor'];
  ids.forEach((id) => {
    const el = root.querySelector('#' + id);
    if (!el) return;
    el.disabled = !!locked;
    el.classList.toggle('veh-add-locked', !!locked);
    if (locked) el.placeholder = ADD_FIELD_LOCKED_PLACEHOLDERS[id] || '—';
  });
  const st = root.querySelector('#own-veh-model-hint');
  if (st && locked) {
    st.textContent =
      hint ||
      'Укажите марку и модель в поле выше или нажмите «Скорректировать вручную»';
  }
}

function toggleCatalogRefMarks(root, on) {
  root.querySelectorAll('.catalog-ref-mark').forEach((el) => {
    el.style.display = on ? '' : 'none';
  });
}

function fillAddFormFromVehicle(root, v) {
  const set = (id, val) => {
    const el = root.querySelector('#' + id);
    if (el && val != null && val !== '') el.value = val;
  };
  set('own-veh-pay', v.payloadTons);
  set('own-veh-l', v.bodyLengthM);
  set('own-veh-w', v.bodyWidthM);
  set('own-veh-h', v.bodyHeightM);
  set('own-veh-floor', v.loadingFloorHeightM);
  const body = root.querySelector('#own-veh-body');
  if (body && v.bodyTypeId) body.value = v.bodyTypeId;
  if (body) body.dispatchEvent(new Event('change', { bubbles: true }));
}

async function wireOwnVehicleAddForm(root) {
  if (!root) return;
  const search = root.querySelector('#own-veh-model-search');
  const datalist = root.querySelector('#own-veh-model-list');
  const codeInp = root.querySelector('#own-veh-model-code');
  const manualBtn = root.querySelector('#own-veh-manual-toggle');
  const resetBtn = root.querySelector('#own-veh-catalog-reset');
  const customBtn = root.querySelector('#own-veh-custom-model');
  const bodySel = root.querySelector('#own-veh-body');
  if (!search || !datalist) return;

  const draft = { record: null, manual: false, customMode: false, rows: [], typ: 'truckModels' };

  async function reloadRows() {
    const bodyId = bodySel ? bodySel.value : '';
    draft.typ = catalogTypeForBodyTypeId(bodyId);
    draft.rows = await loadCatalogRows(draft.typ);
    datalist.innerHTML = draft.rows
      .map((r) => {
        const label = catalogLabel(r);
        return (
          '<option value="' +
          (typeof esc === 'function' ? esc(label) : label) +
          '" data-code="' +
          (typeof esc === 'function' ? esc(r.code) : r.code) +
          '"></option>'
        );
      })
      .join('');
  }

  function pickRecordBySearchText(text) {
    const t = String(text || '').trim().toLowerCase();
    if (!t) return null;
    return (
      draft.rows.find((r) => catalogLabel(r).toLowerCase() === t) ||
      draft.rows.find((r) => catalogLabel(r).toLowerCase().includes(t))
    );
  }

  function onModelPicked(rec) {
    draft.record = rec;
    if (codeInp) codeInp.value = rec ? rec.code : '';
    if (!rec) {
      setAddFieldLocked(root, true, '');
      toggleCatalogRefMarks(root, false);
      if (resetBtn) resetBtn.hidden = true;
      return;
    }
    const v = applyCatalogRecord({ plate: '' }, rec, draft.manual);
    fillAddFormFromVehicle(root, v);
    setAddFieldLocked(root, !draft.manual, draft.manual ? '' : 'Эталон из справочника');
    toggleCatalogRefMarks(root, !draft.manual);
    if (resetBtn) resetBtn.hidden = !draft.manual;
    const hint = root.querySelector('#own-veh-model-hint');
    if (hint) hint.textContent = catalogLabel(rec);
  }

  await reloadRows();
  setAddFieldLocked(root, true, '');

  if (bodySel) {
    bodySel.addEventListener('change', () => {
      reloadRows().then(() => {
        if (draft.record) {
          const still = draft.rows.find((r) => r.code === draft.record.code);
          if (!still) {
            draft.record = null;
            search.value = '';
            onModelPicked(null);
          }
        }
      });
    });
  }

  search.addEventListener('change', () => {
    const rec = pickRecordBySearchText(search.value);
    onModelPicked(rec);
  });
  search.addEventListener('blur', () => {
    const rec = pickRecordBySearchText(search.value);
    if (rec) onModelPicked(rec);
  });

  if (manualBtn) {
    manualBtn.onclick = () => {
      draft.manual = !draft.manual;
      manualBtn.classList.toggle('on', draft.manual);
      if (draft.record) {
        setAddFieldLocked(root, !draft.manual, draft.manual ? '' : 'Эталон из справочника');
        toggleCatalogRefMarks(root, !draft.manual);
        if (resetBtn) resetBtn.hidden = !draft.manual;
      } else if (draft.manual) {
        draft.customMode = true;
        setAddFieldLocked(root, false, '');
        toggleCatalogRefMarks(root, false);
      } else {
        setAddFieldLocked(root, true, '');
      }
    };
  }

  if (resetBtn) {
    resetBtn.onclick = () => {
      if (!draft.record) return;
      draft.manual = false;
      if (manualBtn) manualBtn.classList.remove('on');
      onModelPicked(draft.record);
    };
  }

  if (customBtn) {
    customBtn.style.display = isStagingHost() ? '' : 'none';
    customBtn.onclick = async () => {
      const make = prompt('Марка (например Scania)');
      if (!make) return;
      const model = prompt('Модель');
      if (!model) return;
      const typ = draft.typ;
      const data = { make: make.trim(), model: model.trim() };
      const rec = await postCustomCatalogRow(typ, data.make, data.model, data);
      if (!rec) {
        alert('Не удалось добавить в справочник (только staging API)');
        draft.customMode = true;
        setAddFieldLocked(root, false, '');
        search.value = make.trim() + ' ' + model.trim();
        return;
      }
      await reloadRows();
      draft.customMode = false;
      search.value = catalogLabel(rec);
      onModelPicked(rec);
    };
  }

  root._ownVehCatalogDraft = () => ({
    record: draft.record,
    manual: draft.manual,
    customMode: draft.customMode,
    buildVehicle(base) {
      let v = Object.assign({}, base);
      const bodyEl = root.querySelector('#own-veh-body');
      const bodyFromDom = bodyEl ? String(bodyEl.value || '').trim() : '';
      if (draft.record) {
        v = applyCatalogRecord(v, draft.record, draft.manual);
        v.catalogCorrectedByOwner = !!draft.manual;
      } else if (draft.customMode) {
        v.makeModel = (search.value || '').trim();
        v.catalogCorrectedByOwner = true;
      }
      if (bodyFromDom) v.bodyTypeId = bodyFromDom;
      else if (!String(v.bodyTypeId || '').trim() && String(base.bodyTypeId || '').trim()) {
        v.bodyTypeId = String(base.bodyTypeId).trim();
      }
      return v;
    },
  });
}
