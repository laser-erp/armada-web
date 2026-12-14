/* Функции из vehicle-catalog-ui.js (vehicleCatalogType, catalogTypeForBodyTypeId, loadCatalogRows, catalogLabel …) — перенесено без изменений, фаза 7.4. Грузится ДО vehicle-catalog-ui.js. */

function vehicleCatalogType(v) {
  const cls = String(v && v.vehicleClass || '').trim();
  if (cls === 'avtokran') return 'avtokranModels';
  if (cls === 'manipulator') return 'manipulatorModels';
  if (cls === 'tral') return 'tralModels';
  const body = String((v && v.bodyTypeId) || '').trim();
  if (body === 'avtokran') return 'avtokranModels';
  if (body === 'manipulator') return 'manipulatorModels';
  if (body === 'tral') return 'tralModels';
  return 'truckModels';
}

function catalogTypeForBodyTypeId(bodyTypeId) {
  const b = String(bodyTypeId || '').trim();
  if (b === 'avtokran') return 'avtokranModels';
  if (b === 'manipulator') return 'manipulatorModels';
  if (b === 'tral') return 'tralModels';
  return 'truckModels';
}

async function loadCatalogRows(type) {
  if (!type) return [];
  if (cache[type]) return cache[type];
  if (typeof ensureArmadaApiToken === 'function') {
    try {
      await ensureArmadaApiToken({ pin: 'sync', meta: { role: 'sync' } });
    } catch (_) {}
  }
  if (typeof fetchArmadaApi !== 'function' || typeof armadaApiJsonHeaders !== 'function') return [];
  const res = await fetchArmadaApi(
    '/catalogs?type=' + encodeURIComponent(type),
    { headers: armadaApiJsonHeaders() },
    60000
  );
  if (!res.ok) return [];
  const json = await res.json();
  const rows = Array.isArray(json.data) ? json.data : [];
  cache[type] = rows;
  return rows;
}

function catalogLabel(rec) {
  const d = rec.data || {};
  return rec.name || [d.make, d.model].filter(Boolean).join(' ').trim() || rec.code;
}

function buildBenchmarkFromRecord(rec) {
  if (!rec) return null;
  const d = rec.data || {};
  const b = { code: rec.code, type: rec.type };
  if (rec.type === 'truckModels') {
    b.payloadTons = d.gvwTons;
    b.axles = d.axles;
    b.enginePower = d.power;
    b.bodyTypeId = CATALOG_GROUP_BODY[rec.group] || CATALOG_GROUP_BODY[d.type] || null;
  } else {
    b.bodyLengthM = d.lengthM;
    b.bodyWidthM = d.widthM;
    b.bodyHeightM = d.heightM;
    b.payloadTons = d.payloadTons != null ? d.payloadTons : d.gvwTons;
    b.bodyTypeId = CATALOG_GROUP_BODY[rec.group] || null;
    if (rec.type === 'avtokranModels' || rec.type === 'manipulatorModels') {
      b.crane = {
        maxLiftTons: d.maxLiftTons,
        maxReachM: d.maxReachM,
        liftCurve: d.liftCurve,
        hasOutriggers: d.hasOutriggers,
        outriggerConfigs: d.outriggerConfigs,
      };
      b.bodyTypeId = rec.type === 'avtokranModels' ? 'avtokran' : 'manipulator';
    }
  }
  const openFloor = {
    board: 1.2, platform: 1.0, tral: 0.95, lowbed: 0.85, manipulator: 1.15,
    container_carrier: 1.25, dump: 1.2,
  };
  if (b.bodyTypeId && openFloor[b.bodyTypeId]) b.loadingFloorHeightM = openFloor[b.bodyTypeId];
  return b;
}

function applyCatalogRecord(v, rec, manual) {
  if (!v || !rec) return v;
  const d = rec.data || {};
  const make = d.make || '';
  const model = d.model || '';
  v.modelId = rec.code;
  v.catalogType = rec.type;
  const bench = buildBenchmarkFromRecord(rec);
  v.catalogBenchmark = bench;
  if (!manual) {
    v.makeModel = [make, model].filter(Boolean).join(' ').trim() || v.makeModel;
    const bodyFromGroup = CATALOG_GROUP_BODY[rec.group] || CATALOG_GROUP_BODY[d.type];
    if (bodyFromGroup) v.bodyTypeId = bodyFromGroup;
    if (rec.type === 'truckModels') {
      if (d.gvwTons != null) v.payloadTons = d.gvwTons;
      if (d.axles != null) v.axles = d.axles;
      if (d.power != null) v.enginePower = d.power;
    } else {
      if (d.lengthM != null) v.bodyLengthM = d.lengthM;
      if (d.widthM != null) v.bodyWidthM = d.widthM;
      if (d.heightM != null) v.bodyHeightM = d.heightM;
      if (d.payloadTons != null && !(+v.payloadTons > 0)) v.payloadTons = d.payloadTons;
    }
    if (rec.type === 'avtokranModels' || rec.type === 'manipulatorModels') {
      v.crane = Object.assign({}, v.crane || {}, {
        modelId: rec.code,
        model: [make, model].filter(Boolean).join(' ').trim(),
        maxLiftTons: d.maxLiftTons,
        maxReachM: d.maxReachM,
        liftCurve: d.liftCurve,
        hasOutriggers: d.hasOutriggers != null ? d.hasOutriggers : !!(v.crane && v.crane.hasOutriggers),
        outriggerConfigs: d.outriggerConfigs,
        correctedByOwner: false,
      });
      if (d.outriggerConfigs && d.outriggerConfigs[0]) {
        const og = d.outriggerConfigs[0];
        v.crane.outriggerSpan = { lengthM: og.lengthM, widthM: og.widthM };
      }
      v.bodyTypeId = rec.type === 'avtokranModels' ? 'avtokran' : 'manipulator';
    }
    v.catalogCorrectedByOwner = false;
    if (v.crane) v.crane.correctedByOwner = false;
  }
  return v;
}

function applyBenchmarkToVehicle(v, bench, manual) {
  if (!v || !bench || manual) return v;
  if (bench.payloadTons != null) v.payloadTons = bench.payloadTons;
  if (bench.bodyLengthM != null) v.bodyLengthM = bench.bodyLengthM;
  if (bench.bodyWidthM != null) v.bodyWidthM = bench.bodyWidthM;
  if (bench.bodyHeightM != null) v.bodyHeightM = bench.bodyHeightM;
  if (bench.bodyTypeId) v.bodyTypeId = bench.bodyTypeId;
  if (bench.axles != null) v.axles = bench.axles;
  if (bench.enginePower != null) v.enginePower = bench.enginePower;
  if (bench.crane) {
    v.crane = Object.assign({}, v.crane || {}, bench.crane, { correctedByOwner: false });
  }
  return v;
}

function catalogSelectHtml(rows, selectedCode) {
  const opts = ['<option value="">— из справочника —</option>'].concat(
    rows.map((r) => {
      const label = catalogLabel(r);
      const sel = r.code === selectedCode ? ' selected' : '';
      return (
        '<option value="' +
        (typeof esc === 'function' ? esc(r.code) : r.code) +
        '"' +
        sel +
        '>' +
        (typeof esc === 'function' ? esc(label) : label) +
        '</option>'
      );
    })
  );
  return opts.join('');
}

function isStagingHost() {
  try {
    return (location.hostname || '').toLowerCase() === 'staging.app.armada.sx';
  } catch (_) {
    return false;
  }
}

async function postCustomCatalogRow(type, make, model, data) {
  if (typeof fetchArmadaApi !== 'function' || typeof armadaApiJsonHeaders !== 'function') return null;
  const res = await fetchArmadaApi(
    '/catalogs',
    {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, armadaApiJsonHeaders()),
      body: JSON.stringify({ type, make, model, data }),
    },
    30000
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  delete cache[type];
  return json.data || json.record || null;
}
