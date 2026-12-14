/* Функции из fleet-rates.js (ratesEntryToLegacyRates, legacyVehicleRatesToByTypeEntry, buildCompanyRatesByTypeFromVehicles, normalizeCompanyRatesByType …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */

function ratesEntryToLegacyRates(entry) {
  const e = entry || defaultRatesByTypeEntry('board');
  const city = e.city || {};
  const ic = e.intercity || {};
  const rates = defaultRates();
  rates.city.hourlyRate = city.hourlyRate;
  rates.city.includedKm = city.includedKm;
  rates.city.extraKmRate = city.extraKmRate;
  rates.city.shiftOptions = (city.shiftOptions || []).map(normalizeShiftOptionRow).filter(Boolean);
  rates.city.shiftOptions.forEach((row) => {
    const p = shiftOptionAmount(row);
    if (p != null) row.shift = p;
  });
  if (!rates.city.shiftOptions.length) rates.city.shiftOptions = defaultShiftOptions();
  rates.intercity.perKm = ic.perKm;
  rates.intercity.perKmLong = ic.perKmLong;
  const t = String(e.type || '');
  const sp = e.special && typeof e.special === 'object' ? e.special : {};
  const spHourly = sp.hourlyRate != null ? +sp.hourlyRate : city.hourlyRate;
  if (spHourly != null && !Number.isNaN(spHourly)) rates.special.hourlyRate = spHourly;
  if (sp.deliveryNote) rates.special.deliveryNote = String(sp.deliveryNote);
  else if (!rates.special.deliveryNote) {
    rates.special.deliveryNote = defaultSpecialBlockForType(t, spHourly).deliveryNote;
  }
  if (['manipulator', 'avtokran', 'tral'].includes(t)) {
    if (rates.special.hourlyRate == null) rates.special.hourlyRate = city.hourlyRate;
    rates.special.shiftOptions = rates.city.shiftOptions.slice();
  }
  return rates;
}

function legacyVehicleRatesToByTypeEntry(type, legacy) {
  const r = legacy || defaultRates();
  return normalizeRatesByTypeEntry({
    type,
    city: {
      hourlyRate: r.city.hourlyRate,
      includedKm: r.city.includedKm,
      extraKmRate: r.city.extraKmRate,
      shiftOptions: (r.city.shiftOptions || []).map(shiftOptionToCompanyFormat).filter(Boolean),
    },
    intercity: {
      perKm: r.intercity.perKm,
      perKmLong: r.intercity.perKmLong,
    },
    special: {
      hourlyRate: r.special && r.special.hourlyRate,
      deliveryNote: r.special && r.special.deliveryNote,
    },
  });
}

/** Первая машина каждого типа с own rates → companies[].ratesByType (без затирания уже заданных типов). */
function buildCompanyRatesByTypeFromVehicles(company, vehicles) {
  if (!company || !company.id) return false;
  const cid = String(company.id);
  let list = Array.isArray(company.ratesByType) ? company.ratesByType.slice() : [];
  const have = new Set(list.map((x) => x && x.type).filter(Boolean));
  let changed = false;
  const byTypeFirst = {};
  (vehicles || []).forEach((v) => {
    if (!v || String(v.companyId) !== cid) return;
    const t = String(v.bodyTypeId || v.vehicleClass || '').trim();
    if (!t || byTypeFirst[t]) return;
    if (v.rates == null || typeof v.rates !== 'object') return;
    byTypeFirst[t] = v;
  });
  Object.keys(byTypeFirst).forEach((t) => {
    if (have.has(t)) return;
    const entry = legacyVehicleRatesToByTypeEntry(t, normalizeVehicleRates(byTypeFirst[t]));
    if (entry) {
      list.push(entry);
      have.add(t);
      changed = true;
    }
  });
  if (changed) company.ratesByType = list;
  return changed;
}

function normalizeCompanyRatesByType(company, opts) {
  if (!company || typeof company !== 'object') return false;
  const fillAll = opts && opts.fillAllDefaults;
  let list = Array.isArray(company.ratesByType) ? company.ratesByType : [];
  let changed = false;
  const normalized = list
    .map((raw) => {
      const n = normalizeRatesByTypeEntry(raw);
      if (!n) {
        changed = true;
        return null;
      }
      if (raw.companyOverride) n.companyOverride = true;
      return n;
    })
    .filter(Boolean);
  if (normalized.length !== list.length) changed = true;
  list = normalized;
  if (fillAll && (company.roles || []).some((r) => r === 'own' || r === 'carrier')) {
    const seen = new Set(list.map((x) => x.type));
    RATES_BY_TYPE_IDS.forEach((id) => {
      if (!seen.has(id)) {
        list.push(defaultRatesByTypeEntry(id));
        changed = true;
      }
    });
  }
  company.ratesByType = list;
  return changed;
}

function companyRatesEntry(company, typeId) {
  if (!company || !Array.isArray(company.ratesByType)) return null;
  const t = String(typeId || '').trim();
  return company.ratesByType.find((x) => x && x.type === t) || null;
}

function resolveRatesForVehicle(vehicle, company) {
  if (vehicle && vehicle.rates && typeof vehicle.rates === 'object') {
    const r = normalizeVehicleRates(vehicle);
    if (vehicle.correctedByOwner) r.correctedByOwner = true;
    r._vehicleOverride = !!(
      vehicle.correctedByOwner ||
      (vehicle.rates && vehicle.rates.correctedByOwner) ||
      r.correctedByOwner
    );
    return r;
  }
  const typeId = String((vehicle && (vehicle.bodyTypeId || vehicle.vehicleClass)) || 'board').trim();
  const entry = company ? effectiveRatesByTypeEntry(company, typeId) : globalRatesEntryForType(typeId);
  const legacy = ratesEntryToLegacyRates(entry);
  legacy._inheritedFromCompany = !entry.companyOverride;
  legacy._inheritedFromCatalog = !entry.companyOverride && entry.inheritedFromCatalog;
  return legacy;
}

function vehicleForOrderPricing(order, companyId) {
  const vehicles =
    typeof state !== 'undefined' && state && Array.isArray(state.vehicles) ? state.vehicles : [];
  const cid = companyId || (order && order.ownCompanyId) || (order && order.carrierCompanyId);
  const typeIds = (order && order.vehicleTypeIds) || [];
  const typeId = typeIds[0] || (order && order.reqBodyType) || 'board';
  const plate = order && order.vehiclePlate;
  if (plate) {
    const byPlate = vehicles.find((v) => v && v.plate === plate && (!cid || v.companyId === cid));
    if (byPlate) return byPlate;
  }
  return (
    vehicles.find(
      (v) =>
        v &&
        (!cid || v.companyId === cid) &&
        (v.bodyTypeId === typeId || v.vehicleClass === typeId)
    ) || { bodyTypeId: typeId, vehicleClass: typeId, rates: null }
  );
}

function carrierBaseForOrder(order, company) {
  if (!order) return null;
  const co = company || null;
  const veh = vehicleForOrderPricing(order, co && co.id);
  const rates = resolveRatesForVehicle(veh, co);
  const vStub = Object.assign({}, veh, { rates });
  const dist = +(order.routeKm || order.routeDistanceKm || order.estimateKm) || 0;
  const trip = order.tripMode === 'intercity' || dist > 80 ? 'intercity' : 'city';
  const draft = Object.assign({}, order, { tripMode: trip, routeDistanceKm: dist || null });
  const base = basePriceFromRates(vStub, draft, dist);
  return base > 0 ? Math.round(base) : null;
}

function hourlyMinimumConfiguredForOrder(order, company) {
  if (!order || orderPricingMode(order) !== 'hourly') return true;
  const co = company || null;
  const veh = vehicleForOrderPricing(order, co && co.id);
  const rates = resolveRatesForVehicle(veh, co);
  const vStub = Object.assign({}, veh, { rates });
  const profile = vehicleRateProfile(vStub);
  const block = profile === 'special' ? rates.special : rates.city;
  return hourlyMinimumConfigured(block);
}

function normalizeVehicleFleetMeta(v) {
  if (!v) return v;
  if (v.rates === null) {
    v.rates = null;
  } else {
    v.rates = normalizeVehicleRates(v);
  }
  v.schedule = deepMerge(defaultSchedule(), v.schedule || {});
  if (!v.location) v.location = defaultLocation();
  if (!v.rating) v.rating = defaultRating();
  return v;
}
