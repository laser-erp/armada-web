/* Функции из vehicle-podbor.js (orderCargoItemsTotalKg, orderEffectivePayloadTons, vpOrderVehicleWeightUnknown, vpOrderForVehicleFitCheck …) — перенесено без изменений, фаза 7.4. Грузится ДО vehicle-podbor.js. */
function orderCargoItemsTotalKg(o) {
  if (!o || !Array.isArray(o.cargoItems) || !o.cargoItems.length) return 0;
  let totalKg = 0;
  o.cargoItems.forEach((it) => {
    if (!it) return;
    const w = +(it.weightValue != null ? it.weightValue : it.weight);
    if (!(w > 0)) return;
    const unit = String(it.weightUnit || 'kg').trim();
    totalKg += unit === 'kg' ? w : w * 1000;
  });
  return totalKg;
}

function orderEffectivePayloadTons(o) {
  if (!o) return null;
  const tons = +o.reqPayloadTons;
  if (tons > 0) return tons;
  const kg = +o.cargoWeightKg;
  if (kg > 0) return kg / 1000;
  const fromItems = orderCargoItemsTotalKg(o);
  if (fromItems > 0) return fromItems / 1000;
  return null;
}

function vpOrderVehicleWeightUnknown(o) {
  return !(orderEffectivePayloadTons(o) > 0);
}

function vpOrderForVehicleFitCheck(o) {
  if (!o) return o;
  const eff = orderEffectivePayloadTons(o);
  if (!(eff > 0)) return o;
  if (+(o.reqPayloadTons) > 0) return o;
  return Object.assign({}, o, { reqPayloadTons: eff });
}

function parseCargoDimM(raw) {
  const s = String(raw != null ? raw : '').trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  if (/[^\d.]/.test(s)) return null;
  const n = parseFloat(s);
  if (!(n > 0) || Number.isNaN(n)) return null;
  return n;
}

function validateOrderCargoDimsValues(dims) {
  const errors = [];
  const values = {};
  const fields = [
    ['reqLengthM', 'Длину'],
    ['reqWidthM', 'Ширину'],
    ['reqHeightM', 'Высоту']
  ];
  fields.forEach(([key, label]) => {
    const raw = dims && dims[key];
    const s = String(raw != null ? raw : '').trim();
    if (!s) {
      errors.push(`Укажите ${label.toLowerCase()} груза (м)`);
      return;
    }
    const n = parseCargoDimM(s);
    if (n == null) errors.push(`${label}: число в метрах больше 0`);
    else values[key] = n;
  });
  return { ok: !errors.length, errors, values };
}

function vehicleFitsOrderCore(v, o, hooks) {
  hooks = hooks || {};
  if (!v || !o) return false;
  const spec = hooks.vehicleSpec ? hooks.vehicleSpec(v) : v;
  if (hooks.missingBlock && hooks.missingBlock(spec).length) return false;
  if (hooks.bodyMatch && !hooks.bodyMatch(spec, o)) return false;
  if (hooks.methodMatch && !hooks.methodMatch(spec, o)) return false; // способы погрузки/выгрузки (хук: машина умеет все указанные в заявке)
  const fitO = vpOrderForVehicleFitCheck(o);
  const heightHave =
    hooks.vehicleHeightMForPodbor
      ? hooks.vehicleHeightMForPodbor(spec)
      : typeof globalThis.armadaFleetBodyHeight !== 'undefined' &&
          globalThis.armadaFleetBodyHeight.vehicleHeightMForPodbor
        ? globalThis.armadaFleetBodyHeight.vehicleHeightMForPodbor(spec)
        : +spec.bodyHeightM;
  const pairs = [
    ['reqPayloadTons', 'payloadTons'],
    ['reqLengthM', 'bodyLengthM'],
    ['reqWidthM', 'bodyWidthM'],
  ];
  for (let i = 0; i < pairs.length; i++) {
    const need = +fitO[pairs[i][0]];
    if (!(need > 0)) continue;
    const have = +spec[pairs[i][1]];
    if (!(have > 0)) return false;
    if (have + 1e-9 < need) return false;
  }
  const needH = +fitO.reqHeightM;
  if (needH > 0) {
    const haveH = +heightHave;
    if (!(haveH > 0)) return false;
    if (haveH + 1e-9 < needH) return false;
  }
  return true;
}

function vpSortFleetVehiclesByClosestPayload(vehicles) {
  return (vehicles || []).slice().sort((a, b) => {
    const pa = +(a.payloadTons) || 0;
    const pb = +(b.payloadTons) || 0;
    if (pa !== pb) {
      if (!(pa > 0)) return 1;
      if (!(pb > 0)) return -1;
      return pa - pb;
    }
    return String(a.plate || '').localeCompare(String(b.plate || ''), 'ru');
  });
}

function vpFleetVehiclesMatchingOrder(vehicles, order, hooks) {
  const fitO = vpOrderForVehicleFitCheck(order);
  const specFn = hooks && hooks.vehicleSpec ? hooks.vehicleSpec : (v) => v;
  const ok = (vehicles || []).filter((v) => vehicleFitsOrderCore(v, fitO, hooks));
  return vpSortFleetVehiclesByClosestPayload(
    ok.map((v) => {
      const spec = specFn(v);
      return spec && spec !== v ? Object.assign({}, v, spec) : v;
    })
  );
}

function parseCargoWeightKg(raw, unit) {
  const s = String(raw != null ? raw : '').trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  if (/[^\d.]/.test(s)) return null;
  const n = parseFloat(s);
  if (!(n > 0) || Number.isNaN(n)) return null;
  const u = String(unit || 't').trim();
  return Math.round(u === 'kg' ? n : n * 1000);
}

/** Гостевая форма order.html — поле в килограммах. */
function vpParsePublicCargoWeightKg(raw) {
  return parseCargoWeightKg(raw, 'kg');
}

/** Обязательный вес груза: одно поле (кг/т или reqPayloadTons) или cargoItems[] с весом у каждого. */
function validateOrderCargoWeight(o) {
  const errors = [];
  const src = o || {};
  const items = Array.isArray(src.cargoItems) ? src.cargoItems : null;
  if (items && items.length) {
    items.forEach((it, i) => {
      const label = items.length > 1 ? `Груз ${i + 1}` : 'Груз';
      const w = +(it.weightValue != null ? it.weightValue : it.weight);
      if (!(w > 0)) {
        errors.push(`${label}: укажите вес (т или кг, больше 0)`);
        return;
      }
      const unit = String(it.weightUnit || 't').trim();
      const kg = unit === 'kg' ? w : w * 1000;
      if (!(kg > 0)) errors.push(`${label}: вес должен быть больше 0`);
    });
    const totalKg = orderCargoItemsTotalKg(src);
    if (!errors.length && !(totalKg > 0)) errors.push('Укажите вес груза (т или кг, больше 0)');
    return {
      ok: !errors.length,
      errors,
      cargoWeightKg: totalKg > 0 ? Math.round(totalKg) : null,
      reqPayloadTons: totalKg > 0 ? totalKg / 1000 : null,
    };
  }
  if (src.cargoWeightKg != null && String(src.cargoWeightKg).trim() !== '') {
    const kg = +src.cargoWeightKg;
    if (!(kg > 0)) errors.push('Вес груза должен быть больше 0');
    else {
      return { ok: true, errors: [], cargoWeightKg: kg, reqPayloadTons: kg / 1000 };
    }
  }
  if (src.weightValue != null && String(src.weightValue).trim() !== '') {
    const kg = parseCargoWeightKg(src.weightValue, src.weightUnit);
    if (kg == null) errors.push('Укажите вес груза (т или кг, больше 0)');
    else return { ok: true, errors: [], cargoWeightKg: kg, reqPayloadTons: kg / 1000 };
  }
  const tons = +src.reqPayloadTons;
  if (tons > 0) {
    return {
      ok: true,
      errors: [],
      cargoWeightKg: Math.round(tons * 1000),
      reqPayloadTons: tons,
    };
  }
  errors.push('Укажите вес груза (т или кг, больше 0)');
  return { ok: false, errors, cargoWeightKg: null, reqPayloadTons: null };
}
