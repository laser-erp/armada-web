/* АРМАДА — журналы предрейсового техконтроля (приказ Минтранса № 9) и медосмотров (отметки допуска) */

const COMPLIANCE_JOURNAL_NPA_TECH =
  'Приказ Минтранса России от 15.01.2021 № 9 (п. 9–11): журнал на бумаге или в электронном виде; '
  + 'в электронной форме сведения заверяются ЭП (63-ФЗ). Допускаются дополнительные реквизиты (п. 12).';
const COMPLIANCE_JOURNAL_NPA_MED =
  'Предрейсовый медосмотр — Приказ Минздрава № 266н от 30.05.2023. Журнал учёта отметок в системе; '
  + 'организация и форма ведения — у медорганизации/перевозчика по правилам 266н.';

if (typeof adminJournalRegister === 'function') {
  adminJournalRegister({
    id: 'tech-control',
    title: 'Журнал техконтроля ТС',
    hint: COMPLIANCE_JOURNAL_NPA_TECH,
    emptyTitle: 'Записей техконтроля пока нет',
    emptyHint: 'Появятся после отметки предрейсового (или послерейсового) техконтроля на доске ЕТО.',
    exportName: 'tech-control-journal',
    printTitle: 'Журнал регистрации результатов контроля технического состояния ТС',
    printNpa: COMPLIANCE_JOURNAL_NPA_TECH,
    resultOptions: [
      { value: 'pass', label: 'Пройден' },
      { value: 'fail', label: 'Не пройден' },
    ],
    resultValue: (e) => (e.passed ? 'pass' : 'fail'),
    getRows: techControlJournalDataRows,
    searchBlob: (e) => [e.vehicleMakeModel, e.vehiclePlate, e.driverName, e.responsibleName, e.remarks, e.etoRef].join(' '),
    columns: [
      { label: 'Дата/время', cell: (e) => esc(formatJournalDateTime(e.at)) },
      { label: 'Этап', cell: (e) => esc(e.phaseLabel || '—') },
      { label: 'ТС', cell: (e) => esc(e.vehicleMakeModel || '—') },
      { label: 'Госномер', cell: (e) => adminJournalPlateHtml(e.vehiclePlate) },
      { label: 'Водитель', cell: (e) => esc(e.driverName || '—') },
      { label: 'Одометр', align: 'num', cell: (e) => (e.odometer != null ? esc(String(e.odometer)) : '—') },
      { label: 'Результат', cell: (e) => (e.passed ? adminJournalBadge('ok', 'Пройден') : adminJournalBadge('bad', 'Не выпускать')) },
      { label: 'Ответственный', cell: (e) => esc(e.responsibleName || '—') },
    ],
    printColumns: [
      { label: 'Дата/время', key: 'at', type: 'datetime' },
      { label: 'Этап', key: 'phaseLabel' },
      { label: 'Марка, модель', key: 'vehicleMakeModel' },
      { label: 'Госномер', key: 'vehiclePlate', type: 'plate' },
      { label: 'Водитель', key: 'driverName' },
      { label: 'Одометр', key: 'odometer', align: 'num' },
      { label: 'Результат', key: 'resultLabel' },
      { label: 'Контролёр', key: 'responsibleName' },
      { label: 'Замечания', key: 'remarks' },
    ],
    cardHtml: (e) => `<div class="adm-j-card-line">${adminJournalPlateHtml(e.vehiclePlate)} · ${e.passed ? adminJournalBadge('ok', 'Пройден') : adminJournalBadge('bad', 'Стоп')}</div>
      <div class="adm-j-card-line muted">${esc(formatJournalDateTime(e.at))} · ${esc(e.driverName || '—')}</div>`,
    detailHtml: (e) => `<dl>
      <dt>Дата/время</dt><dd>${esc(formatJournalDateTime(e.at))}</dd>
      <dt>Этап</dt><dd>${esc(e.phaseLabel || '—')}</dd>
      <dt>ТС</dt><dd>${esc(e.vehicleMakeModel || '—')} · ${adminJournalPlateHtml(e.vehiclePlate)}</dd>
      <dt>Водитель</dt><dd>${esc(e.driverName || '—')}</dd>
      <dt>Одометр</dt><dd>${e.odometer != null ? esc(String(e.odometer)) + ' км' : '—'}</dd>
      <dt>Результат</dt><dd>${e.passed ? adminJournalBadge('ok', 'Пройден') : adminJournalBadge('bad', 'Не выпускать')}</dd>
      <dt>Ответственный</dt><dd>${esc(e.responsibleName || '—')}</dd>
      <dt>Замечания</dt><dd>${esc(e.remarks || '—')}</dd>
      <dt>ЕТО водителя</dt><dd>${esc(e.etoRef || '—')}</dd>
    </dl>`,
  });

  adminJournalRegister({
    id: 'medical',
    title: 'Журнал предрейсовых медосмотров',
    hint: COMPLIANCE_JOURNAL_NPA_MED,
    emptyTitle: 'Медосмотров пока нет',
    emptyHint: 'Появятся после отметки предрейсового медосмотра при допуске на линию.',
    exportName: 'medical-journal',
    printTitle: 'Журнал предрейсовых медосмотров',
    printNpa: COMPLIANCE_JOURNAL_NPA_MED,
    resultOptions: [
      { value: 'admitted', label: 'Допущен' },
      { value: 'other', label: 'Иное' },
    ],
    resultValue: (e) => (String(e.result || '').toLowerCase() === 'допущен' ? 'admitted' : 'other'),
    getRows: medicalJournalDataRows,
    searchBlob: (e) => [e.driverName, e.examinerName, e.organization, e.result].join(' '),
    columns: [
      { label: 'Дата/время', cell: (e) => esc(formatJournalDateTime(e.at)) },
      { label: 'Этап', cell: (e) => esc(e.phaseLabel || '—') },
      { label: 'Водитель', cell: (e) => esc(e.driverName || '—') },
      { label: 'Кто провёл', cell: (e) => esc(e.examinerName || '—') },
      { label: 'Организация', cell: (e) => esc(e.organization || '—') },
      { label: 'Результат', cell: (e) => (String(e.result || '').toLowerCase() === 'допущен'
        ? adminJournalBadge('ok', 'Допущен')
        : adminJournalBadge('warn', e.result || '—')) },
    ],
    printColumns: [
      { label: 'Дата/время', key: 'at', type: 'datetime' },
      { label: 'Этап', key: 'phaseLabel' },
      { label: 'Водитель', key: 'driverName' },
      { label: 'Медработник', key: 'examinerName' },
      { label: 'Организация', key: 'organization' },
      { label: 'Форма', print: (e) => (e.remote ? 'дистанционно' : 'очно') },
      { label: 'Результат', key: 'result' },
    ],
    cardHtml: (e) => `<div class="adm-j-card-line"><strong>${esc(e.driverName || '—')}</strong> ${String(e.result || '').toLowerCase() === 'допущен' ? adminJournalBadge('ok', 'Допущен') : ''}</div>
      <div class="adm-j-card-line muted">${esc(formatJournalDateTime(e.at))} · ${esc(e.examinerName || '—')}</div>`,
    detailHtml: (e) => `<dl>
      <dt>Дата/время</dt><dd>${esc(formatJournalDateTime(e.at))}</dd>
      <dt>Этап</dt><dd>${esc(e.phaseLabel || '—')}</dd>
      <dt>Водитель</dt><dd>${esc(e.driverName || '—')}</dd>
      <dt>Кто провёл</dt><dd>${esc(e.examinerName || '—')}</dd>
      <dt>Организация</dt><dd>${esc(e.organization || '—')}</dd>
      <dt>Форма</dt><dd>${e.remote ? 'Дистанционно' : 'Очно'}</dd>
      <dt>Результат</dt><dd>${String(e.result || '').toLowerCase() === 'допущен' ? adminJournalBadge('ok', 'Допущен') : esc(e.result || '—')}</dd>
    </dl>`,
  });
}
