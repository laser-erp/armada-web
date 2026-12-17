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
  // 17.12 P0 (инцидент staging 00:18): hub — ЧАСТИЧНЫЙ срез (slim spaces/orders, пустые
  // drivers/vehicles/companies/customers, без admins). Нельзя подменять им полный локальный state:
  // теряются adminId/ownCompanyId/portalSlug кабинетов, компании, парк и полные заказы, а
  // migrateSpaces по неполным spaces создавал dup-пространства для всех админов.
  // Мержим hub-срез в локальный state по id: локальные полные записи приоритетнее, недостающие — из hub.
  const arr = (v) => (Array.isArray(v) ? v : []);
  const mergeById = (existing, incoming, markSlim) => {
    const out = arr(existing).slice();
    const seen = new Map(out.filter((x) => x && x.id).map((x) => [x.id, x]));
    for (const item of arr(incoming)) {
      if (!item) continue;
      if (item.id && seen.has(item.id)) continue; // локальная (полная) запись важнее slim-проекции
      // 17.12 P0: добавленные из hub записи — slim-проекции. Помечаем `_hubSlim`: их нельзя
      // PATCH-ить в tenant API, создавать для них own-компании и пушить как полные (инцидент 01:06:
      // slim-space без ownCompanyId → ensureOwnCompanyForSpace создавал dup-компанию и PATCH /spaces).
      out.push(markSlim ? { ...item, _hubSlim: true } : item);
      if (item.id) seen.set(item.id, item);
    }
    return out;
  };
  state.spaces = mergeById(state.spaces, remote.spaces, true);
  state.orders = mergeById(state.orders, remote.orders, false);
  state.shifts = mergeById(state.shifts, remote.shifts, true);
  state.drivers = mergeById(state.drivers, remote.drivers);
  state.vehicles = mergeById(state.vehicles, remote.vehicles);
  state.companies = mergeById(state.companies, remote.companies);
  state.customers = mergeById(state.customers, remote.customers);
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
  // 17.12 P0 (инцидент staging 00:18): /admin/super/spaces/:id/state — ЧАСТИЧНЫЙ срез кабинета
  // (spaces/admins урезаны или пусты). Нельзя:
  //  - подменять state.spaces срезом (applyPayload) → migrateSpaces видит админов без их space и создаёт dup;
  //  - подменять state.admins срезом → теряются админы других кабинетов;
  //  - терять чужие кабинеты из orders/shifts/drivers/vehicles/companies/customers.
  // Сохраняем полные spaces/admins и меняем только срез выбранного кабинета.
  const keep = {
    spaces: asArray(state.spaces),
    admins: asArray(state.admins),
    orders: asArray(state.orders),
    shifts: asArray(state.shifts),
    drivers: asArray(state.drivers),
    vehicles: asArray(state.vehicles),
    companies: asArray(state.companies),
    customers: asArray(state.customers),
  };
  applyPayload(remote, { remoteSeq: true, remoteWinsAuth: true, superScopeApply: true });
  state.spaces = keep.spaces.length ? keep.spaces : asArray(state.spaces);
  state.admins = keep.admins.length ? keep.admins : asArray(state.admins);
  state.orders = replaceSpaceSlice(keep.orders, asArray(remote.orders));
  state.shifts = replaceSpaceSlice(keep.shifts, asArray(remote.shifts));
  // 17.12: пустой массив парка/компаний в срезе может означать «не загружено» (entity-режим без
  // соотв. коллекции) — не стираем локальные данные кабинета; непустой срез — источник правды.
  const mergeFleetSlice = (existing, incoming) => {
    const incomingArr = asArray(incoming);
    return incomingArr.length ? replaceSpaceSlice(existing, incomingArr) : asArray(existing);
  };
  state.drivers = mergeFleetSlice(keep.drivers, remote.drivers);
  state.vehicles = mergeFleetSlice(keep.vehicles, remote.vehicles);
  state.companies = mergeFleetSlice(keep.companies, remote.companies);
  state.customers = mergeFleetSlice(keep.customers, remote.customers);
  state.superHub = remote.superHub || { mode: 'space', spaceId: sid };
  state._superDataMode = 'space';
  // Удалённые заказы выбранного кабинета убираем (remote — истина в его скоупе), чужие не трогаем.
  if (Array.isArray(remote.orders)) {
    const remoteIds = new Set(remote.orders.filter((o) => o && o.id).map((o) => o.id));
    const keepOrder = (o) => {
      if (!o || !o.id) return false;
      if (String(o.spaceId || '') !== sid) return true;
      if (remoteIds.has(o.id)) return true;
      return typeof orderPreserveOnServerPrune === 'function' ? orderPreserveOnServerPrune(o) : false;
    };
    state.orders = state.orders.filter(keepOrder);
    asArray(state.shifts).forEach((s) => {
      if (s && Array.isArray(s.orders)) s.orders = s.orders.filter(keepOrder);
    });
    if (state.shift && Array.isArray(state.shift.orders)) state.shift.orders = state.shift.orders.filter(keepOrder);
  }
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
