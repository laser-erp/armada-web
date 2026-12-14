/* Функции из fleet-rates.js (normalizeCompanyPolicies, vehicleRateProfile, setShiftPrices, parseTimeHM …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */

function normalizeCompanyPolicies(c) {
  if (!c) return c;
  if (!c.acceptanceRules) c.acceptanceRules = defaultAcceptanceRules();
  else c.acceptanceRules = deepMerge(defaultAcceptanceRules(), c.acceptanceRules);
  if (!c.cancellationPolicy) c.cancellationPolicy = defaultCancellationPolicy();
  else c.cancellationPolicy = deepMerge(defaultCancellationPolicy(), c.cancellationPolicy);
  if (!c.rating) c.rating = defaultRating({ score: 4.5, totalOrders: 100 });
  return c;
}

function vehicleRateProfile(v) {
  const body = String((v && v.bodyTypeId) || '').trim();
  const cls = String((v && v.vehicleClass) || body).trim();
  if (['manipulator', 'avtokran', 'tral'].includes(body) || ['manipulator', 'avtokran', 'tral'].includes(cls)) {
    return 'special';
  }
  return 'city';
}

function setShiftPrices(block, map) {
  (block.shiftOptions || []).forEach((row) => {
    if (map[row.code] != null) row.shift = map[row.code];
  });
}

function parseTimeHM(s) {
  const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return +m[1] * 60 + +m[2];
}

function isAfterCutOff(now, cutOffTime) {
  const n = now instanceof Date ? now : new Date();
  const c = parseTimeHM(cutOffTime);
  if (c == null) return false;
  const cur = n.getHours() * 60 + n.getMinutes();
  return cur > c;
}

/** БАГИ №150: «поздняя заявка» — заявка (placed) оформлена позже, чем cut-off накануне дня подачи (delivery). */
function isLateForDelivery(placed, delivery, cutOffTime) {
  const c = parseTimeHM(cutOffTime);
  if (c == null) return false;
  const cutoff = new Date(delivery.getTime());
  cutoff.setDate(cutoff.getDate() - 1);
  cutoff.setHours(Math.floor(c / 60), c % 60, 0, 0);
  return placed.getTime() > cutoff.getTime();
}

function urgencyReferenceDate(order, now) {
  if (now instanceof Date && !isNaN(now.getTime())) return now;
  const raw = order && (order.vehicleAt || order.createdAt);
  if (raw) {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d;
  }
  return now instanceof Date ? now : new Date();
}

function urgencyTagsForOrder(order, company, now) {
  const tags = [];
  const n = urgencyReferenceDate(order, now);
  const rules = (company && company.acceptanceRules) || defaultAcceptanceRules();
  if (order && order.pricingUrgency === 'urgent') tags.push('urgent');
  if (order && order.pricingUrgency === 'very_urgent') tags.push('very_urgent');
  if (order && order.pricingUrgency === 'night' && !tags.includes('night')) tags.push('night');
  // БАГИ №150: если известны момент заявки (placedAt) и подача (vehicleAt) — «поздняя» считается от подачи;
  // выходной и ночь — по дате/времени подачи (n). Без placedAt — как раньше.
  const placed = order && order.placedAt ? new Date(order.placedAt) : null;
  const deliv = order && order.vehicleAt ? new Date(order.vehicleAt) : null;
  const late = placed && deliv && !isNaN(placed.getTime()) && !isNaN(deliv.getTime())
    ? isLateForDelivery(placed, deliv, rules.cutOffTime)
    : isAfterCutOff(n, rules.cutOffTime);
  if (late && rules.allowAfterCutOff) tags.push('urgent');
  const h = n.getHours();
  if (h >= 22 || h < 6) tags.push('night');
  const dow = n.getDay();
  if (dow === 0 || dow === 6) tags.push('weekend');
  return tags;
}

/** Сложение надбавок (k−1), итог min(1+Σ, 2.0) — см. ПРАВИЛА продукта / ТЗ. */
function combinedUrgencyMultiplier(rates, tags, company) {
  const u = (rates && rates.urgencyMultipliers) || defaultRates().urgencyMultipliers;
  const rules = (company && company.acceptanceRules) || defaultAcceptanceRules();
  let delta = 0;
  const seen = new Set();
  (tags || []).forEach((t) => {
    if (!t || seen.has(t)) return;
    seen.add(t);
    if (t === 'urgent' && rules.urgentSurcharge > 1) {
      delta += +rules.urgentSurcharge - 1;
      return;
    }
    const k = u[t];
    if (k > 1) delta += k - 1;
  });
  return Math.min(1 + delta, 2);
}

/** Код пакета смены из заказа (город / биржа): cityShiftCode и синонимы. */
function orderCityShiftCode(order) {
  if (!order || typeof order !== 'object') return '';
  const raw =
    order.cityShiftCode ??
    order.carrierShiftCode ??
    order.shiftPackageCode ??
    order.shiftOptionCode ??
    '';
  return String(raw || '').trim();
}

function shiftRowForPricing(block, code) {
  const opts = (block && block.shiftOptions) || [];
  const want = String(code || '7+1').trim() || '7+1';
  const hit = opts.find((r) => r && r.code === want);
  if (hit) return hit;
  const m = want.match(/^(\d+)\+(\d+)$/);
  if (m) return normalizeShiftOptionRow({ code: want, workHours: +m[1], deliveryHours: +m[2] });
  return normalizeShiftOptionRow({ code: '7+1', workHours: 7, deliveryHours: 1 });
}

function shiftPackageHours(row) {
  if (!row) return 0;
  let wh = +(row.workHours || 0);
  let dh = +(row.deliveryHours || 0);
  if (!(wh + dh > 0) && row.code) {
    const m = String(row.code).match(/^(\d+)\+(\d+)$/);
    if (m) {
      wh = +m[1];
      dh = +m[2];
    }
  }
  return Math.max(0, wh) + Math.max(0, dh);
}

/** Фиксированная цена рейса в заявке (не в тарифе shiftOptions.price). */
function orderTripPrice(order) {
  if (!order || typeof order !== 'object') return null;
  const raw = order.tripPrice ?? order.fixedTripPrice ?? order.pricePerTrip ?? null;
  const n = raw != null ? +raw : NaN;
  return n > 0 ? Math.round(n) : null;
}

/** Вид оплаты в заявке: рейс / почасовая / смена (пакет из тарифа). */
function orderPricingMode(order) {
  if (!order || typeof order !== 'object') return 'shift';
  const raw = String(order.orderPricingMode || order.pricingMode || '').trim().toLowerCase();
  if (ORDER_PRICING_MODES.includes(raw)) return raw;
  if (orderTripPrice(order) != null) return 'trip';
  return 'shift';
}

/** Часы минимального пакета (работа+подача) — только строка shiftOptions с isMinimum. */
function minimumPackageHoursFromBlock(block) {
  const opts = (block && block.shiftOptions) || [];
  const marked = opts.filter((row) => shiftOptionIsMinimum(row));
  if (!marked.length) return null;
  const row = marked[0];
  const h = shiftPackageHours(row);
  return h > 0 ? h : null;
}

function hourlyMinimumConfigured(block) {
  return minimumPackageHoursFromBlock(block) != null;
}

/** Почасовая: max(факт, минималка пакета) × ставка; без isMinimum — только факт. */
function cityHourlyPriceFromRates(block, order) {
  const hourly = +(block && block.hourlyRate) || 0;
  if (!(hourly > 0)) return 0;
  const fact =
    +(order && (order.workHours ?? order.estimateWorkHours ?? order.timeLoadedHours)) || 0;
  const minH = minimumPackageHoursFromBlock(block);
  const charged = minH != null && minH > 0 ? Math.max(fact, minH) : fact;
  return Math.round(hourly * charged);
}

/** База смены по тарифу: (работа+подача пакета)×hourlyRate; price в shiftOptions не используем. */
function cityBasePriceFromHourlyAndShift(block, order) {
  const hourly = +(block && block.hourlyRate) || 0;
  if (!(hourly > 0)) return 0;
  const code = orderCityShiftCode(order) || '7+1';
  const row = shiftRowForPricing(block, code);
  const hours = shiftPackageHours(row) || 8;
  return hourly * hours;
}

/**
 * ₽/ч для отображения почасового пакета.
 * При цене за рейс в заявке — 0 (часовую ставку не выводим).
 */
function shiftEffectiveHourlyRate(block, order) {
  if (orderPricingMode(order) === 'trip') return 0;
  return +(block && block.hourlyRate) || 0;
}
