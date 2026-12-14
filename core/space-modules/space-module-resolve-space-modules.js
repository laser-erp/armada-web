/* Функции из space-modules.js (resolveSpaceModules, resolveEntitlements, resolveMaxVehiclesForSpace, isOwnerDriverProductSpace …) — перенесено без изменений, фаза 7.4. Грузится ДО space-modules.js. */

/** Итоговые флаги модулей для space. Без тарифа/overrides — все true (Армада/МБН/Нечаев). */
function resolveSpaceModules(space) {
  if (!space || typeof space !== 'object') return allModulesOn();
  if (ownerTrialActive(space)) {
    const t = allModulesOn();
    SPACE_MODULE_IDS.forEach((id) => { if (!SPACE_MODULE_OPT_IN.includes(id)) t[id] = true; });
    const ov = normalizeModuleFlagsFromRaw(space.moduleOverrides);
    Object.keys(ov).forEach((id) => { t[id] = ov[id]; });
    return t;
  }

  const explicit = normalizeModuleFlagsFromRaw(space.modules);
  const overrides = normalizeModuleFlagsFromRaw(space.moduleOverrides);
  const hasExplicit = Object.keys(explicit).length > 0;
  const hasOverrides = Object.keys(overrides).length > 0;
  const tariffId = spaceProductTariffIdFromSpace(space);
  const tariff = tariffId ? platformTariffById(tariffId) : null;

  if (!hasExplicit && !hasOverrides && !tariff) return allModulesOn();

  const m = allModulesOn();
  if (tariff && Array.isArray(tariff.modules)) {
    SPACE_MODULE_IDS.forEach((id) => {
      m[id] = tariff.modules.includes(id);
    });
  }
  if (tariffId && EXCHANGE_AUTO_TARIFF_IDS.has(tariffId)) {
    m.exchange = true;
  }
  if (tariffId && BRANDING_AUTO_TARIFF_IDS.has(tariffId)) {
    m.branding = true;
  }
  Object.keys(explicit).forEach((id) => {
    m[id] = explicit[id];
  });
  Object.keys(overrides).forEach((id) => {
    m[id] = overrides[id];
  });
  return m;
}

function resolveEntitlements(role, space) {
  const r = String(role || OWNER_DRIVER_ROLE);
  const modules = resolveSpaceModules(space);
  const tariffId = space ? spaceProductTariffIdFromSpace(space) : null;
  const tariff = tariffId ? platformTariffById(tariffId) : null;
  const limitTariff = ownerTrialActive(space) ? (platformTariffById('owner_max') || tariff) : tariff; // на пробном — лимиты «Максимального»
  const maxVehicles = limitTariff && limitTariff.maxVehicles != null ? Number(limitTariff.maxVehicles) : null;
  return {
    role: r,
    modules,
    tariffId: tariff ? tariff.id : null,
    maxVehicles: Number.isFinite(maxVehicles) ? maxVehicles : null,
  };
}

function resolveMaxVehiclesForSpace(space, role) {
  return resolveEntitlements(role || OWNER_DRIVER_ROLE, space).maxVehicles;
}

function isOwnerDriverProductSpace(space) {
  return !!(space && String(space.cabinetKind || '') === 'owner_driver');
}

function ownerPaidUntilIsoFromSpace(space) {
  if (!isOwnerDriverProductSpace(space)) return null;
  const raw = space.ownerPaidUntil || space.ownerPilotEndsAt;
  if (!raw) return null;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) ? String(raw).trim() : null;
}

function ownerSubscriptionStatusForSpace(space, nowMs) {
  const iso = ownerPaidUntilIsoFromSpace(space);
  if (!iso) return { phase: 'none' };
  const now = nowMs != null ? nowMs : Date.now();
  const end = new Date(iso).getTime();
  const graceEnd = end + OWNER_SUBSCRIPTION_GRACE_MS;
  if (now <= end) {
    return {
      phase: 'active',
      iso,
      daysLeft: Math.max(0, Math.ceil((end - now) / 86400000)),
    };
  }
  if (now <= graceEnd) {
    return {
      phase: 'grace',
      iso,
      daysLeft: Math.max(0, Math.ceil((graceEnd - now) / 86400000)),
    };
  }
  return { phase: 'expired', iso };
}

function ownerPaidUntilLabelForSpace(space) {
  const iso = ownerPaidUntilIsoFromSpace(space);
  if (!iso) return '—';
  const fmt = typeof formatBillingDate === 'function' ? formatBillingDate(iso) : iso.slice(0, 10);
  const st = ownerSubscriptionStatusForSpace(space);
  if (st.phase === 'active') return `${fmt} (осталось ${st.daysLeft} дн.)`;
  if (st.phase === 'grace') return `${fmt} (льгота ${st.daysLeft} дн.)`;
  if (st.phase === 'expired') return `${fmt} (просрочено)`;
  return fmt;
}

function extendOwnerPaidUntilOnSpace(space, addDays) {
  if (!space) return;
  const days = Number(addDays) || 0;
  if (days <= 0) return;
  const iso = ownerPaidUntilIsoFromSpace(space);
  const baseMs = iso && new Date(iso).getTime() > Date.now() ? new Date(iso).getTime() : Date.now();
  const next = new Date(baseMs + days * 86400000).toISOString();
  space.ownerPaidUntil = next;
  space.ownerPilotEndsAt = next;
}

function setOwnerPaidUntilOnSpace(space, isoDate) {
  if (!space || !isoDate) return;
  const d = new Date(isoDate);
  if (!Number.isFinite(d.getTime())) return;
  space.ownerPaidUntil = d.toISOString();
  space.ownerPilotEndsAt = space.ownerPaidUntil;
}

function blockOwnerSubscriptionOnSpace(space) {
  if (!space) return;
  const past = new Date(Date.now() - 10 * 86400000).toISOString();
  space.ownerPaidUntil = past;
  space.ownerPilotEndsAt = past;
}

/** Лимит ТС по продуктовому тарифу собственника (не SaaS). */
function ownerDriverVehicleLimitGuard(space) {
  if (!isOwnerDriverProductSpace(space)) return { ok: true };
  const max = resolveMaxVehiclesForSpace(space, OWNER_DRIVER_ROLE);
  if (max == null || !Number.isFinite(max)) return { ok: true };
  const sid = space.id;
  const count = (state.vehicles || []).filter((v) => v && v.spaceId === sid).length;
  if (count < max) return { ok: true };
  const tariffId = spaceProductTariffIdFromSpace(space);
  const tariff = tariffId ? platformTariffById(tariffId) : null;
  const label = (tariff && tariff.labelRu) || 'Базовый';
  const word = max === 1 ? 'машина' : 'машин';
  return {
    ok: false,
    code: 'owner_vehicle_limit',
    message: `На тарифе ${label} — ${max} ${word}. Чтобы добавить ещё, смените тариф (заявка суперадмину).`,
    maxVehicles: max,
  };
}

function ownerDriverDriverLimitGuard(space) {
  if (!isOwnerDriverProductSpace(space)) return { ok: true };
  const max = resolveMaxVehiclesForSpace(space, OWNER_DRIVER_ROLE) ?? 1;
  const sid = space.id;
  const count = (state.drivers || []).filter((d) => d && d.spaceId === sid).length;
  if (count < max) return { ok: true };
  const tariffId = spaceProductTariffIdFromSpace(space);
  const label = tariffId ? (platformTariffById(tariffId) || {}).labelRu : 'Базовый';
  return {
    ok: false,
    code: 'owner_driver_limit',
    message: `На тарифе ${label || 'Базовый'} — не больше ${max} водител${max === 1 ? 'я' : 'ей'}. Смените тариф, чтобы расширить.`,
  };
}

function spaceModuleEnabled(space, moduleId) {
  const mid = String(moduleId || '').trim();
  if (!SPACE_MODULE_IDS.includes(mid)) return true;
  const flags = resolveSpaceModules(space);
  return flags[mid] !== false;
}

/** Функция внутри модуля; без явной записи — включена (фаза 6). */
function spaceFunctionEnabled(space, moduleId, functionId) {
  const mod = String(moduleId || '').trim();
  const fn = String(functionId || '').trim();
  if (!mod || !fn) return true;
  if (!spaceModuleEnabled(space, mod)) return false;
  const catalog = MODULE_FUNCTION_IDS[mod];
  if (!catalog || !catalog.includes(fn)) return true;
  const raw = space && space.moduleFunctions;
  if (!raw || typeof raw !== 'object') return true;
  const sub = raw[mod];
  if (!sub || typeof sub !== 'object') return true;
  if (sub[fn] == null) return true;
  return !!sub[fn];
}

function spaceIdForDriverCompany(companyId) {
  if (!companyId) return null;
  const co = typeof findCompanyById === 'function' ? findCompanyById(companyId) : null;
  return (co && co.spaceId) || null;
}
