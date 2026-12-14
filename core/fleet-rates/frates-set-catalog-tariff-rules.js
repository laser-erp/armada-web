/* Функции из fleet-rates.js (setCatalogTariffRules, getCatalogTariffRules, shiftRow, defaultShiftOptions …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */
function setCatalogTariffRules(rows) {
  _catalogTariffRules = Array.isArray(rows) ? rows : null;
}
function getCatalogTariffRules() {
  return _catalogTariffRules || [];
}

function shiftRow(code, workHours, deliveryHours, shift) {
  const row = { code, workHours, deliveryHours, shift: shift != null ? shift : null };
  if (shift != null && +shift > 0) row.price = +shift;
  return row;
}

function defaultShiftOptions() {
  return [
    shiftRow('3+1', 3, 1, null),
    shiftRow('4+1', 4, 1, null),
    shiftRow('5+1', 5, 1, null),
    shiftRow('7+1', 7, 1, null),
  ];
}

function defaultCityBlock() {
  return {
    hourlyRate: null,
    kmPerDeliveryHour: null,
    includedKm: null,
    extraKmRate: null,
    shiftOptions: defaultShiftOptions().map((r) => Object.assign({}, r)),
    outsideKadPolicy: { type: null, description: null, extraHours: null, fixedAmount: null },
    minimumPolicy: { type: null, hours: null, amount: null },
  };
}

function defaultRates() {
  return {
    city: defaultCityBlock(),
    intercity: {
      perKm: null,
      perKmLong: null,
      minimum: null,
      distanceCalculation: 'one_way_x2',
      loadingIncluded: false,
      extraConditions: null,
    },
    special: {
      hourlyRate: null,
      kmPerDeliveryHour: null,
      includedKm: null,
      extraKmRate: null,
      shiftOptions: defaultShiftOptions().map((r) => Object.assign({}, r)),
      outsideKadPolicy: { type: null, description: null, extraHours: null, fixedAmount: null },
      deliveryNote: null,
    },
    urgencyMultipliers: {
      standard: 1.0,
      urgent: 1.3,
      very_urgent: 1.5,
      night: 1.4,
      weekend: 1.25,
      holiday: 1.75,
    },
    minSurcharge: 3000,
    correctedByOwner: false,
    marketRateCode: null,
  };
}

function defaultSchedule() {
  const day = (start, end) => ({ start, end });
  return {
    template: {
      monday: day('08:00', '20:00'),
      tuesday: day('08:00', '20:00'),
      wednesday: day('08:00', '20:00'),
      thursday: day('08:00', '20:00'),
      friday: day('08:00', '20:00'),
      saturday: day('10:00', '16:00'),
      sunday: null,
    },
    exceptions: [],
  };
}

function defaultLocation() {
  return {
    lat: 59.9343,
    lng: 30.3351,
    updatedAt: new Date().toISOString(),
    source: 'base_address',
  };
}

function defaultRating(seed) {
  const s = seed || {};
  return {
    score: s.score != null ? s.score : 4.5,
    totalOrders: s.totalOrders != null ? s.totalOrders : 0,
    completedOnTime: s.completedOnTime != null ? s.completedOnTime : 0,
    cancellations: s.cancellations != null ? s.cancellations : 0,
    cancellationRate: s.cancellationRate != null ? s.cancellationRate : 0,
    lastCancellation: s.lastCancellation || null,
  };
}

function defaultAcceptanceRules() {
  return {
    cutOffTime: '16:00',
    appliesTo: 'next_day',
    urgentSurcharge: 1.3,
    allowAfterCutOff: true,
    maxDaysAhead: 30,
    minLeadTime: 2,
    cutOffByDay: { next_day: '16:00', day_after: '18:00', week: null },
  };
}

function defaultCancellationPolicy() {
  return {
    freeCancellationHours: 24,
    penaltyTiers: [
      { hoursBefore: 24, penaltyPercent: 0 },
      { hoursBefore: 12, penaltyPercent: 10 },
      { hoursBefore: 4, penaltyPercent: 30 },
      { hoursBefore: 2, penaltyPercent: 50 },
      { hoursBefore: 0, penaltyPercent: 100 },
    ],
    minPenalty: 1000,
    maxPenalty: 50000,
  };
}

function deepMerge(base, patch) {
  if (!patch || typeof patch !== 'object') return base;
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  Object.keys(patch).forEach((k) => {
    const pv = patch[k];
    if (pv && typeof pv === 'object' && !Array.isArray(pv) && base[k] && typeof base[k] === 'object') {
      out[k] = deepMerge(base[k], pv);
    } else out[k] = pv;
  });
  return out;
}

function normalizeVehicleRates(v) {
  const rates = deepMerge(defaultRates(), v && v.rates ? v.rates : {});
  if (!Array.isArray(rates.city.shiftOptions) || !rates.city.shiftOptions.length) {
    rates.city.shiftOptions = defaultShiftOptions();
  }
  if (!Array.isArray(rates.special.shiftOptions) || !rates.special.shiftOptions.length) {
    rates.special.shiftOptions = defaultShiftOptions();
  }
  return rates;
}

function shiftOptionAmount(row) {
  if (!row || typeof row !== 'object') return null;
  if (row.price != null && +row.price > 0) return +row.price;
  if (row.shift != null && +row.shift > 0) return +row.shift;
  return null;
}

function shiftOptionIsMinimum(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (raw.isMinimum === true) return true;
  if (raw.isMinimum === 1 || raw.isMinimum === '1') return true;
  return false;
}

function normalizeShiftOptionRow(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const priceVal = shiftOptionAmount(raw);
  let row;
  if (raw.code) {
    let wh = raw.workHours;
    let dh = raw.deliveryHours;
    if (wh == null || dh == null) {
      const m = String(raw.code).match(/^(\d+)\+(\d+)$/);
      if (m) {
        wh = +m[1];
        dh = +m[2];
      }
    }
    row = shiftRow(raw.code, wh, dh, priceVal);
  } else {
    const wh = +raw.workHours || 0;
    const dh = +raw.deliveryHours || 0;
    const code = wh > 0 && dh >= 0 ? wh + '+' + dh : '4+1';
    row = shiftRow(code, wh || 4, dh || 1, priceVal);
  }
  if (shiftOptionIsMinimum(raw)) row.isMinimum = true;
  return row;
}
