/* Функции из fleet-body-height.js (numPos, bodyTypeIdNorm, isClosedBodyTypeId, isOpenBodyTypeId …) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-body-height.js. */

function numPos(v) {
  const n = +v;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function bodyTypeIdNorm(id) {
  const raw = String(id || '').trim().toLowerCase();
  if (raw === 'furgon') return 'van';
  return raw;
}

function isClosedBodyTypeId(bodyTypeId) {
  const id = bodyTypeIdNorm(bodyTypeId);
  if (!id) return null;
  if (CLOSED_BODY_TYPE_IDS.has(id)) return true;
  if (OPEN_BODY_TYPE_IDS.has(id)) return false;
  if (id.indexOf('reefer') === 0) return true;
  if (id === 'container') return true;
  if (id === 'van' || id === 'tent' || id === 'metal' || id === 'isotherm') return true;
  return false;
}

function isOpenBodyTypeId(bodyTypeId) {
  const c = isClosedBodyTypeId(bodyTypeId);
  if (c === null) return null;
  return !c;
}

function fleetBodyHeightMode(bodyTypeId) {
  const c = isClosedBodyTypeId(bodyTypeId);
  if (c === null) return 'unknown';
  return c ? 'closed' : 'open';
}

function typicalLoadingFloorHeightM(bodyTypeId) {
  const id = bodyTypeIdNorm(bodyTypeId);
  if (OPEN_DEFAULT_LOADING_FLOOR_M[id] != null) return OPEN_DEFAULT_LOADING_FLOOR_M[id];
  if (id.indexOf('lowbed') >= 0 || id === 'tral') return OPEN_DEFAULT_LOADING_FLOOR_M.tral;
  return OPEN_DEFAULT_LOADING_FLOOR_M.default;
}

function vehicleMaxCargoHeightM(vehicle, opts) {
  if (!vehicle) return null;
  const routeMax =
    opts && opts.routeMaxHeightM > 0 ? +opts.routeMaxHeightM : ROAD_VEHICLE_MAX_HEIGHT_M;
  const mode = fleetBodyHeightMode(vehicle.bodyTypeId);
  if (mode === 'closed') return numPos(vehicle.bodyHeightM);
  if (mode === 'open') {
    const floor = numPos(vehicle.loadingFloorHeightM);
    if (!floor) return null;
    const max = routeMax - floor;
    return max > 0 ? max : null;
  }
  return numPos(vehicle.bodyHeightM);
}

function vehicleHeightMForPodbor(spec) {
  const max = vehicleMaxCargoHeightM(spec);
  if (max != null) return max;
  // 14.12 БАГИ №236: у открытого кузова bodyHeightM — это высота бортов (напр. 0,8 м), а не предел груза.
  // Без погрузочной высоты считаем по типовой деке, иначе груз 1,5 м несправедливо отсеивался.
  if (spec && fleetBodyHeightMode(spec.bodyTypeId) === 'open') {
    const floor = typicalLoadingFloorHeightM(spec.bodyTypeId);
    const lim = ROAD_VEHICLE_MAX_HEIGHT_M - floor;
    if (lim > 0) return lim;
  }
  return numPos(spec && spec.bodyHeightM);
}

function orderCargoHeightExceedsLegalLimit(order, opts) {
  const h = numPos(order && order.reqHeightM);
  if (!h) return false;
  const limit =
    opts && opts.routeMaxHeightM > 0 ? +opts.routeMaxHeightM : ROAD_VEHICLE_MAX_HEIGHT_M;
  return h > limit + 1e-9;
}

function orderCargoHeightExceedsVehicle(vehicle, order) {
  const need = numPos(order && order.reqHeightM);
  if (!need) return false;
  const spec = vehicle || {};
  const have = vehicleHeightMForPodbor(spec);
  if (!have) return false;
  return need > have + 1e-9;
}

function closedBodyHeightLabel(bodyTypeId) {
  const id = bodyTypeIdNorm(bodyTypeId);
  if (id === 'tent') return 'Высота внутри, от пола до тента, м';
  if (
    id === 'furgon' ||
    id === 'van' ||
    id === 'isotherm' ||
    id === 'ref' ||
    id.indexOf('reefer') === 0
  ) {
    return 'Высота фургона внутри, м';
  }
  return 'Высота кузова внутри, м';
}

function fleetVehicleBodyLengthLabel() {
  return FLEET_BODY_LENGTH_LABEL;
}

function fleetVehicleBodyWidthLabel() {
  return FLEET_BODY_WIDTH_LABEL;
}

function fleetVehicleBodyDimLabels(bodyTypeId) {
  return {
    lengthM: FLEET_BODY_LENGTH_LABEL,
    widthM: FLEET_BODY_WIDTH_LABEL,
    heightM: fleetVehicleBodyHeightLabel(bodyTypeId),
  };
}

function fleetVehicleBodyHeightLabel(bodyTypeId) {
  const mode = fleetBodyHeightMode(bodyTypeId);
  if (mode === 'open') return 'Высота бортов, м';
  if (mode === 'closed') return closedBodyHeightLabel(bodyTypeId);
  return 'Высота кузова внутри, м';
}

function vehicleMissingHeightFieldKeys(vehicle) {
  const miss = [];
  const v = vehicle || {};
  const mode = fleetBodyHeightMode(v.bodyTypeId);
  if (mode === 'closed') {
    if (!numPos(v.bodyHeightM)) miss.push('bodyHeightM');
    return miss;
  }
  if (mode === 'open') {
    if (!numPos(v.bodyHeightM)) miss.push('bodyHeightM');
    if (!numPos(v.loadingFloorHeightM)) miss.push('loadingFloorHeightM');
    return miss;
  }
  if (!numPos(v.bodyHeightM)) miss.push('bodyHeightM');
  return miss;
}

function applyBenchmarkLoadingFloor(v) {
  if (!v || fleetBodyHeightMode(v.bodyTypeId) !== 'open') return v;
  const out = Object.assign({}, v);
  if (!(+out.loadingFloorHeightM > 0)) {
    const bench = out.catalogBenchmark;
    if (bench && bench.loadingFloorHeightM != null) out.loadingFloorHeightM = bench.loadingFloorHeightM;
    else out.loadingFloorHeightM = typicalLoadingFloorHeightM(out.bodyTypeId);
  }
  return out;
}
