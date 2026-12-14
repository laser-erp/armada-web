/* Функции из space-modules.js (defaultPlatformEntitlements, catalogHasFeature, catalogHasExchangeFeature, normalizePlatformEntitlementsCatalog …) — перенесено без изменений, фаза 7.4. Грузится ДО space-modules.js. */

function defaultPlatformEntitlements() {
  const features = SPACE_MODULE_IDS.map((key) => ({
    key,
    labelRu: SPACE_MODULE_LABELS[key] || key,
    roles: [OWNER_DRIVER_ROLE],
  }));
  const tariffs = [
    {
      id: 'owner_basic',
      role: OWNER_DRIVER_ROLE,
      labelRu: 'Базовый',
      modules: ['orders_earnings'],
      maxVehicles: 1,
      priceLabel: 'по решению',
    },
    {
      id: 'owner_medium',
      role: OWNER_DRIVER_ROLE,
      labelRu: 'Средний',
      modules: ['orders_earnings', 'fuel', 'docs', 'exchange'],
      maxVehicles: 3,
      priceLabel: 'по решению',
    },
    {
      id: 'owner_max',
      role: OWNER_DRIVER_ROLE,
      labelRu: 'Максимальный',
      modules: ['orders_earnings', 'fuel', 'docs', 'counterparties', 'maintenance', 'exchange', 'branding'],
      maxVehicles: 10,
      priceLabel: 'по решению',
    },
  ];
  return { version: 1, features, tariffs };
}

function catalogHasFeature(features, key) {
  return Array.isArray(features) && features.some((f) => f && String(f.key || '') === key);
}

function catalogHasExchangeFeature(features) {
  return catalogHasFeature(features, 'exchange');
}

/** Дополнить старый каталог из state (до модуля exchange). Не трогает явное снятие супером (exchange уже в features). */
function normalizePlatformEntitlementsCatalog(ent) {
  const def = defaultPlatformEntitlements();
  if (!ent || typeof ent !== 'object' || !Array.isArray(ent.tariffs) || !ent.tariffs.length) {
    return def;
  }
  const hadExchangeFeature = catalogHasExchangeFeature(ent.features);
  const hadBrandingFeature = catalogHasFeature(ent.features, 'branding');
  const features = Array.isArray(ent.features) ? ent.features.map((f) => ({ ...f })) : [];
  if (!hadExchangeFeature) {
    const ex = def.features.find((f) => f.key === 'exchange');
    if (ex) features.push({ ...ex });
  }
  if (!hadBrandingFeature) {
    const br = def.features.find((f) => f.key === 'branding');
    if (br) features.push({ ...br });
  }
  const superKnowsExchange = hadExchangeFeature;
  const superKnowsBranding = hadBrandingFeature;
  const tariffs = ent.tariffs.map((t) => {
    if (!t || typeof t !== 'object') return t;
    const id = String(t.id || '');
    const mods = Array.isArray(t.modules) ? t.modules.slice() : [];
    if (EXCHANGE_AUTO_TARIFF_IDS.has(id) && !mods.includes('exchange') && !superKnowsExchange) {
      mods.push('exchange');
    }
    if (BRANDING_AUTO_TARIFF_IDS.has(id) && !mods.includes('branding') && !superKnowsBranding) {
      mods.push('branding');
    }
    return { ...t, modules: mods };
  });
  return { ...ent, features, tariffs };
}

/** Каталог для резолвера: state или дефолт в памяти (без записи в state). */
function platformEntitlementsCatalog() {
  const cur = state.platform && state.platform.entitlements;
  if (cur && typeof cur === 'object' && Array.isArray(cur.tariffs) && cur.tariffs.length) {
    return normalizePlatformEntitlementsCatalog(cur);
  }
  return defaultPlatformEntitlements();
}

/** Записать каталог в state (конструктор супера). */
function ensurePlatformEntitlements() {
  if (!state.platform || typeof state.platform !== 'object') state.platform = {};
  const cur = state.platform.entitlements;
  if (!cur || typeof cur !== 'object' || !Array.isArray(cur.tariffs) || !cur.tariffs.length) {
    state.platform.entitlements = defaultPlatformEntitlements();
    return state.platform.entitlements;
  }
  if (!Array.isArray(cur.features)) cur.features = defaultPlatformEntitlements().features;
  const norm = normalizePlatformEntitlementsCatalog(cur);
  state.platform.entitlements = norm;
  return norm;
}

function normalizeProductTariffId(tariffId) {
  const id = String(tariffId || '').trim();
  if (!id) return '';
  return LEGACY_PRODUCT_TARIFF_IDS[id] || id;
}

function platformEntitlementTariffs(role) {
  const ent = platformEntitlementsCatalog();
  const r = String(role || OWNER_DRIVER_ROLE);
  return (ent.tariffs || []).filter((t) => t && String(t.role || '') === r);
}

function platformTariffById(tariffId) {
  const id = normalizeProductTariffId(tariffId);
  if (!id) return null;
  const ent = platformEntitlementsCatalog();
  return (ent.tariffs || []).find((t) => t && t.id === id) || null;
}

/** Минимальный тариф собственника-водителя, где включён модуль (для подсказок UI). */
function lowestOwnerTariffLabelWithModule(moduleKey) {
  const key = String(moduleKey || '').trim();
  if (!key) return '';
  const tariffs = platformEntitlementTariffs(OWNER_DRIVER_ROLE)
    .filter((t) => Array.isArray(t.modules) && t.modules.includes(key))
    .sort((a, b) => (Number(a.maxVehicles) || 0) - (Number(b.maxVehicles) || 0));
  const t = tariffs[0];
  return (t && t.labelRu) || '';
}

function spaceProductTariffById(tariffId) {
  return platformTariffById(tariffId);
}

function spaceProductTariffIdFromSpace(space) {
  if (!space || typeof space !== 'object') return null;
  const id = normalizeProductTariffId(space.productTariffId || space.ownerDriverTariffId || '');
  return id || null;
}

function normalizeModuleFlagsFromRaw(raw) {
  const out = {};
  SPACE_MODULE_IDS.forEach((mid) => {
    if (raw && typeof raw === 'object' && raw[mid] != null) out[mid] = !!raw[mid];
  });
  return out;
}

function allModulesOn() {
  const m = {};
  SPACE_MODULE_IDS.forEach((id) => {
    m[id] = !SPACE_MODULE_OPT_IN.includes(id);
  });
  return m;
}

/**
 * Пробный период частника: все модули до окончания (план 21.10, решение Евгения 02.11). Зеркало armada-api isOwnerTrialActive:
 * ownerTrial:true (ставит регистрация) или (без флага) ownerPilotEndsAt = ownerPaidUntil в пределах 31 дня от createdAt; ownerTrial:false — не пробный; срок не вышел.
 */
function ownerTrialActive(space, nowMs) {
  if (!space || typeof space !== 'object' || String(space.cabinetKind || '') !== 'owner_driver') return false;
  if (space.ownerTrial === false) return false;
  const pilot = space.ownerPilotEndsAt ? String(space.ownerPilotEndsAt).trim() : '';
  const paid = space.ownerPaidUntil ? String(space.ownerPaidUntil).trim() : '';
  if (space.ownerTrial !== true) {
    // старые регистрации без флага: даты равны и paid − createdAt ≤ 31 дня (продление оплаты сдвигает paid дальше)
    const created = space.createdAt ? new Date(space.createdAt).getTime() : NaN;
    const paidMs = new Date(paid).getTime();
    if (!(pilot && paid && pilot === paid) || !Number.isFinite(created) || !(paidMs - created <= 31 * 86400000)) return false;
  }
  const end = new Date(paid || pilot).getTime();
  return Number.isFinite(end) && (nowMs != null ? nowMs : Date.now()) <= end;
}
