/* Функции из fleet-rates.js (marketRatesForBodyType, applyMarketRatesFromCatalog, outsideKadLabel, promptExchangeConflict) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates.js. */

function marketRatesForBodyType(catalogs, bodyTypeId) {
  const t = String(bodyTypeId || 'board').trim();
  return (catalogs || []).filter((c) => {
    if (!c || c.type !== 'marketRates') return false;
    const g = String(c.group || (c.data && c.data.class) || '').trim();
    return g === t;
  });
}

function applyMarketRatesFromCatalog(vehicle, catalogs) {
  const typeId = String((vehicle && (vehicle.bodyTypeId || vehicle.vehicleClass)) || 'board').trim();
  const rows = marketRatesForBodyType(catalogs, typeId);
  if (!rows.length) return { ok: false, reason: 'no_rows', typeId };
  const rates =
    vehicle && vehicle.rates && typeof vehicle.rates === 'object'
      ? normalizeVehicleRates(vehicle)
      : defaultRates();
  const codes = [];
  rows.forEach((row) => {
    if (!row || !row.data) return;
    patchRatesFromMarketData(rates, row.data);
    if (row.code) codes.push(row.code);
  });
  if (codes.length) rates.marketRateCode = codes[codes.length - 1];
  rates.correctedByOwner = false;
  return { ok: true, rates, codes, typeId };
}

function outsideKadLabel(code) {
  return OUTSIDE_KAD_LABELS[code] || code;
}

function promptExchangeConflict(conflict, company) {
  const signed = conflict.signed || [];
  const nums = signed.map((o) => o.sequentialNumber).join(', ');
  const penalty = cancellationPenaltyAmount(company, 12);
  const msg =
    'На это авто уже подписаны заявки на завтра (№' +
    nums +
    ').\n\n' +
    '1 — взять срочный, отменить завтрашний (штраф ~' +
    penalty +
    ' ₽)\n' +
    '2 — взять срочный, завтрашний на другую машину\n' +
    '3 — отказаться от срочного';
  const choice = prompt(msg, '3');
  if (choice === '1') return { action: 'cancel_signed', penalty };
  if (choice === '2') return { action: 'reassign' };
  return { action: 'abort' };
}
