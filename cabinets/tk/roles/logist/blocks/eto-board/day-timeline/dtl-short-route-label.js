/* Функции из cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js (shortRouteLabel, adminDayTimelineOrderSeq, adminDayTimelineOrderHeadLabel, adminDayTimelineOrderBarNumHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */

function shortRouteLabel(o) {
  let t = typeof routeText === 'function' ? String(routeText(o) || '') : '';
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length > 32) return t.slice(0, 30) + '…';
  return t;
}

function adminDayTimelineOrderSeq(o) {
  if (typeof globalThis.adminOrderHasSeq === 'function' && globalThis.adminOrderHasSeq(o)) {
    return String(o.sequentialNumber);
  }
  if (typeof globalThis.adminOrderSeqNo === 'function') {
    const n = globalThis.adminOrderSeqNo(o);
    if (n != null && n !== '' && n !== '—' && n !== 'Черновик') return n;
    return null;
  }
  const n = o && o.sequentialNumber;
  if (n != null && n !== '') return n;
  return null;
}

/** Заголовок заказа в ленте: № как в списке, иначе «Заказ» + короткий маршрут. */
function adminDayTimelineOrderHeadLabel(o) {
  const seq = adminDayTimelineOrderSeq(o);
  const route = shortRouteLabel(o);
  if (seq != null) return route ? `№ ${seq} · ${route}` : `№ ${seq}`;
  return route ? `Заказ ${route}` : 'Заказ';
}

function adminDayTimelineOrderBarNumHtml(o) {
  const seq = adminDayTimelineOrderSeq(o);
  if (seq != null) return `№${esc(seq)}`;
  return 'Заказ';
}

function ordersOnVehicle(orders, vehicle) {
  const list = orders || [];
  const frMod = dayTlFr();
  return list.filter((o) => {
    if (o.executorType === 'partner' || (o.onExchange && o.startOdometer == null)) return false;
    if (typeof frMod.sameVehicleOnOrder === 'function') {
      return frMod.sameVehicleOnOrder(o, vehicle);
    }
    const plate = String(vehicle.plate || '').trim();
    const used = String(o.vehiclePlate || o.bookedPlate || '').trim();
    return plate && used === plate;
  });
}

function partnerOrdersOnDay(orders) {
  return (orders || []).filter((o) => {
    if (!o) return false;
    const ps = String(o.partnerSpaceId || '').trim();
    return !!ps;
  });
}

function driverNameForVehicle(v) {
  const drv = typeof primaryDriverForVehicle === 'function' ? primaryDriverForVehicle(v) : null;
  return drv && drv.name ? drv.name : v.plate || '—';
}

function intervalsOverlapMs(aStart, aEnd, bStart, bEnd) {
  const fn = dayTlFr().scheduleIntervalsOverlap;
  if (typeof fn === 'function') return fn(aStart, aEnd, bStart, bEnd);
  return false;
}

function orderFitsOnVehicleAt(vehicle, order, dayOrders, atMs) {
  if (!vehicle || !order || !Number.isFinite(atMs)) return false;
  const draft = Object.assign({}, order, { vehicleAt: new Date(atMs).toISOString() });
  const aStart = dayTlOrderScheduleStartMs(draft);
  const aEnd = adminDayTimelineBarEndMs(draft);
  if (!Number.isFinite(aStart) || !Number.isFinite(aEnd)) return false;
  const onVeh = ordersOnVehicle(dayOrders, vehicle).filter((o) => o.id !== order.id);
  for (let i = 0; i < onVeh.length; i++) {
    const o = onVeh[i];
    const bStart = dayTlOrderScheduleStartMs(o);
    const bEnd = dayTlOrderScheduleEndMs(o);
    if (intervalsOverlapMs(aStart, aEnd, bStart, bEnd)) return false;
  }
  return true;
}

function vehicleEarliestFreeFromMs(vehicle, order, dayOrders, fromMs) {
  if (!Number.isFinite(fromMs)) return null;
  let candidate = fromMs;
  for (let step = 0; step < 24; step++) {
    if (orderFitsOnVehicleAt(vehicle, order, dayOrders, candidate)) return candidate;
    const draft = Object.assign({}, order, { vehicleAt: new Date(candidate).toISOString() });
    const aStart = dayTlOrderScheduleStartMs(draft);
    const aEnd = adminDayTimelineBarEndMs(draft);
    let bump = null;
    ordersOnVehicle(dayOrders, vehicle)
      .filter((o) => o.id !== order.id)
      .forEach((o) => {
        const bStart = dayTlOrderScheduleStartMs(o);
        const bEnd = dayTlOrderScheduleEndMs(o);
        if (intervalsOverlapMs(aStart, aEnd, bStart, bEnd) && Number.isFinite(bEnd) && bEnd > candidate) {
          bump = bump == null ? bEnd : Math.max(bump, bEnd);
        }
      });
    if (bump == null || bump <= candidate) break;
    candidate = bump;
  }
  return null;
}

function adminDayTimelineVehicleFreeFromMs(vehicle, vehOrders, ymd) {
  const w = dayWindowMs(ymd);
  let freeFrom = w.start;
  (vehOrders || []).forEach((o) => {
    const end = adminDayTimelineBarEndMs(o);
    if (Number.isFinite(end) && end > freeFrom) freeFrom = end;
  });
  return freeFrom;
}

function adminDayTimelineFreeLabel(vehicle, vehOrders, ymd) {
  if (!vehOrders || !vehOrders.length) return 'свободна весь день';
  const w = dayWindowMs(ymd);
  const freeFrom = adminDayTimelineVehicleFreeFromMs(vehicle, vehOrders, ymd);
  if (freeFrom >= w.end - 60000) return '';
  return `свободна с ${formatHmFromMs(freeFrom)}`;
}

function adminDayTimelineOverlapSegments(vehicle, vehOrders) {
  const find = dayTlFr().findVehicleScheduleConflicts;
  if (typeof find !== 'function' || !vehicle) return [];
  const segs = [];
  const seen = new Set();
  (vehOrders || []).forEach((order) => {
    const conflicting = find(vehicle, order) || [];
    conflicting.forEach((other) => {
      if (!other || other.id === order.id) return;
      const key = [order.id, other.id].sort().join('|');
      if (seen.has(key)) return;
      seen.add(key);
      const aStart = dayTlOrderScheduleStartMs(order);
      const aEnd = dayTlOrderScheduleEndMs(order);
      const bStart = dayTlOrderScheduleStartMs(other);
      const bEnd = dayTlOrderScheduleEndMs(other);
      const mins = scheduleOverlapMinutes(aStart, aEnd, bStart, bEnd);
      if (mins <= 0) return;
      const from = Math.max(aStart, bStart);
      const ae = Number.isFinite(aEnd) ? aEnd : aStart + 3600000;
      const be = Number.isFinite(bEnd) ? bEnd : bStart + 3600000;
      const to = Math.min(ae, be);
      segs.push({ from, to, mins });
    });
  });
  return segs;
}

function adminDayTimelineFitsHint(order) {
  const firmId =
    typeof adminFleetCompanyId === 'function'
      ? adminFleetCompanyId(order)
      : (typeof currentOwnCompany === 'function' && currentOwnCompany() || {}).id;
  if (!firmId || !order.vehicleAt) return '';
  const at = Date.parse(order.vehicleAt);
  if (!Number.isFinite(at)) return '';
  const atLabel = formatHmFromMs(at);
  const vehicles =
    typeof fleetVehiclesForCompany === 'function' ? fleetVehiclesForCompany(firmId) : [];
  let fit =
    typeof fleetVehiclesMatchingOrder === 'function'
      ? fleetVehiclesMatchingOrder(vehicles, order)
      : vehicles;
  fit = fit || [];
  const ymd = ymdFromOrderIso(order.vehicleAt);
  const dayOrders = adminDayTimelineOrdersPool(ymd);
  for (let i = 0; i < fit.length; i++) {
    const v = fit[i];
    if (orderFitsOnVehicleAt(v, order, dayOrders, at)) {
      return `успевает: ${driverNameForVehicle(v)} с ${atLabel}`;
    }
  }
  let nearest = null;
  for (let j = 0; j < fit.length; j++) {
    const v = fit[j];
    const freeFrom = vehicleEarliestFreeFromMs(v, order, dayOrders, at);
    if (freeFrom == null || !Number.isFinite(freeFrom)) continue;
    if (!nearest || freeFrom < nearest.ms) {
      nearest = { ms: freeFrom, name: driverNameForVehicle(v) };
    }
  }
  if (nearest) {
    return `свободных машин к ${atLabel} нет · ближайшая: ${nearest.name} с ${formatHmFromMs(nearest.ms)}`;
  }
  return `свободных машин к ${atLabel} нет`;
}

function adminDayTimelineHourLabels() {
  const out = [];
  for (let h = DAY_START_H; h <= DAY_END_H; h++) out.push(`${pad2(h)}:00`);
  return out;
}
