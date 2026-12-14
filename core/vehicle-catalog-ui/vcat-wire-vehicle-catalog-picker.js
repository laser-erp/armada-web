/* Функции из vehicle-catalog-ui.js (wireVehicleCatalogPicker) — перенесено без изменений, фаза 7.4. Грузится ДО vehicle-catalog-ui.js. */

async function wireVehicleCatalogPicker(v, root) {
  if (!root || !v) return;
  const sel = root.querySelector('#vc-catalog-model');
  const manual = root.querySelector('#vc-catalog-manual');
  const resetBtn = root.querySelector('#vc-catalog-reset');
  if (!sel) return;
  const typ = vehicleCatalogType(v);
  const rows = await loadCatalogRows(typ);
  sel.innerHTML = catalogSelectHtml(rows, v.modelId || (v.crane && v.crane.modelId));
  sel.onchange = () => {
    const code = sel.value;
    if (!code) return;
    const rec = rows.find((r) => r.code === code);
    const manualMode = manual && manual.checked;
    applyCatalogRecord(v, rec, manualMode);
    if (typeof openVehicleCard === 'function') {
      openVehicleCard(v.id);
    }
  };
  if (manual) {
    manual.checked = !!v.catalogCorrectedByOwner;
    manual.onchange = () => {
      v.catalogCorrectedByOwner = manual.checked;
      if (v.crane) v.crane.correctedByOwner = manual.checked;
    };
  }
  if (resetBtn) {
    resetBtn.onclick = () => {
      const code = sel.value || v.modelId;
      const rec = rows.find((r) => r.code === code);
      if (!rec) return;
      applyCatalogRecord(v, rec, false);
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('veh-catalog-reset');
      if (typeof persist === 'function') persist();
      if (typeof openVehicleCard === 'function') openVehicleCard(v.id);
    };
  }
}
