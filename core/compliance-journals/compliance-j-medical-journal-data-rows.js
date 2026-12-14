/* Функции из compliance-journals.js (medicalJournalDataRows, renderTechControlJournalHtml, renderPreTripMedicalJournalHtml, renderComplianceJournalsHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО compliance-journals.js. */

function medicalJournalDataRows(spaceId) {
  complianceJournalEnsureBackfill(spaceId);
  const rows = preTripMedicalJournalForSpace(spaceId).map((e) => ({
    ...e,
    _at: e.at,
    _driver: e.driverName,
  }));
  // Медосмотр первым (Евгений 26.10): при открытии смены — запись «ожидает осмотра» (дата, ФИО), данные — при осмотре
  const pending = typeof medFirstPendingJournalRows === 'function' ? medFirstPendingJournalRows(spaceId) : [];
  return pending.concat(rows);
}

function renderTechControlJournalHtml(spaceId) {
  if (typeof renderRegisteredAdminJournal === 'function') {
    return renderRegisteredAdminJournal('tech-control', spaceId);
  }
  return '';
}

function renderPreTripMedicalJournalHtml(spaceId) {
  if (typeof renderRegisteredAdminJournal === 'function') {
    return renderRegisteredAdminJournal('medical', spaceId);
  }
  return '';
}

function renderComplianceJournalsHtml(spaceId) {
  return renderTechControlJournalHtml(spaceId) + renderPreTripMedicalJournalHtml(spaceId);
}

function wireComplianceJournalsPanel() {
  if (typeof wireAdminJournalsPanel === 'function') wireAdminJournalsPanel();
}
