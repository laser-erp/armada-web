/* Функции из fleet-rates.js (shiftOptionToCompanyFormat, defaultSpecialBlockForType, defaultRatesByTypeEntry, mergeRatesByTypeEntry …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */

function shiftOptionToCompanyFormat(raw) {
  const n = normalizeShiftOptionRow(raw);
  if (!n) return null;
  const price = shiftOptionAmount(raw);
  const out = {
    workHours: n.workHours,
    deliveryHours: n.deliveryHours,
    price: price != null && !Number.isNaN(price) ? price : null,
  };
  if (n.isMinimum) out.isMinimum = true;
  return out;
}

function defaultSpecialBlockForType(type, cityHourly) {
  const t = String(type || 'board').trim();
  const hourly = cityHourly != null ? +cityHourly : null;
  let deliveryNote = DEFAULT_SPECIAL_DELIVERY_NOTE;
  if (t === 'tral') deliveryNote = 'Доставка негабарита — отдельно, по факту';
  if (t === 'avtokran') deliveryNote = 'Доставка от базы — по фактическому пробегу, не более 100 км';
  return {
    hourlyRate: hourly,
    deliveryNote,
  };
}

function defaultRatesByTypeEntry(type) {
  const t = String(type || 'board').trim() || 'board';
  const isSpecType = ['manipulator', 'avtokran', 'tral'].includes(t);
  if (t === 'board') {
    const cityHourly = 2250;
    return {
      type: t,
      city: {
        hourlyRate: cityHourly,
        includedKm: 35,
        extraKmRate: 35,
        shiftOptions: [
          { workHours: 5, deliveryHours: 1, price: 18000 },
          { workHours: 7, deliveryHours: 1, price: 22000 },
        ],
      },
      intercity: { perKm: 87, perKmLong: 70 },
      special: defaultSpecialBlockForType(t, cityHourly),
    };
  }
  const cityHourly = isSpecType ? 3500 : 2000;
  return {
    type: t,
    city: {
      hourlyRate: cityHourly,
      includedKm: 30,
      extraKmRate: 32,
      shiftOptions: [{ workHours: 4, deliveryHours: 1, price: isSpecType ? 28000 : 16000 }],
    },
    intercity: { perKm: 80, perKmLong: 65 },
    special: defaultSpecialBlockForType(t, cityHourly),
  };
}

function mergeRatesByTypeEntry(base, patch) {
  if (!patch) return base;
  const out = Object.assign({}, base, { type: base.type || patch.type });
  const bc = base.city || {};
  const pc = patch.city || {};
  out.city = Object.assign({}, bc, {
    hourlyRate: pc.hourlyRate != null ? pc.hourlyRate : bc.hourlyRate,
    includedKm: pc.includedKm != null ? pc.includedKm : bc.includedKm,
    extraKmRate: pc.extraKmRate != null ? pc.extraKmRate : bc.extraKmRate,
    kmPerDeliveryHour: pc.kmPerDeliveryHour != null ? pc.kmPerDeliveryHour : bc.kmPerDeliveryHour,
    outsideKadPolicy: pc.outsideKadPolicy || bc.outsideKadPolicy,
    shiftOptions: pc.shiftOptions && pc.shiftOptions.length ? pc.shiftOptions : bc.shiftOptions,
  });
  const bi = base.intercity || {};
  const pi = patch.intercity || {};
  out.intercity = Object.assign({}, bi, {
    perKm: pi.perKm != null ? pi.perKm : bi.perKm,
    perKmLong: pi.perKmLong != null ? pi.perKmLong : bi.perKmLong,
  });
  if (patch.companyOverride) out.companyOverride = true;
  if (patch.catalogCode) out.catalogCode = patch.catalogCode;
  return out;
}

function catalogRecordToRatesEntry(rec) {
  if (!rec || typeof rec !== 'object') return null;
  const d = rec.data && typeof rec.data === 'object' ? rec.data : {};
  const type = String(d.vehicleType || rec.group || '').trim();
  if (!type) return null;
  const rates = d.rates && typeof d.rates === 'object' ? d.rates : {};
  const city = rates.city && typeof rates.city === 'object' ? rates.city : {};
  const ic = rates.intercity && typeof rates.intercity === 'object' ? rates.intercity : {};
  const shiftOpts = Array.isArray(city.shiftOptions)
    ? city.shiftOptions.map(shiftOptionToCompanyFormat).filter(Boolean)
    : [];
  return normalizeRatesByTypeEntry({
    type,
    catalogCode: rec.code,
    city: {
      hourlyRate: city.hourlyRate,
      includedKm: city.includedKm,
      extraKmRate: city.extraKmRate,
      kmPerDeliveryHour: city.kmPerDeliveryHour,
      shiftOptions: shiftOpts,
      outsideKadPolicy: city.outsideKadPolicy,
    },
    intercity: ic,
  });
}

function globalRatesEntryForType(typeId) {
  const t = String(typeId || 'board').trim() || 'board';
  const rules = getCatalogTariffRules();
  const match = rules.find((r) => {
    const d = (r && r.data) || {};
    return String(d.vehicleType || r.group || '').trim() === t;
  });
  if (match) {
    const e = catalogRecordToRatesEntry(match);
    if (e) return Object.assign(e, { inheritedFromCatalog: true });
  }
  return Object.assign(defaultRatesByTypeEntry(t), { inheritedFromCatalog: true });
}

function companyTypeOverrideEntry(company, typeId) {
  if (!company || !Array.isArray(company.ratesByType)) return null;
  const t = String(typeId || '').trim();
  const row = company.ratesByType.find((x) => x && x.type === t);
  if (!row) return null;
  if (!row.companyOverride && !company.ratesCorrectedByOwner) return null;
  const n = normalizeRatesByTypeEntry(row);
  if (n) n.companyOverride = true;
  return n;
}

function effectiveRatesByTypeEntry(company, typeId) {
  const base = globalRatesEntryForType(typeId);
  const ov = companyTypeOverrideEntry(company, typeId);
  if (!ov) return base;
  return mergeRatesByTypeEntry(base, ov);
}

function normalizeRatesByTypeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = String(raw.type || '').trim();
  if (!type) return null;
  const cityRaw = raw.city && typeof raw.city === 'object' ? raw.city : {};
  const icRaw = raw.intercity && typeof raw.intercity === 'object' ? raw.intercity : {};
  const shiftOpts = Array.isArray(cityRaw.shiftOptions)
    ? cityRaw.shiftOptions.map(shiftOptionToCompanyFormat).filter(Boolean)
    : [];
  const spRaw = raw.special && typeof raw.special === 'object' ? raw.special : {};
  const cityHourly = cityRaw.hourlyRate != null ? +cityRaw.hourlyRate : null;
  const spHourly = spRaw.hourlyRate != null ? +spRaw.hourlyRate : cityHourly;
  const spNote =
    spRaw.deliveryNote != null && String(spRaw.deliveryNote).trim()
      ? String(spRaw.deliveryNote).trim()
      : defaultSpecialBlockForType(type, spHourly).deliveryNote;
  const out = {
    type,
    city: {
      hourlyRate: cityHourly,
      includedKm: cityRaw.includedKm != null ? +cityRaw.includedKm : null,
      extraKmRate: cityRaw.extraKmRate != null ? +cityRaw.extraKmRate : null,
      kmPerDeliveryHour: cityRaw.kmPerDeliveryHour != null ? +cityRaw.kmPerDeliveryHour : null,
      outsideKadPolicy: cityRaw.outsideKadPolicy,
      shiftOptions: shiftOpts,
    },
    intercity: {
      perKm: icRaw.perKm != null ? +icRaw.perKm : null,
      perKmLong: icRaw.perKmLong != null ? +icRaw.perKmLong : null,
    },
    special: {
      hourlyRate: spHourly,
      deliveryNote: spNote,
    },
  };
  if (raw.companyOverride) out.companyOverride = true;
  if (raw.catalogCode) out.catalogCode = raw.catalogCode;
  return out;
}
