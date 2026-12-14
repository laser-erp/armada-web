/* Функции из fleet-rates.js (cityBaseForOrderPricing, tripLimitWarnings, basePriceFromRates, surchargeLabelsFromTags …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */

function cityBaseForOrderPricing(block, order, mode) {
  const m = mode || orderPricingMode(order);
  if (m === 'hourly') return cityHourlyPriceFromRates(block, order);
  return cityBasePriceFromHourlyAndShift(block, order);
}

/** Превышение лимитов рейса (только подсветка, без доплаты). */
function tripLimitWarnings(order) {
  if (!order || orderPricingMode(order) !== 'trip') return [];
  const out = [];
  const kmLim = +(order.tripKmLimit || order.tripPackageKmLimit) || 0;
  const loadLim = +(order.tripLoadingMinutesLimit || order.loadingMinutesLimit) || 0;
  const unloadLim = +(order.tripUnloadingMinutesLimit || order.unloadingMinutesLimit) || 0;
  const kmFact =
    +(order.packageKm || order.routeKm || order.estimateKm || order.loadedKm) || 0;
  if (kmLim > 0 && kmFact > kmLim) {
    out.push({ id: 'km', label: `Км ${kmFact} > лимита ${kmLim}` });
  }
  const loadMin = +(order.timeLoadingMinutes || order.loadingMinutes) || 0;
  const unloadMin = +(order.timeUnloadingMinutes || order.unloadingMinutes) || 0;
  if (loadLim > 0 && loadMin > loadLim) {
    out.push({ id: 'load', label: `Погрузка ${loadMin} мин > лимита ${loadLim} мин` });
  }
  if (unloadLim > 0 && unloadMin > unloadLim) {
    out.push({ id: 'unload', label: `Выгрузка ${unloadMin} мин > лимита ${unloadLim} мин` });
  }
  return out;
}

function basePriceFromRates(vehicle, order, distanceKm, company) {
  const mode = orderPricingMode(order);
  if (mode === 'trip') {
    const tripFixed = orderTripPrice(order);
    if (tripFixed != null) return tripFixed;
  }
  const v = vehicle && vehicle.rates === null ? Object.assign({}, vehicle) : normalizeVehicleFleetMeta(vehicle);
  const co =
    company ||
    (typeof findCompanyById === 'function' && v.companyId ? findCompanyById(v.companyId) : null);
  const rates =
    v.rates && typeof v.rates === 'object' ? v.rates : resolveRatesForVehicle(v, co);
  const dist = +(distanceKm || order && order.routeDistanceKm) || 0;
  const profile = vehicleRateProfile(v);
  if (profile === 'special') {
    const s = rates.special;
    const base = cityBaseForOrderPricing(s, order, mode);
    if (base > 0) return base;
    const hourly = +(s.hourlyRate) || 0;
    return hourly > 0 ? hourly * 5 : 0;
  }
  if (dist > 80 && rates.intercity && rates.intercity.perKm) {
    const ic = rates.intercity;
    const km = ic.distanceCalculation === 'one_way_x2' ? dist * 2 : dist;
    const rate = km > 200 && ic.perKmLong ? ic.perKmLong : ic.perKm;
    let base = km * rate;
    if (ic.minimum && base < ic.minimum) base = ic.minimum;
    return base;
  }
  const c = rates.city;
  const base = cityBaseForOrderPricing(c, order, mode);
  return base > 0 ? base : 0;
}

function surchargeLabelsFromTags(tags) {
  return (tags || []).map((t) => URGENCY_TAG_LABELS[t] || t).filter(Boolean);
}

function calculateOrderPrice(vehicle, company, order, ctx) {
  const mode = orderPricingMode(order);
  if (mode === 'trip') {
    const tripFixed = orderTripPrice(order);
    if (tripFixed != null) {
      const limits = tripLimitWarnings(order);
      return {
        total: tripFixed,
        base: tripFixed,
        multiplier: 1,
        tags: [],
        surchargeLabels: [],
        lines: [{ label: 'Цена за рейс', amount: tripFixed }],
        tripLimitWarnings: limits,
        currency: 'RUB',
      };
    }
  }
  if (mode === 'hourly') {
    const v0 =
      vehicle && vehicle.rates === null ? Object.assign({}, vehicle) : normalizeVehicleFleetMeta(vehicle);
    const rates0 = resolveRatesForVehicle(v0, company);
    const block = vehicleRateProfile(v0) === 'special' ? rates0.special : rates0.city;
    const base = cityHourlyPriceFromRates(block, order);
    if (base > 0) {
      const fact =
        +(order && (order.workHours ?? order.estimateWorkHours ?? order.timeLoadedHours)) || 0;
      const minH = minimumPackageHoursFromBlock(block);
      const charged = minH != null && minH > 0 ? Math.max(fact, minH) : fact;
      const hourly = +(block && block.hourlyRate) || 0;
      const minMissing = minH == null;
      const lineLabel = minMissing
        ? `Почасовая ${charged} ч × ${hourly} ₽ (минималка не задана в тарифе)`
        : `Почасовая ${charged} ч × ${hourly} ₽`;
      return {
        total: base,
        base,
        multiplier: 1,
        tags: [],
        surchargeLabels: [],
        lines: [{ label: lineLabel, amount: base }],
        hourlyMinimumMissing: minMissing,
        currency: 'RUB',
      };
    }
  }
  const v = vehicle && vehicle.rates === null ? Object.assign({}, vehicle) : normalizeVehicleFleetMeta(vehicle);
  const rates = resolveRatesForVehicle(v, company);
  const distanceKm = (ctx && ctx.distanceKm) || (order && order.routeDistanceKm) || 0;
  let base = basePriceFromRates(v, order, distanceKm, company);
  const tags = urgencyTagsForOrder(order, company, ctx && ctx.now);
  const mult = combinedUrgencyMultiplier(rates, tags, company);
  let afterUrgency = Math.round(base * mult);
  const minSur = +(rates.minSurcharge) || 0;
  let total = afterUrgency;
  if (minSur > 0 && total - base < minSur) total = Math.round(base + minSur);
  const lines = [{ label: 'База', amount: Math.round(base) }];
  const u = rates.urgencyMultipliers || defaultRates().urgencyMultipliers;
  const rules = (company && company.acceptanceRules) || defaultAcceptanceRules();
  const seen = new Set();
  let surSum = 0;
  (tags || []).forEach((t) => {
    if (!t || seen.has(t)) return;
    seen.add(t);
    const label = URGENCY_TAG_LABELS[t] || t;
    let k = u[t] || 1;
    if (t === 'urgent' && rules.urgentSurcharge > 1) k = +rules.urgentSurcharge;
    if (k <= 1) return;
    const part = Math.round(base * (k - 1));
    surSum += part;
    lines.push({ label, amount: part });
  });
  if (surSum > 0 && Math.abs(surSum - (afterUrgency - Math.round(base))) > 2) {
    lines.push({ label: 'Срочность (итого)', amount: afterUrgency - Math.round(base) });
  }
  if (total > afterUrgency) lines.push({ label: 'Мин. доплата', amount: total - afterUrgency });
  return {
    total,
    base: Math.round(base),
    multiplier: mult,
    tags,
    surchargeLabels: surchargeLabelsFromTags(tags),
    lines,
    currency: 'RUB',
  };
}

function trafficFactor(now) {
  const n = now || new Date();
  const h = n.getHours();
  const dow = n.getDay();
  if (dow === 0 || dow === 6) return 0.8;
  if (h >= 7 && h <= 10) return 1.5;
  if (h >= 17 && h <= 20) return 1.5;
  if (h >= 22 || h < 6) return 1.2;
  return 1.0;
}

function calculateDeliveryTime(vehicle, orderAddress, ctx) {
  const v = vehicle || {};
  const loc = v.location || defaultLocation();
  const km = (ctx && ctx.distanceKm) || 12;
  const factor = trafficFactor((ctx && ctx.now) || new Date());
  const speedKmh = 35 / factor;
  const minutes = Math.max(15, Math.round((km / speedKmh) * 60));
  return {
    minutes,
    source: (ctx && ctx.etaSource) || 'estimate',
    confidence: (ctx && ctx.etaSource) === 'maps' ? 0.9 : 0.6,
  };
}

function assessCarrierRisks(vehicle, company, order, quote) {
  const risks = [];
  const rating = (company && company.rating) || (vehicle && vehicle.rating) || {};
  if (+(rating.score) > 0 && rating.score < 4) risks.push('low_rating');
  if (+(rating.totalOrders) >= 0 && rating.totalOrders < 20) risks.push('few_orders');
  if (+(rating.cancellationRate) > 0.05) risks.push('cancellation_risk');
  const eta = calculateDeliveryTime(vehicle, order && order.loadingAddress, quote || {});
  if (eta.minutes > 90) risks.push('long_delivery');
  if (quote && quote.marketAvg && quote.total > quote.marketAvg * 1.2) risks.push('price_above_market');
  return risks.map((id) => ({ id, label: RISK_LABELS[id] || id }));
}
