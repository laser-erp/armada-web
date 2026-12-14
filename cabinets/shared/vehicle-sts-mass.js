/* АРМАДА общий блок — масса ТС по СТС → грузоподъёмность (задание Евгения 01.11, БАГИ №149):
 * «Разрешённая максимальная масса, кг» (СТС п. F.1) и «Масса без нагрузки (в снаряжённом состоянии), кг — СТС п. G / ЭПТС».
 * Грузоподъёмность = (F.1 − G) / 1000 т. Ручной ввод payloadTons — только если обоих полей нет.
 * Прицеп не считается (не сделано). */
const VEHICLE_STS_ERR_BOTH = 'Укажите обе массы: разрешённую максимальную и без нагрузки (в снаряжённом состоянии)';
const VEHICLE_STS_ERR_POSITIVE = 'Масса должна быть больше нуля';
const VEHICLE_AXLES_ERR = 'Число осей — целое число от 1 до 9';
const VEHICLE_STS_ERR_ORDER = 'Масса без нагрузки (в снаряжённом состоянии) должна быть меньше разрешённой максимальной массы';

function vehicleStsMassParse(raw) {
  const s = String(raw == null ? '' : raw).replace(/\s/g, '').replace(',', '.');
  if (s === '') return { empty: true, n: null };
  const n = Number(s);
  return { empty: false, n: Number.isFinite(n) ? n : NaN };
}

/** @returns {{state:'none'|'ok'|'error', tons?:number, maxKg?:number, curbKg?:number, error?:string}} */
function vehicleStsMassCalc(maxRaw, curbRaw) {
  const a = vehicleStsMassParse(maxRaw);
  const b = vehicleStsMassParse(curbRaw);
  if (a.empty && b.empty) return { state: 'none' };
  if (a.empty || b.empty) return { state: 'error', error: VEHICLE_STS_ERR_BOTH };
  if (!(a.n > 0) || !(b.n > 0)) return { state: 'error', error: VEHICLE_STS_ERR_POSITIVE };
  if (b.n >= a.n) return { state: 'error', error: VEHICLE_STS_ERR_ORDER };
  return { state: 'ok', maxKg: a.n, curbKg: b.n, tons: Math.round(a.n - b.n) / 1000 };
}

function vehicleStsMassShow(elMax, elCurb, elErr, error) {
  if (elErr) {
    elErr.textContent = error || '';
    elErr.hidden = !error;
  }
  [elMax, elCurb].forEach((el) => {
    if (el && el.classList) {
      if (error) el.classList.add('field-invalid');
      else el.classList.remove('field-invalid');
    }
  });
}

/** Читает поля, показывает ошибку под полем. none → ручной ввод тоннажа как раньше (payloadTons не задан). */
/** Число осей (ПП № 2060, Прил.3): пусто → null; целое 1–9; иначе NaN. */
function vehicleAxlesParse(raw) {
  const s = String(raw == null ? '' : raw).replace(/\s/g, '');
  if (s === '') return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 9 ? n : NaN;
}

function vehicleStsMassRead(elMax, elCurb, elPay, elErr, elAxles) {
  const c = vehicleStsMassCalc(elMax ? elMax.value : '', elCurb ? elCurb.value : '');
  const axles = elAxles ? vehicleAxlesParse(elAxles.value) : undefined; // нет поля в форме — число осей не трогаем
  const err = c.state === 'error' ? c.error : (Number.isNaN(axles) ? VEHICLE_AXLES_ERR : '');
  vehicleStsMassShow(elMax, elCurb, elErr, err);
  if (err) return { ok: false, error: err };
  if (c.state === 'none') return { ok: true, stsMaxMassKg: null, stsCurbMassKg: null, axles };
  if (elPay) elPay.value = String(c.tons);
  return { ok: true, stsMaxMassKg: c.maxKg, stsCurbMassKg: c.curbKg, payloadTons: c.tons, axles };
}

/** Подпись: при вводе обеих масс тоннаж считается сам и не правится руками; ошибка — под полем. */
function vehicleStsMassBind(elMax, elCurb, elPay, elErr) {
  if (!elMax || !elCurb) return;
  const sync = () => {
    const c = vehicleStsMassCalc(elMax.value, elCurb.value);
    vehicleStsMassShow(elMax, elCurb, elErr, c.state === 'error' ? c.error : '');
    if (elPay) {
      if (c.state === 'ok') {
        elPay.value = String(c.tons);
        elPay.readOnly = true;
      } else {
        elPay.readOnly = false;
      }
    }
  };
  elMax.addEventListener('input', sync);
  elCurb.addEventListener('input', sync);
  sync();
}

/** Записывает результат vehicleStsMassRead в объект машины. */
function vehicleStsMassApplyToVehicle(v, res) {
  if (!v || !res || !res.ok) return v;
  v.stsMaxMassKg = res.stsMaxMassKg;
  v.stsCurbMassKg = res.stsCurbMassKg;
  if (res.axles !== undefined) v.axles = res.axles;
  if (res.payloadTons != null) v.payloadTons = res.payloadTons;
  return v;
}
