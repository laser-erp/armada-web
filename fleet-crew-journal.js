/* АРМАДА — журнал «Водители и машины» + история в заявке */


if (typeof adminJournalRegister === 'function') {
  adminJournalRegister({
    id: 'fleet-crew',
    title: 'Журнал «Водители и машины»',
    hint: 'Назначения и смены: кто на каком ТС и когда. Для штрафов ГИБДД — поиск «кто был на ТС в момент».',
    emptyTitle: 'Назначений пока нет',
    emptyHint: 'Появятся после назначения водителя на заказ, выбора ТС в смене или выдачи путевого листа.',
    exportName: 'fleet-crew-journal',
    printTitle: 'Журнал «Водители и машины»',
    getRows: fleetCrewJournalDataRows,
    searchBlob: (e) => [e.driverName, e.vehiclePlate, e.reason, e.assignedByName, e.sourceKind].join(' '),
    extraToolbarHtml: () => `<div class="adm-journal-extra adm-journal-gibdd">
      <strong>Штраф ГИБДД:</strong> кто был на ТС
      <span class="adm-journal-gibdd-row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;align-items:center">
        <input type="text" data-fcj-at-plate placeholder="Госномер" />
        <input type="datetime-local" data-fcj-at-moment />
        <button type="button" class="secondary" data-fcj-at-find>Найти</button>
      </span>
      <p class="hint" data-fcj-at-result style="margin:6px 0 0"></p>
    </div>`,
    columns: [
      { label: 'С', cell: (e) => esc(formatJournalDateTime(e.fromAt)) },
      { label: 'По', cell: (e) => esc(e.toAt ? formatJournalDateTime(e.toAt) : 'по сейчас') },
      { label: 'Водитель', cell: (e) => esc(e.driverName || '—') },
      { label: 'ТС', cell: (e) => adminJournalPlateHtml(e.vehiclePlate) },
      { label: 'Назначил', cell: (e) => esc(e.assignedByName || '—') },
      { label: 'Причина', cell: (e) => esc(e.reason || '—') },
      { label: 'Источник', cell: (e) => `<span class="muted">${esc(e.sourceKind || '')}${e.orderId ? ' · заказ' : ''}</span>` },
    ],
    printColumns: [
      { label: 'С', key: 'fromAt', type: 'datetime' },
      { label: 'По', print: (e) => (e.toAt ? formatJournalDateTime(e.toAt) : 'по сейчас') },
      { label: 'Водитель', key: 'driverName' },
      { label: 'ТС', key: 'vehiclePlate', type: 'plate' },
      { label: 'Назначил', key: 'assignedByName' },
      { label: 'Причина', key: 'reason' },
    ],
    cardHtml: (e) => `<div class="adm-j-card-line"><strong>${esc(e.driverName || '—')}</strong> · ${adminJournalPlateHtml(e.vehiclePlate)}</div>
      <div class="adm-j-card-line muted">${esc(formatJournalDateTime(e.fromAt))} — ${esc(e.toAt ? formatJournalDateTime(e.toAt) : 'сейчас')}</div>`,
    detailHtml: (e) => `<dl>
      <dt>Период</dt><dd>${esc(formatJournalDateTime(e.fromAt))} — ${esc(e.toAt ? formatJournalDateTime(e.toAt) : 'по сейчас')}</dd>
      <dt>Водитель</dt><dd>${esc(e.driverName || '—')}</dd>
      <dt>ТС</dt><dd>${adminJournalPlateHtml(e.vehiclePlate)}</dd>
      <dt>Назначил</dt><dd>${esc(e.assignedByName || '—')}</dd>
      <dt>Причина</dt><dd>${esc(e.reason || '—')}</dd>
      <dt>Источник</dt><dd>${esc(e.sourceKind || '—')}${e.orderId ? ' · заказ' : ''}</dd>
    </dl>`,
    wireExtra: (root, spaceId) => {
      const findBtn = root.querySelector('[data-fcj-at-find]');
      if (!findBtn || findBtn._wired) return;
      findBtn._wired = true;
      findBtn.onclick = () => {
        const pl = (root.querySelector('[data-fcj-at-plate]') || {}).value || '';
        const moment = (root.querySelector('[data-fcj-at-moment]') || {}).value || '';
        const res = root.querySelector('[data-fcj-at-result]');
        if (!res) return;
        if (!pl || !moment) {
          res.textContent = 'Укажите госномер и дату-время';
          return;
        }
        const hit = fleetCrewWhoOnPlateAt(pl, new Date(moment).toISOString(), spaceId);
        res.textContent = hit
          ? `На ${formatJournalPlate(pl)}: ${hit.driverName} (с ${formatJournalDateTime(hit.fromAt)})`
          : 'Запись не найдена';
      };
    },
  });
}
