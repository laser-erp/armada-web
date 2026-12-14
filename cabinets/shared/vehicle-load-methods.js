/* АРМАДА общий блок — способы погрузки/выгрузки у машины и причины «не подходит» (решение Евгения 02.11, часть 5 плана подбора).
 * У машины: loadMethods[] (id из CUST_LOAD_METHODS; одно и то же на погрузку и выгрузку). Пусто — умолчание по типу кузова
 * (custLoadMethodsForBodyType, store.js; таблица по справочнику Аси). Заявка указала способы — машина должна уметь все;
 * пустой выбор в заявке — без ограничений. Тип известен таблице? Нет и loadMethods не заданы — НЕ исключаем, а «уточнить у перевозчика». */
const VEHICLE_LOAD_SPECIALTY_IDS = ['pour', 'pneumatic', 'hydraulic', 'electric', 'diesel_compressor'];

function vehicleLoadMethodsDefault(v) {
  return typeof custLoadMethodsForBodyType === 'function' ? custLoadMethodsForBodyType(v && v.bodyTypeId) : [];
}

/** Способы машины: заданные руками, иначе умолчание по типу кузова. */
function vehicleLoadMethods(v) {
  const own = v && Array.isArray(v.loadMethods) ? v.loadMethods.filter(Boolean) : [];
  return own.length ? own : vehicleLoadMethodsDefault(v);
}

/** Способы машины известны: заданы руками или для типа есть запись в таблице. */
function vehicleLoadMethodsKnown(v) {
  if (v && Array.isArray(v.loadMethods) && v.loadMethods.some(Boolean)) return true;
  return typeof custLoadMethodsHasRecord === 'function' ? custLoadMethodsHasRecord(v && v.bodyTypeId) : false;
}

function vehicleLoadMethodLabel(id) {
  return typeof custLoadMethodLabel === 'function' ? custLoadMethodLabel(id) : id;
}

/** @returns {{missingLoad:string[], missingUnload:string[], requested:boolean, unknown:boolean}} */
function vehicleLoadMethodsMismatch(v, o) {
  const reqLoad = o && Array.isArray(o.loadingMethods) ? o.loadingMethods.filter(Boolean) : [];
  const reqUnload = o && Array.isArray(o.unloadingMethods) ? o.unloadingMethods.filter(Boolean) : [];
  const requested = !!(reqLoad.length || reqUnload.length);
  if (!requested || !v) return { missingLoad: [], missingUnload: [], requested, unknown: false };
  if (!vehicleLoadMethodsKnown(v)) return { missingLoad: [], missingUnload: [], requested, unknown: true };
  const have = new Set(vehicleLoadMethods(v));
  return { missingLoad: reqLoad.filter((x) => !have.has(x)), missingUnload: reqUnload.filter((x) => !have.has(x)), requested, unknown: false };
}

/** Хук подбора (methodMatch): машина умеет все способы заявки; неизвестные способы не исключают. */
function vehicleLoadMethodsMatchOrder(v, o) {
  const m = vehicleLoadMethodsMismatch(v, o);
  return !m.missingLoad.length && !m.missingUnload.length;
}

/** Пометка для списка: способы заявки указаны, а у машины неизвестны. */
function vehicleLoadMethodsNote(v, o) {
  return vehicleLoadMethodsMismatch(v, o).unknown ? 'способы погрузки не подтверждены — уточните у перевозчика' : '';
}

function vehicleLoadMethodsReasons(v, o) {
  const m = vehicleLoadMethodsMismatch(v, o);
  const reasons = [];
  const onlyRear = vehicleLoadMethods(v).filter((x) => x !== 'tail_lift').join() === 'rear';
  [['погрузка', m.missingLoad], ['выгрузка', m.missingUnload]].forEach(([kind, miss]) => {
    if (!miss.length) return;
    reasons.push(onlyRear ? `только задняя ${kind}` : `нет способа (${kind}): ${miss.map(vehicleLoadMethodLabel).join(', ')}`);
  });
  return reasons;
}

/** Все причины «не подходит» одним списком: тип кузова, перегруз/тоннаж, габариты, способы погрузки/выгрузки. */
function vehicleMismatchReasons(v, o) {
  const reasons = [];
  if (!v || !o) return reasons;
  const fitO = typeof orderForVehicleFitCheck === 'function' ? orderForVehicleFitCheck(o) : o;
  if (typeof vehicleBodyTypeMatchesOrder === 'function' && !vehicleBodyTypeMatchesOrder(v, fitO)) reasons.push('тип кузова не подходит');
  const need = +fitO.reqPayloadTons;
  if (need > 0) {
    const have = +v.payloadTons;
    if (!(have > 0)) reasons.push('грузоподъёмность машины не указана');
    else if (have + 1e-9 < need) reasons.push(`перегруз: груз ${String(need).replace('.', ',')} т, грузоподъёмность ${String(have).replace('.', ',')} т`);
  }
  [['reqLengthM', 'bodyLengthM', 'длина'], ['reqWidthM', 'bodyWidthM', 'ширина']].forEach(([rk, vk, label]) => {
    const r = +fitO[rk];
    if (r > 0 && !(+v[vk] >= r - 1e-9)) reasons.push(`${label} кузова меньше нужной (${String(r).replace('.', ',')} м)`);
  });
  vehicleLoadMethodsReasons(v, fitO).forEach((x) => reasons.push(x));
  return reasons;
}

/* ——— форма: чекбоксы способов в карточке ТС ——— */
function vehicleLoadMethodsFieldsHtml(prefix, v) {
  return `<div class="svc-full" id="${prefix}-load-methods-wrap"><span class="meta">Способы погрузки и выгрузки</span><div id="${prefix}-load-methods" style="display:flex;flex-wrap:wrap;gap:4px 14px"></div><p class="hint">По умолчанию — как у типа кузова; изменённый набор запоминается для этой машины.</p></div>`;
}

function vehicleLoadMethodsBind(prefix, bodyTypeEl, v) {
  const host = document.getElementById(prefix + '-load-methods');
  if (!host || typeof CUST_LOAD_METHODS === 'undefined') return;
  let custom = !!(v && Array.isArray(v.loadMethods) && v.loadMethods.some(Boolean));
  let selected = new Set(vehicleLoadMethods(v));
  const typeNow = () => (bodyTypeEl && bodyTypeEl.value) || (v && v.bodyTypeId) || '';
  const paint = () => {
    const def = custLoadMethodsForBodyType(typeNow());
    host.innerHTML = CUST_LOAD_METHODS
      .filter((m) => !VEHICLE_LOAD_SPECIALTY_IDS.includes(m.id) || def.includes(m.id) || selected.has(m.id))
      .map((m) => `<label class="check"><input type="checkbox" data-load-method="${m.id}"${selected.has(m.id) ? ' checked' : ''}/> ${m.label}</label>`).join('');
    host.querySelectorAll('[data-load-method]').forEach((cb) => {
      cb.onchange = () => {
        custom = true;
        selected = new Set([...host.querySelectorAll('[data-load-method]')].filter((x) => x.checked).map((x) => x.dataset.loadMethod));
      };
    });
  };
  if (bodyTypeEl) {
    bodyTypeEl.addEventListener('change', () => {
      if (!custom) selected = new Set(custLoadMethodsForBodyType(typeNow()));
      paint();
    });
  }
  paint();
}

/** Что сохранить в машину: [] если набор совпал с умолчанием типа (тогда он и дальше следует за типом), иначе явный список. */
function vehicleLoadMethodsRead(prefix, bodyTypeId) {
  const host = document.getElementById(prefix + '-load-methods');
  if (!host) return null;
  const ticked = [...host.querySelectorAll('[data-load-method]')].filter((x) => x.checked).map((x) => x.dataset.loadMethod);
  const def = custLoadMethodsForBodyType(bodyTypeId);
  const same = ticked.length === def.length && ticked.every((x) => def.includes(x));
  return same ? [] : ticked;
}
