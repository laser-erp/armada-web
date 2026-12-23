/* Функции super-state-sync (armadaSuperMergeGlobalsFromPayload, armadaSuperLoadGlobalsIfHub, armadaAdminCanHydrateOrderFromApi) — перенесено без изменений (разделение >200 строк). */
function armadaSuperMergeGlobalsFromPayload(p, reason) {
  if (!p || typeof p !== 'object') return false;
  // 17.12 P0: globals не должен стирать локальных админов пустым списком (monolith без admins в
  // entity-режиме) и не трогает spaces/companies/orders. Полный список админов — источник правды.
  if (Array.isArray(p.admins) && p.admins.length) state.admins = p.admins.slice();
  if (p.settings && typeof p.settings === 'object') {
    state.settings = Object.assign({}, state.settings || {}, p.settings);
  }
  if (p.billing && typeof p.billing === 'object') state.billing = p.billing;
  if (p.finance && typeof p.finance === 'object') {
    state.finance = Object.assign({}, state.finance || {}, p.finance);
  }
  if (Array.isArray(p.customerPortalLeads)) state.customerPortalLeads = p.customerPortalLeads.slice();
  if (Array.isArray(p.selfSignupLeads)) state.selfSignupLeads = p.selfSignupLeads.slice();
  if (Array.isArray(p.invoices)) state.invoices = p.invoices.slice();
  if (Array.isArray(p.opsLog)) state.opsLog = p.opsLog.slice();
  if (p.epdBySpace && typeof p.epdBySpace === 'object') state.epdBySpace = p.epdBySpace;
  if (p.docTemplates && typeof p.docTemplates === 'object') {
    if (typeof applyDocTemplatesPayload === 'function') applyDocTemplatesPayload(p.docTemplates);
    else state.docTemplates = p.docTemplates;
  }
  if (Array.isArray(p.catalogs)) state.catalogs = p.catalogs.slice();
  state._superGlobalsLoaded = true;
  if (typeof persistLocalOnly === 'function') persistLocalOnly();
  console.info('super-state-sync', 'globals', reason || '');
  return true;
}

async function armadaSuperLoadGlobalsIfHub(reason) {
  if (!armadaSuperFastWanted()) return true;
  if ((state.adminOwnerFilter || 'all') !== 'all') return true;
  if (state._superDataMode !== 'hub') return true;
  if (state._superGlobalsLoaded) return true;
  try {
    await ensureArmadaApiToken({});
    const res = await fetchArmadaApi('/admin/super/globals', { headers: armadaApiJsonHeaders() }, 45000);
    if (res.status === 404) {
      const legacy = await fetchArmadaApi('/state', { headers: armadaApiJsonHeaders() }, 120000);
      if (!legacy.ok) return false;
      const legacyData = await legacy.json();
      const p = (legacyData.record && legacyData.record.payload != null)
        ? legacyData.record.payload
        : legacyData.payload;
      if (!p || typeof p !== 'object') return false;
      return armadaSuperMergeGlobalsFromPayload(p, reason);
    }
    if (!res.ok) return false;
    const data = await res.json();
    const p = (data.record && data.record.payload != null) ? data.record.payload : data.payload;
    if (!p || typeof p !== 'object') return false;
    return armadaSuperMergeGlobalsFromPayload(p, reason);
  } catch (err) {
    console.warn('super-state-sync globals', err);
    return false;
  }
}

function armadaAdminCanHydrateOrderFromApi() {
  if (!API_BASE) return false;
  return typeof armadaAdminIsSuperSession === 'function' && armadaAdminIsSuperSession();
}
