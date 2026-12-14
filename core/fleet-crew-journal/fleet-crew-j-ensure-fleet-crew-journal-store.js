/* Функции из fleet-crew-journal.js (ensureFleetCrewJournalStore, fleetCrewAssignActor, fleetCrewNormPlate, fleetCrewPlaceholderDriver …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-crew-journal.js. */
function ensureFleetCrewJournalStore() {
  if (!state.fleetCrewJournal) state.fleetCrewJournal = [];
  if (!Array.isArray(state.fleetCrewJournal)) state.fleetCrewJournal = [];
  return state.fleetCrewJournal;
}

function fleetCrewAssignActor() {
  const name = (globalThis.ADMIN || null)
    || (state.admin && state.admin.name)
    || (typeof DRIVER !== 'undefined' && DRIVER)
    || 'Система';
  return {
    name: String(name).trim() || 'Система',
    adminId: state.admin && state.admin.id ? state.admin.id : null,
    driverId: typeof DRIVER !== 'undefined' && state.driverId ? state.driverId : null,
  };
}

function fleetCrewNormPlate(p) {
  return String(p || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function fleetCrewPlaceholderDriver(n) {
  const s = String(n || '').trim();
  return !s || s === '—' || s === '-' || s === 'Биржа' || s === 'Диспетчер';
}

function fleetCrewPlaceholderPlate(p) {
  const s = fleetCrewNormPlate(p);
  return !s || s === '—' || s === '-';
}

function fleetCrewOrderAssignNeedsReason(order, driver, plate, driverId) {
  if (!order) return false;
  const hadDrv = !fleetCrewPlaceholderDriver(order.driverName);
  const hadPl = !fleetCrewPlaceholderPlate(order.vehiclePlate);
  if (!hadDrv && !hadPl) return false;
  const orderDrvId = String(order.driverId || order.ownFleetDriverId || '').trim();
  const nextId = String(driverId || '').trim();
  let chDrv = false;
  if (hadDrv) {
    if (orderDrvId && nextId) chDrv = orderDrvId !== nextId;
    else if (orderDrvId && !nextId && typeof findDriverRecord === 'function') {
      const rec = findDriverRecord(driver, order.ownCompanyId);
      chDrv = !rec || String(rec.id) !== orderDrvId;
    } else {
      chDrv = String(order.driverName || '').trim() !== String(driver || '').trim();
    }
  }
  const chPl = hadPl && fleetCrewNormPlate(order.vehiclePlate) !== fleetCrewNormPlate(plate);
  return chDrv || chPl;
}

function promptFleetCrewAssignReason(order, driver, plate) {
  if (!fleetCrewOrderAssignNeedsReason(order, driver, plate)) return 'Назначение на заказ';
  const r = prompt('Причина замены водителя или машины (обязательно):', '');
  if (r === null) return null;
  const t = String(r).trim();
  if (!t) {
    alert('Укажите причину замены');
    return null;
  }
  return t;
}

function fleetCrewJournalEntryKey(e) {
  if (!e) return '';
  return String(e.sourceKind || '') + ':' + String(e.sourceId || '') + ':' + String(e.fromAt || '');
}

function fleetCrewCloseOpenSegments({ spaceId, driverName, driverId, vehiclePlate, toAt, exceptId }) {
  const list = ensureFleetCrewJournalStore();
  const end = toAt || new Date().toISOString();
  const sid = String(spaceId || '').trim();
  const drv = String(driverName || '').trim();
  const drvId = String(driverId || '').trim();
  const pl = fleetCrewNormPlate(vehiclePlate);
  list.forEach((e) => {
    if (!e || e.toAt) return;
    if (exceptId && e.id === exceptId) return;
    if (sid && e.spaceId !== sid) return;
    let matchDrv = false;
    if (drvId && e.driverId) matchDrv = String(e.driverId) === drvId;
    else if (drv && e.driverName) {
      matchDrv = String(e.driverName || '').trim() === drv;
    }
    const matchPl = pl && fleetCrewNormPlate(e.vehiclePlate) === pl;
    if (matchDrv || matchPl) e.toAt = end;
  });
}

function fleetCrewAppendSegment({
  spaceId,
  driverName,
  driverId,
  vehiclePlate,
  vehicleId,
  fromAt,
  reason,
  sourceKind,
  sourceId,
  orderId,
  assignedBy,
}) {
  if (!spaceId || fleetCrewPlaceholderDriver(driverName) || fleetCrewPlaceholderPlate(vehiclePlate)) return null;
  const list = ensureFleetCrewJournalStore();
  const key = fleetCrewJournalEntryKey({ sourceKind, sourceId, fromAt });
  if (key && list.some((x) => fleetCrewJournalEntryKey(x) === key && x.spaceId === spaceId)) return null;
  const from = fromAt || new Date().toISOString();
  fleetCrewCloseOpenSegments({
    spaceId,
    driverName,
    driverId,
    vehiclePlate,
    toAt: from,
  });
  const actor = assignedBy || fleetCrewAssignActor();
  const entry = {
    id: typeof uuid === 'function' ? uuid() : 'fcj-' + Date.now(),
    spaceId,
    driverName: String(driverName).trim(),
    driverId: driverId || null,
    vehiclePlate: fleetCrewNormPlate(vehiclePlate),
    vehicleId: vehicleId || null,
    fromAt: from,
    toAt: null,
    reason: String(reason || '').trim() || '—',
    assignedByName: actor.name,
    assignedByAdminId: actor.adminId || null,
    sourceKind: sourceKind || 'manual',
    sourceId: sourceId || null,
    orderId: orderId || null,
  };
  list.push(entry);
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('fleet-crew-journal');
  return entry;
}

function recordOrderFleetCrewAssign(order, { driver, plate, firmId, prevDriver, prevPlate, reason }) {
  if (!order) return;
  const sid = order.spaceId || (typeof currentSpaceId === 'function' ? currentSpaceId() : null) || order.ownCompanyId;
  const drvRec = typeof findDriverRecord === 'function' ? findDriverRecord(driver, firmId) : null;
  const veh = typeof fleetVehiclesForCompany === 'function'
    ? fleetVehiclesForCompany(firmId).find((v) => v.plate === plate)
    : null;
  if (fleetCrewOrderAssignNeedsReason(order, driver, plate) || prevDriver || prevPlate) {
    if (!order.crewChangeLog) order.crewChangeLog = [];
    order.crewChangeLog.push({
      at: new Date().toISOString(),
      by: fleetCrewAssignActor(),
      reason: reason || '—',
      prevDriver: prevDriver || order.driverName || '—',
      prevPlate: prevPlate || order.vehiclePlate || '—',
      nextDriver: driver,
      nextPlate: fleetCrewNormPlate(plate),
    });
  }
  fleetCrewAppendSegment({
    spaceId: sid,
    driverName: driver,
    driverId: drvRec && drvRec.id,
    vehiclePlate: plate,
    vehicleId: veh && veh.id,
    reason,
    sourceKind: 'order',
    sourceId: order.id,
    orderId: order.id,
  });
}

function recordFleetCrewFromShift(shift, reason) {
  if (!shift || !shift.id) return;
  fleetCrewAppendSegment({
    spaceId: shift.spaceId,
    driverName: shift.driverName,
    driverId: shift.driverId,
    vehiclePlate: shift.vehiclePlate,
    reason: reason || 'Открытие смены',
    sourceKind: 'shift',
    sourceId: shift.id,
    fromAt: shift.startedAt || new Date().toISOString(),
  });
}

function recordFleetCrewShiftClosed(shift) {
  if (!shift) return;
  fleetCrewCloseOpenSegments({
    spaceId: shift.spaceId,
    driverName: shift.driverName,
    driverId: shift.driverId,
    vehiclePlate: shift.vehiclePlate,
    toAt: shift.endedAt || new Date().toISOString(),
  });
}
