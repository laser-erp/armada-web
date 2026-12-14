/* АРМАДА — путевой лист (приказ Минтранса № 390): формирование, печать, журнал */


if (typeof adminJournalRegister === 'function') {
  adminJournalRegister({
    id: 'waybill',
    title: 'Журнал путевых листов',
    hint: 'Приказ Минтранса № 390. Записи появляются после допуска на линию и выдачи номера в смене.',
    emptyTitle: 'Путевых листов пока нет',
    emptyHint: 'Отметьте медосмотр и техконтроль на доске ЕТО — система выдаст номер путевого листа.',
    exportName: 'waybill-journal',
    printTitle: 'Журнал путевых листов',
    printNpa: 'Приказ Минтранса России от 28.09.2022 № 390 (ред. № 159 от 05.05.2023).',
    resultOptions: [
      { value: 'open', label: 'Смена открыта' },
      { value: 'closed', label: 'Закрыт' },
    ],
    resultValue: (row) => row._status,
    getRows: waybillJournalRows,
    searchBlob: (row) => [row.number, row.driverName, row.vehiclePlate].join(' '),
    columns: [
      { label: '№ ПЛ', cell: (r) => `<strong>${esc(r.number || '—')}</strong>` },
      { label: 'Выдан', cell: (r) => esc(formatJournalDateTime(r.issuedAt)) },
      { label: 'Водитель', cell: (r) => esc(r.driverName || '—') },
      { label: 'ТС', cell: (r) => adminJournalPlateHtml(r.vehiclePlate) },
      { label: 'Статус', cell: (r) => (r.endedAt
        ? adminJournalBadge('muted', 'Закрыт')
        : adminJournalBadge('ok', 'На линии')) },
    ],
    printColumns: [
      { label: '№ ПЛ', key: 'number' },
      { label: 'Выдан', key: 'issuedAt', type: 'datetime' },
      { label: 'Водитель', key: 'driverName' },
      { label: 'Госномер', key: 'vehiclePlate', type: 'plate' },
      { label: 'Закрыт', print: (r) => (r.endedAt ? formatJournalDateTime(r.endedAt) : '—') },
    ],
    cardHtml: (r) => `<div class="adm-j-card-line"><strong>${esc(r.number)}</strong> · ${adminJournalPlateHtml(r.vehiclePlate)}</div>
      <div class="adm-j-card-line muted">${esc(r.driverName || '—')} · ${esc(formatJournalDateTime(r.issuedAt))}</div>`,
    detailHtml: (r) => {
      const st = (state.shifts || []).find((s) => s.id === r.shiftId);
      return `<dl>
        <dt>Номер ПЛ</dt><dd>${esc(r.number)}</dd>
        <dt>Выдан</dt><dd>${esc(formatJournalDateTime(r.issuedAt))}</dd>
        <dt>Водитель</dt><dd>${esc(r.driverName || '—')}</dd>
        <dt>ТС</dt><dd>${adminJournalPlateHtml(r.vehiclePlate)}</dd>
        <dt>Смена</dt><dd>${r.endedAt ? 'Закрыта ' + esc(formatJournalDateTime(r.endedAt)) : 'Открыта'}</dd>
      </dl>
      ${st ? `<button type="button" class="secondary adm-j-detail-print" data-waybill-print="${esc(r.shiftId)}">Открыть путевой лист</button>` : ''}`;
    },
    wireExtra: (root) => {
      if (root._waybillPrintWired) return;
      root._waybillPrintWired = true;
      root.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-waybill-print]');
        if (!btn || !root.contains(btn)) return;
        const st = (state.shifts || []).find((x) => x.id === btn.dataset.waybillPrint);
        if (st && typeof openWaybillPrint === 'function') openWaybillPrint(st);
      });
    },
  });
}
