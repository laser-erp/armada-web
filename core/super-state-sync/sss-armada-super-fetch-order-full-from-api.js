/* Функции из super-state-sync.js (armadaSuperFetchOrderFullFromApi, armadaSuperHydrateOrderIfNeeded, armadaSuperReloadForFilter) — перенесено без изменений, фаза 7.4. Грузится ДО super-state-sync.js. */

async function armadaSuperFetchOrderFullFromApi(orderId) {
  const id = String(orderId || '').trim();
  if (!id || !armadaAdminCanHydrateOrderFromApi()) return null;
  try {
    await ensureArmadaApiToken({});
    const res = await fetchArmadaApi(
      `/admin/super/orders/${encodeURIComponent(id)}`,
      { headers: armadaApiJsonHeaders() },
      45000
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || data.message || `super order ${res.status}`);
    }
    armadaSuperApiAvailable = true;
    const data = await res.json();
    const full = data.order;
    if (!full || !full.id) return null;
    // 16.12: у полного заказа снимаем маркеры slim; если запись в БД уже испорчена
    // (hubSlim:true), маркер оставляем — guard не пустит её в запись до восстановления.
    const storedProjection = full.hubSlim === true;
    const merged = { ...full };
    if (!storedProjection) {
      delete merged.hubSlim;
      delete merged.routeBrief;
    }
    const idx = (state.orders || []).findIndex((x) => x && x.id === id);
    if (idx >= 0) {
      const next = { ...state.orders[idx], ...merged };
      if (!storedProjection) {
        delete next.hubSlim;
        delete next.routeBrief;
      }
      state.orders[idx] = next;
    } else {
      state.orders.push(merged);
    }
    if (typeof persistLocalOnly === 'function') persistLocalOnly();
    return merged;
  } catch (err) {
    console.warn('super-state-sync fetch-order', err);
    return null;
  }
}

async function armadaSuperHydrateOrderIfNeeded(orderId) {
  const id = String(orderId || '').trim();
  if (!id) return false;
  if (!API_BASE) return true;
  if (!armadaAdminCanHydrateOrderFromApi()) return true;
  let o = (state.orders || []).find((x) => x && x.id === id);
  if (!o) {
    const filter = armadaSuperOwnerFilter();
    if (armadaSuperFastWanted() && filter && filter !== 'all' && filter !== '_none') {
      await armadaSuperReloadForFilter('hydrate-order-missing');
      o = (state.orders || []).find((x) => x && x.id === id);
    }
  }
  if (!o) {
    await armadaSuperFetchOrderFullFromApi(id);
    return !!(state.orders || []).find((x) => x && x.id === id);
  }
  if (!armadaSuperFastWanted() || !o.hubSlim) return true;
  const sid = String(o.spaceId || '').trim();
  if (!sid) {
    await armadaSuperFetchOrderFullFromApi(id);
    return true;
  }
  try {
    await ensureArmadaApiToken({});
    armadaSuperSpaceCache.delete(sid);
    let payload = null;
    const rec = await armadaFetchSuperApi(
      `/admin/super/spaces/${encodeURIComponent(sid)}/state`,
      45000
    );
    if (rec && rec.payload) {
      armadaSuperCacheTouch(sid, rec.payload);
      payload = rec.payload;
    }
    let full =
      payload && Array.isArray(payload.orders)
        ? payload.orders.find((x) => x && x.id === id)
        : null;
    if (!full) {
      await armadaSuperFetchOrderFullFromApi(id);
      return true;
    }
    // 16.12: маркеры снимаем только у полной записи; уже испорченную (hubSlim:true) не маскируем
    // под полную, иначе она снова уйдёт в запись. routeBrief у полного заказа не используется.
    const storedProjection = full.hubSlim === true;
    if (!storedProjection) {
      delete full.hubSlim;
      delete full.routeBrief;
    }
    const idx = state.orders.findIndex((x) => x && x.id === id);
    if (idx >= 0) state.orders[idx] = full;
    if (typeof persistLocalOnly === 'function') persistLocalOnly();
    return true;
  } catch (err) {
    console.warn('super-state-sync hydrate-order', err);
    await armadaSuperFetchOrderFullFromApi(id);
    return true;
  }
}

async function armadaSuperReloadForFilter(reason) {
  if (!armadaSuperFastWanted()) return false;
  const filter = armadaSuperOwnerFilter();
  const myToken = ++armadaSuperLoadToken;
  armadaSuperSetLoading(true);
  try {
    await ensureArmadaApiToken({});
    let rec = null;
    if (filter === 'all') {
      rec = await armadaFetchSuperApi('/admin/super/hub', 25000);
      if (rec && rec.payload) armadaSuperMergeHub(rec.payload);
    } else if (filter && filter !== '_none') {
      const cached = armadaSuperCacheGet(filter);
      if (cached) {
        armadaSuperMergeSpace(cached, filter);
        rec = { payload: cached };
      } else {
        rec = await armadaFetchSuperApi(
          `/admin/super/spaces/${encodeURIComponent(filter)}/state`,
          25000
        );
        if (rec && rec.payload) {
          armadaSuperCacheTouch(filter, rec.payload);
          armadaSuperMergeSpace(rec.payload, filter);
        }
      }
    }
    if (!rec) return false;
    if (rec.id) pbRecordId = rec.id;
    if (typeof touchSyncServerOk === 'function') touchSyncServerOk();
    if (typeof scheduleAdminRerender === 'function') scheduleAdminRerender();
    else if (typeof renderAdmin === 'function') renderAdmin();
    console.info('super-state-sync', reason || 'filter', filter);
    return true;
  } catch (err) {
    console.warn('super-state-sync', err);
    return false;
  } finally {
    if (myToken === armadaSuperLoadToken) armadaSuperSetLoading(false);
  }
}
