/* АРМАДА — путевой лист: данные для полей приказа Минтранса № 390 (ВУ, ТС и прицеп, вид перевозки и сообщения, ИП). Фаза З35. */

/** ВУ водителя: номер из смены или записи водителя (поле licenseNo; старые имена — для совместимости), дата выдачи. */
function waybillDriverLicense(shift, rec) {
  const no = String((shift && shift.driverLicense) || (rec && (rec.licenseNo || rec.license || rec.licenseNumber)) || '').trim();
  const issuedAt = String((shift && shift.driverLicenseIssuedAt) || (rec && rec.licenseIssuedAt) || '').trim();
  return { license: no, licenseIssuedAt: issuedAt };
}

function waybillDateRu(iso) {
  const s = String(iso || '').trim();
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
}

/** Запись машины по госномеру смены (в своём space, если есть). */
function waybillFindVehicle(shift) {
  const plate = typeof normalizeRuPlate === 'function' ? normalizeRuPlate(shift && shift.vehiclePlate) : String((shift && shift.vehiclePlate) || '').trim().toUpperCase();
  if (!plate || plate === '—') return null;
  const sid = shift.spaceId || shift.ownCompanyId || '';
  const list = (typeof state !== 'undefined' && state.vehicles ? state.vehicles : []).filter((v) => {
    if (!v || !v.plate) return false;
    const vp = typeof normalizeRuPlate === 'function' ? normalizeRuPlate(v.plate) : String(v.plate).trim().toUpperCase();
    return vp === plate;
  });
  if (!list.length) return null;
  return list.find((v) => sid && v.spaceId === sid) || list[0];
}

/** Модель, тип кузова и прицеп — из записи машины (приказ № 390 п.3). */
function waybillVehicleInfo(shift) {
  const v = waybillFindVehicle(shift);
  const model = String((shift && (shift.vehicleModel || shift.vehicleName)) || (v && v.makeModel) || '').trim();
  const bodyType = v && v.bodyTypeId && typeof bodyTypeLabel === 'function' ? bodyTypeLabel(v.bodyTypeId) : '';
  const trailerPlate = v && v.hasTrailer ? String(v.trailerPlate || '').trim() : '';
  return { model, bodyType, hasTrailer: !!(v && v.hasTrailer), trailerPlate };
}

const WAYBILL_MESSAGE_LABELS = { city: 'городское', suburb: 'пригородное', intercity: 'междугородное', international: 'международное' };

/** Вид перевозки и вид сообщения по заказам смены (приказ № 390 п.5–6). Без заказов — только то, что уже записано. */
function waybillKinds(shift, prev) {
  const orders = ((shift && shift.orders) || []).filter((o) => o && o.id && !o.cancelledAt);
  const modes = [];
  orders.forEach((o) => {
    const m = o.tripMode === 'intercity' || o.tripMode === 'suburb' ? o.tripMode : 'city';
    if (modes.indexOf(m) < 0) modes.push(m);
  });
  const order = ['city', 'suburb', 'intercity'];
  modes.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const transportKind = (shift && shift.transportKind) || (orders.length ? 'commercial' : (prev && prev.transportKind) || 'cargo');
  const messageKind = (shift && shift.messageKind) || (modes.length ? modes.join(',') : (prev && prev.messageKind) || '');
  return { transportKind, messageKind };
}

function waybillTransportKindLabel(k) {
  if (k === 'commercial') return 'коммерческая перевозка грузов по договору перевозки';
  if (k === 'own') return 'перевозка для собственных нужд';
  return 'перевозка грузов';
}

function waybillMessageKindLabel(k) {
  const s = String(k || '').trim();
  if (!s) return '—';
  return s.split(',').map((x) => WAYBILL_MESSAGE_LABELS[x.trim()] || x.trim()).join(', ');
}

/** ИП: ИНН из 12 цифр. */
function waybillIssuerIsIp(issuer) {
  return /^\d{12}$/.test(String((issuer && issuer.inn) || '').trim());
}

/** Реквизиты лица, оформившего лист, одной строкой: ИП — «ОГРНИП» и «адрес регистрации», телефон. */
function waybillIssuerReqLine(issuer) {
  const i = issuer || {};
  const ip = waybillIssuerIsIp(i);
  return [
    i.address ? (ip ? 'адрес регистрации: ' : '') + i.address : '',
    i.inn ? 'ИНН ' + i.inn : '',
    i.kpp ? 'КПП ' + i.kpp : '',
    i.ogrn ? (ip ? 'ОГРНИП ' : 'ОГРН ') + i.ogrn : '',
    i.phone ? 'тел. ' + i.phone : '',
  ].filter(Boolean).join(' · ');
}
