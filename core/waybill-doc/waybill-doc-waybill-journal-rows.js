/* Функции из waybill-doc.js (waybillJournalRows, renderWaybillJournalHtml) — перенесено без изменений, фаза 7.4. Грузится ДО waybill-doc.js. */

function waybillJournalRows(spaceId) {
  return listWaybillsForSpace(spaceId).map((r) => ({
    ...r,
    _at: r.issuedAt,
    _driver: r.driverName,
    _plate: r.vehiclePlate,
    _status: r.endedAt ? 'closed' : 'open',
  }));
}

function renderWaybillJournalHtml(spaceId) {
  if (typeof renderRegisteredAdminJournal === 'function') {
    return renderRegisteredAdminJournal('waybill', spaceId);
  }
  return '';
}
