/* Вторая половина core/doc-templates/doc-template-doc-templates-root.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ doc-template-doc-templates-root.js. */

function getDocTemplateBody(spaceId, templateId) {
  if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(templateId)) {
    return typeof getSignOperatorLetterBody === 'function'
      ? getSignOperatorLetterBody(spaceId, templateId)
      : (typeof defaultSignOperatorLetterBody === 'function' ? defaultSignOperatorLetterBody(templateId) : '');
  }
  if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(templateId)) {
    return typeof getOperatorLetterBody === 'function'
      ? getOperatorLetterBody(templateId)
      : defaultOperatorLetterBody(templateId);
  }
  const rec = getDocTemplateRecord(spaceId, templateId);
  if (rec && rec.body) return String(rec.body);
  return defaultDocTemplateBody(templateId);
}

function setDocTemplateBody(spaceId, templateId, body) {
  if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(templateId)) {
    return typeof setSignOperatorLetterBody === 'function'
      ? setSignOperatorLetterBody(spaceId, templateId, body)
      : false;
  }
  if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(templateId)) {
    return typeof setOperatorLetterBody === 'function'
      ? setOperatorLetterBody(templateId, body)
      : false;
  }
  if (!spaceId || !templateId) return false;
  docTemplatesRoot();
  if (!state.docTemplates.spaces[spaceId]) state.docTemplates.spaces[spaceId] = {};
  state.docTemplates.spaces[spaceId][templateId] = {
    body: String(body || ''),
    updatedAt: new Date().toISOString()
  };
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('doc-template');
  return true;
}

function canEditDocTemplatesForSpace(spaceId) {
  if (!currentAdmin || !spaceId) return false;
  const sid = typeof currentSpaceId === 'function' ? currentSpaceId() : null;
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return sid === spaceId;
  return sid === spaceId;
}

function docTemplateSampleOrder(spaceId) {
  const deleted = typeof deletedOrderIdSet === 'function' ? deletedOrderIdSet() : new Set();
  const list = (state.orders || []).filter(o => o && !deleted.has(o.id) && (o.spaceId === spaceId || o.partnerSpaceId === spaceId));
  list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return list[0] || null;
}

function buildDocTemplateContext(order, spaceId) {
  const o = order || {};
  const sid = spaceId || o.spaceId || o.partnerSpaceId || (typeof currentSpaceId === 'function' ? currentSpaceId() : null);
  const co = typeof currentOwnCompany === 'function' && sid === (typeof currentSpaceId === 'function' ? currentSpaceId() : null)
    ? currentOwnCompany()
    : null;
  const carrierCo = co
    || (o.ownCompanyId ? findCompanyById(o.ownCompanyId) : null)
    || (typeof carrierOwnCompanyForSpace === 'function' ? carrierOwnCompanyForSpace(sid) : null);
  const customerCo = findCompanyById(o.customerId) || findCompanyByName(o.customer);
  const carrier = typeof resolveParty === 'function'
    ? resolveParty(carrierCo && carrierCo.id, carrierCo && carrierCo.name || o.ownCompanyName, sid)
    : { name: o.ownCompanyName || '—', inn: '', address: '' };
  const customer = typeof resolveParty === 'function'
    ? resolveParty(customerCo && customerCo.id, customerCo && customerCo.name || o.customer, sid)
    : { name: o.customer || '—', inn: '', address: '' };
  const rate = typeof clientRate === 'function' ? clientRate(o) : null;
  const amount = rate != null ? `${typeof fmt === 'function' ? fmt(rate) : rate} ₽` : '—';
  const driver = typeof orderDocDriverName === 'function' ? orderDocDriverName(o) : ((o.transportApp && o.transportApp.driverName) || o.driverName || '—');
  const plate = typeof orderDocVehiclePlate === 'function' ? orderDocVehiclePlate(o) : ((o.transportApp && o.transportApp.vehiclePlate) || o.vehiclePlate || '—');
  const passport = orderPassportText(o);
  const license = orderLicenseNo(o);
  const sts = orderStsText(o);
  const today = typeof dayOnly === 'function' ? dayOnly(new Date().toISOString()) : new Date().toLocaleDateString('ru-RU');
  const shipper = typeof orderShipperParty === 'function' ? orderShipperParty(o) : null;
  const consignee = typeof orderConsigneeParty === 'function' ? orderConsigneeParty(o) : null;
  const payment = typeof orderPaymentDocLines === 'function' ? orderPaymentDocLines(o) : amount;
  return {
    '{{carrier.name}}': carrier.name || '—',
    '{{carrier.inn}}': carrier.inn || '—',
    '{{carrier.address}}': carrier.address || '—',
    '{{customer.name}}': customer.name || '—',
    '{{customer.inn}}': (customer.inn || String(o.customerInn || '').trim()) || '—',
    '{{order.number}}': o.sequentialNumber != null ? String(o.sequentialNumber) : '—',
    '{{order.date}}': typeof dayOnly === 'function' ? dayOnly(o.createdAt) || today : today,
    '{{order.route}}': typeof routeText === 'function' ? routeText(o) || '—' : '—',
    '{{order.amount}}': amount,
    '{{order.driver}}': driver,
    '{{order.plate}}': plate,
    '{{order.driverPassport}}': passport || '—',
    '{{order.driverLicense}}': license || '—',
    '{{order.vehicleSts}}': sts || '—',
    '{{order.vehicleAt}}': o.vehicleAt && typeof dateTime === 'function' ? dateTime(o.vehicleAt) : '—',
    '{{order.shipper}}': typeof orderPartyPlain === 'function' ? orderPartyPlain(shipper) : '—',
    '{{order.consignee}}': typeof orderPartyPlain === 'function' ? orderPartyPlain(consignee) : '—',
    '{{order.cargo}}': typeof orderCargoPlain === 'function' ? orderCargoPlain(o) : '—',
    '{{order.vehicleReq}}': typeof orderVehicleReqPlain === 'function' ? orderVehicleReqPlain(o) : '—',
    '{{order.payment}}': payment || amount,
    '{{today}}': today
  };
}
