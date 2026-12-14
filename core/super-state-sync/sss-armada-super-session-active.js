/* Функции из super-state-sync.js (armadaSuperSessionActive, armadaSuperOwnerFilter, armadaSuperFastWanted, armadaSuperSetLoading …) — перенесено без изменений, фаза 7.4. Грузится ДО super-state-sync.js. */

function armadaSuperSessionActive() {
  try {
    if (typeof armadaAdminIsSuperSession === 'function' && armadaAdminIsSuperSession()) return true;
  } catch (_) {}
  return false;
}

function armadaSuperOwnerFilter() {
  return (typeof state !== 'undefined' && state && state.adminOwnerFilter) || 'all';
}

function armadaSuperFastWanted() {
  if (!armadaSuperSessionActive()) return false;
  if (!API_BASE) return false;
  if (armadaSuperApiAvailable === false) return false;
  return true;
}

function armadaSuperSetLoading(on) {
  const el = document.getElementById('admin-topbar-cabinet');
  if (!el) return;
  if (on) el.classList.add('super-cabinet-loading');
  else el.classList.remove('super-cabinet-loading');
}

function armadaSuperCacheTouch(spaceId, payload) {
  if (!spaceId) return;
  if (armadaSuperSpaceCache.has(spaceId)) armadaSuperSpaceCache.delete(spaceId);
  armadaSuperSpaceCache.set(spaceId, {
    payload: structuredClone(payload),
    at: Date.now(),
  });
  while (armadaSuperSpaceCache.size > ARMADA_SUPER_SPACE_CACHE_MAX) {
    const first = armadaSuperSpaceCache.keys().next().value;
    armadaSuperSpaceCache.delete(first);
  }
}

function armadaSuperCacheGet(spaceId) {
  const row = armadaSuperSpaceCache.get(spaceId);
  return row ? row.payload : null;
}

function armadaSuperMergeHub(remote) {
  if (!remote || typeof remote !== 'object') return false;
  state.dataEpoch = Number(remote.dataEpoch) || Number(state.dataEpoch) || 0;
  if (remote.seq != null) state.seq = Number(remote.seq) || 0;
  state.spaces = Array.isArray(remote.spaces) ? remote.spaces.slice() : [];
  state.orders = Array.isArray(remote.orders) ? remote.orders.slice() : [];
  state.shifts = Array.isArray(remote.shifts) ? remote.shifts.slice() : [];
  state.drivers = [];
  state.vehicles = [];
  state.companies = [];
  state.customers = [];
  state.superHub = remote.superHub || null;
  state._superDataMode = 'hub';
  state._superGlobalsLoaded = false;
  if (typeof persistLocalOnly === 'function') persistLocalOnly();
  return true;
}

function armadaSuperMergeSpace(remote, spaceId) {
  if (!remote || typeof remote !== 'object' || !spaceId) return false;
  const sid = String(spaceId);
  function asArray(v) {
    return Array.isArray(v) ? v : [];
  }
  function replaceSpaceSlice(existing, incoming) {
    const keep = asArray(existing).filter((x) => x && String(x.spaceId || '') !== sid);
    return [...keep, ...asArray(incoming)];
  }
  const cabinetOnly =
    typeof superAdminCabinetViewActive === 'function' && superAdminCabinetViewActive();
  applyPayload(remote, { remoteSeq: true, remoteWinsAuth: true });
  if (cabinetOnly) {
    state.orders = asArray(remote.orders);
    state.shifts = asArray(remote.shifts);
    state.drivers = asArray(remote.drivers);
    state.vehicles = asArray(remote.vehicles);
    state.companies = asArray(remote.companies);
    state.customers = asArray(remote.customers);
  } else {
    state.orders = replaceSpaceSlice(state.orders, remote.orders);
    state.shifts = replaceSpaceSlice(state.shifts, remote.shifts);
    state.drivers = replaceSpaceSlice(state.drivers, remote.drivers);
    state.vehicles = replaceSpaceSlice(state.vehicles, remote.vehicles);
    state.companies = replaceSpaceSlice(state.companies, remote.companies);
    state.customers = replaceSpaceSlice(state.customers, remote.customers);
  }
  state.superHub = remote.superHub || { mode: 'space', spaceId: sid };
  state._superDataMode = 'space';
  if (typeof pruneLocalOrdersAbsentFromRemote === 'function') pruneLocalOrdersAbsentFromRemote(remote);
  if (typeof persistLocalOnly === 'function') persistLocalOnly();
  return true;
}

async function armadaFetchSuperApi(path, timeoutMs) {
  const res = await fetchArmadaApi(path, { headers: armadaApiJsonHeaders() }, timeoutMs || 25000);
  if (res.status === 404) {
    armadaSuperApiAvailable = false;
    return null;
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || data.message || `super state ${res.status}`);
  }
  armadaSuperApiAvailable = true;
  const data = await res.json();
  const payload = (data.record && data.record.payload != null) ? data.record.payload : data.payload;
  const id = (data.record && data.record.id != null) ? data.record.id : data.recordId || null;
  if (!payload) return null;
  return { id, payload, viaApi: true, superScope: true };
}

/**
 * Для fetchServerStateFromApi: undefined = обычный /state; объект = ответ; null = fallback.
 */
async function armadaTryFetchSuperScopedState(timeoutMs) {
  if (!armadaSuperFastWanted()) return undefined;
  const filter = armadaSuperOwnerFilter();
  if (filter === '_none') return undefined;
  if (filter === 'all') {
    return await armadaFetchSuperApi('/admin/super/hub', timeoutMs);
  }
  const cached = armadaSuperCacheGet(filter);
  if (cached) {
    return { id: pbRecordId, payload: structuredClone(cached), viaApi: true, superScope: true, cached: true };
  }
  const rec = await armadaFetchSuperApi(
    `/admin/super/spaces/${encodeURIComponent(filter)}/state`,
    timeoutMs
  );
  if (rec && rec.payload) armadaSuperCacheTouch(filter, rec.payload);
  return rec;
}

function armadaSuperMergeGlobalsFromPayload(p, reason) {
  if (!p || typeof p !== 'object') return false;
  if (Array.isArray(p.admins)) state.admins = p.admins.slice();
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
