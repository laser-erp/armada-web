/* Функции из fleet-rates.js (buildCustomerQuoteVariants, normVehiclePlate, orderOpenForVehicleSchedule, orderVehiclePlateOnOrder …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */

function buildCustomerQuoteVariants(vehicles, company, order, ctx) {
  const list = (vehicles || []).slice(0, 20);
  const priced = list.map((veh) => {
    const price = calculateOrderPrice(veh, company, order, ctx);
    const eta = calculateDeliveryTime(veh, order && order.loadingAddress, ctx);
    const risks = assessCarrierRisks(veh, company, order, { total: price.total });
    return { vehicle: veh, price, eta, risks };
  });
  if (!priced.length) return [];
  priced.sort((a, b) => a.price.total - b.price.total);
  const cheap = priced[0];
  const fast = priced.slice().sort((a, b) => a.eta.minutes - b.eta.minutes)[0];
  const reliable = priced.slice().sort((a, b) => {
    const ra = (a.vehicle.rating && a.vehicle.rating.score) || 0;
    const rb = (b.vehicle.rating && b.vehicle.rating.score) || 0;
    return rb - ra;
  })[0];
  return [
    { key: 'cheap', title: 'Дешёвый', pick: cheap },
    { key: 'fast', title: 'Быстрый', pick: fast },
    { key: 'reliable', title: 'Надёжный', pick: reliable },
  ];
}

function normVehiclePlate(p) {
  const s = String(p || '').trim();
  if (!s || s === '—' || s === '-' || s === 'Биржа' || s === 'Диспетчер') return '';
  return s;
}

function orderOpenForVehicleSchedule(o) {
  if (!o || o.cancelledAt || o.cancelled) return false;
  if (o.closedAt && o.cancelReason) return false;
  if (typeof looksClosedOrder === 'function' && looksClosedOrder(o)) return false;
  if (o.closedAt) return false;
  if (o.bookStatus === 'cancelled' || o.bookStatus === 'rejected') return false;
  return true;
}

function orderVehiclePlateOnOrder(o) {
  const fromOrder = normVehiclePlate(o.vehiclePlate);
  if (fromOrder) return fromOrder;
  const app = o.transportApp;
  if (app && app.vehiclePlate) return normVehiclePlate(app.vehiclePlate);
  if (o.bookStatus !== 'rejected') return normVehiclePlate(o.bookedPlate);
  return '';
}

function orderVehicleIdOnOrder(o) {
  const id = o.vehicleId || o.carrierVehicleId || (o.transportApp && o.transportApp.vehicleId);
  return id ? String(id).trim() : '';
}

function sameVehicleOnOrder(o, vehicle) {
  if (!o || !vehicle) return false;
  const wantPlate = normVehiclePlate(vehicle.plate);
  const wantId = vehicle.id ? String(vehicle.id).trim() : '';
  const op = orderVehiclePlateOnOrder(o);
  if (wantPlate && op && op === wantPlate) return true;
  const oid = orderVehicleIdOnOrder(o);
  if (wantId && oid && oid === wantId) return true;
  return false;
}

function orderScheduleStartMs(o) {
  const at = (o && (o.vehicleAt || (o.transportApp && o.transportApp.signedAt) || o.createdAt)) || '';
  const t = Date.parse(at);
  return Number.isFinite(t) ? t : NaN;
}

function orderScheduleEndMs(o) {
  if (!o) return NaN;
  if (o.freeAt) {
    const t = Date.parse(o.freeAt);
    if (Number.isFinite(t)) return t;
  }
  if (typeof computeFreeAt === 'function' && o.vehicleAt) {
    const fin = typeof financeForOrder === 'function' ? financeForOrder(o) : null;
    const iso = computeFreeAt(o.vehicleAt, o, fin);
    const t = Date.parse(iso);
    if (Number.isFinite(t)) return t;
  }
  const start = orderScheduleStartMs(o);
  if (Number.isFinite(start)) return start + 4 * 3600 * 1000;
  return NaN;
}

function scheduleIntervalsOverlap(aStart, aEnd, bStart, bEnd) {
  if (!Number.isFinite(aStart) || !Number.isFinite(bStart)) return false;
  const ae = Number.isFinite(aEnd) ? aEnd : aStart + 3600000;
  const be = Number.isFinite(bEnd) ? bEnd : bStart + 3600000;
  return aStart < be && bStart < ae;
}

function findVehicleScheduleConflicts(vehicle, order) {
  const exceptId = order && order.id;
  const list = typeof state !== 'undefined' && state && state.orders ? state.orders : [];
  const aStart = orderScheduleStartMs(order);
  const aEnd = orderScheduleEndMs(order);
  const hits = [];
  list.forEach((o) => {
    if (!o || (exceptId && o.id === exceptId)) return;
    if (!orderOpenForVehicleSchedule(o)) return;
    if (!sameVehicleOnOrder(o, vehicle)) return;
    const bStart = orderScheduleStartMs(o);
    const bEnd = orderScheduleEndMs(o);
    if (scheduleIntervalsOverlap(aStart, aEnd, bStart, bEnd)) hits.push(o);
  });
  return hits;
}

function exchangeConflictMessage(conflicting) {
  const nums = (conflicting || [])
    .map((o) => o.sequentialNumber || o.id)
    .filter(Boolean)
    .join(', ');
  if (nums) {
    return (
      'На это авто уже есть заказ на пересекающееся время (№' +
      nums +
      '). Выберите другое время или другую машину.'
    );
  }
  return 'На это авто уже есть заказ на пересекающееся время. Выберите другое время или другую машину.';
}

function checkExchangeConflict(vehicle, order) {
  if (!vehicle || !order) {
    return { conflict: false, conflicting: [], signed: [], message: '', urgent: false };
  }
  const plate = normVehiclePlate(vehicle.plate);
  const vehId = vehicle.id ? String(vehicle.id).trim() : '';
  if (!plate && !vehId) {
    return { conflict: false, conflicting: [], signed: [], message: '', urgent: false };
  }
  const conflicting = findVehicleScheduleConflicts(vehicle, order);
  const conflict = conflicting.length > 0;
  const signed = conflicting.filter((o) => o.transportApp && o.transportApp.signedAt);
  const urgent =
    order.pricingUrgency === 'urgent' ||
    order.pricingUrgency === 'very_urgent' ||
    order.fulfillment === 'logist';
  return {
    conflict,
    conflicting,
    signed,
    message: conflict ? exchangeConflictMessage(conflicting) : '',
    urgent,
  };
}

function cancellationPenaltyAmount(company, hoursBefore) {
  const pol = (company && company.cancellationPolicy) || defaultCancellationPolicy();
  const tiers = (pol.penaltyTiers || []).slice().sort((a, b) => b.hoursBefore - a.hoursBefore);
  let pct = 100;
  for (const t of tiers) {
    if (hoursBefore >= t.hoursBefore) {
      pct = t.penaltyPercent;
      break;
    }
  }
  const raw = 10000 * (pct / 100);
  const min = pol.minPenalty || 0;
  const max = pol.maxPenalty || 1e9;
  return Math.min(max, Math.max(min, Math.round(raw)));
}

function ensureShiftRow(block, code) {
  if (!block.shiftOptions) block.shiftOptions = [];
  let row = block.shiftOptions.find((r) => r && r.code === code);
  if (!row) {
    const m = String(code).match(/^(\d+)\+(\d+)$/);
    row = shiftRow(code, m ? +m[1] : 4, m ? +m[2] : 1, null);
    block.shiftOptions.push(row);
  }
  return row;
}

function patchRatesFromMarketData(rates, data) {
  if (!rates || !data || typeof data !== 'object') return;
  const d = data;
  if (d.hourly != null && +d.hourly > 0) {
    rates.city.hourlyRate = +d.hourly;
    if (!(rates.special.hourlyRate > 0)) rates.special.hourlyRate = +d.hourly;
  }
  if (d.perKm != null && +d.perKm > 0) rates.intercity.perKm = +d.perKm;
  if (d.minimum != null && +d.minimum > 0) rates.intercity.minimum = +d.minimum;
  if (d.deliveryNote) rates.special.deliveryNote = String(d.deliveryNote);
  Object.keys(MARKET_SHIFT_KEYS).forEach((key) => {
    if (d[key] == null || !(+d[key] > 0)) return;
    const meta = MARKET_SHIFT_KEYS[key];
    const block = meta.block === 'special' ? rates.special : rates.city;
    const row = ensureShiftRow(block, meta.code);
    row.shift = +d[key];
    row.price = +d[key];
  });
}
