/* Функции из admin-journals-ui.js (formatJournalDateTime, formatJournalPlate, adminJournalPlateHtml, adminJournalBadge …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-journals-ui.js. */

function formatJournalDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}`;
}

function formatJournalPlate(plate) {
  const raw = String(plate || '').trim();
  if (!raw || raw === '—') return '—';
  const p = raw.toUpperCase().replace(/\s+/g, '');
  const m = p.match(/^([АВЕКМНОРСТУХABEKMHOPCTYX]\d{3}[АВЕКМНОРСТУХABEKMHOPCTYX]{2})(\d{2,3})$/);
  if (m) return m[1] + ' ' + m[2];
  if (typeof normalizeRuPlate === 'function') {
    const n = normalizeRuPlate(raw);
    const m2 = String(n).replace(/\s+/g, '').match(/^(.+?)(\d{2,3})$/);
    if (m2 && m2[1].length >= 5) return m2[1] + ' ' + m2[2];
    return n;
  }
  return raw;
}

function adminJournalPlateHtml(plate) {
  return `<span class="adm-j-plate">${esc(formatJournalPlate(plate))}</span>`;
}

function adminJournalBadge(tone, text) {
  const t = tone || 'muted';
  return `<span class="adm-j-badge adm-j-badge--${t}">${esc(text || '—')}</span>`;
}

function adminJournalRegister(spec) {
  if (!spec || !spec.id) return;
  _adminJournalRegistry[spec.id] = spec;
}

function adminJournalGetFilters(root) {
  const q = (name) => root.querySelector(`[data-j-filter="${name}"]`);
  return {
    from: (q('from') && q('from').value) || '',
    to: (q('to') && q('to').value) || '',
    plate: (q('plate') && q('plate').value) || '',
    driver: (q('driver') && q('driver').value) || '',
    result: (q('result') && q('result').value) || '',
    search: (q('q') && q('q').value) || '',
  };
}

function adminJournalDefaultFilter(row, f, spec) {
  const plate = String(f.plate || '').trim().toUpperCase();
  const drv = String(f.driver || '').trim().toLowerCase();
  const q = String(f.search || '').trim().toLowerCase();
  if (plate) {
    const pl = String(row._plate || row.vehiclePlate || row.plate || '').toUpperCase();
    if (!pl.includes(plate.replace(/\s+/g, ''))) return false;
  }
  if (drv) {
    const dn = String(row._driver || row.driverName || '').toLowerCase();
    if (!dn.includes(drv)) return false;
  }
  if (f.from) {
    const t0 = Date.parse(f.from + 'T00:00:00');
    const at = Date.parse(row._at || row.at || row.fromAt || row.issuedAt || 0);
    if (at < t0) return false;
  }
  if (f.to) {
    const t1 = Date.parse(f.to + 'T23:59:59');
    const at = Date.parse(row._at || row.at || row.fromAt || row.issuedAt || 0);
    if (at > t1) return false;
  }
  if (f.result && spec && typeof spec.resultValue === 'function') {
    if (spec.resultValue(row) !== f.result) return false;
  }
  if (q && typeof spec.searchBlob === 'function') {
    if (!spec.searchBlob(row).toLowerCase().includes(q)) return false;
  } else if (q) {
    const blob = JSON.stringify(row).toLowerCase();
    if (!blob.includes(q)) return false;
  }
  if (spec && typeof spec.extraFilter === 'function' && !spec.extraFilter(row, f)) return false;
  return true;
}

function adminJournalResultOptions(spec) {
  if (!spec.resultOptions) return '';
  return spec.resultOptions.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
}

function renderAdminJournalHtml(spec, spaceId) {
  if (!spec) return '';
  const rows = typeof spec.getRows === 'function' ? spec.getRows(spaceId) : [];
  const extra = typeof spec.extraToolbarHtml === 'function' ? spec.extraToolbarHtml(spaceId) : '';
  const colHead = (spec.columns || []).map((c) =>
    `<th class="${c.align === 'num' ? 'adm-j-num' : ''}">${esc(c.label)}</th>`).join('');
  return `<div class="adm-journal" data-adm-journal-id="${esc(spec.id)}" data-adm-journal-space="${esc(spaceId || '')}">
    <div class="adm-journal-head">
      <div class="adm-journal-head-text">
        <h3 class="adm-journal-title">${esc(spec.title)}</h3>
        ${spec.hint ? `<p class="adm-journal-hint">${spec.hint}</p>` : ''}
      </div>
      <div class="adm-journal-actions">
        <button type="button" class="adm-journal-btn" data-j-act="print">Печать</button>
        <button type="button" class="adm-journal-btn" data-j-act="pdf">PDF</button>
        <button type="button" class="adm-journal-btn" data-j-act="excel">Excel</button>
      </div>
    </div>
    <div class="adm-journal-toolbar">
      <label class="adm-journal-field"><span>С</span><input type="date" data-j-filter="from" /></label>
      <label class="adm-journal-field"><span>По</span><input type="date" data-j-filter="to" /></label>
      <label class="adm-journal-field"><span>ТС</span><input type="search" data-j-filter="plate" placeholder="А123ВС" autocomplete="off" /></label>
      <label class="adm-journal-field"><span>Водитель</span><input type="search" data-j-filter="driver" placeholder="ФИО" autocomplete="off" /></label>
      ${spec.resultOptions ? `<label class="adm-journal-field"><span>Результат</span><select data-j-filter="result"><option value="">Все</option>${adminJournalResultOptions(spec)}</select></label>` : ''}
      <label class="adm-journal-field adm-journal-field--grow"><span>Поиск</span><input type="search" data-j-filter="q" placeholder="Номер, примечание…" autocomplete="off" /></label>
    </div>
    ${extra}
    <div class="adm-journal-layout">
      <div class="adm-journal-main">
        <div class="adm-journal-empty" data-j-empty ${rows.length ? 'hidden' : ''}>
          <p class="adm-journal-empty-title">${esc(spec.emptyTitle || 'Записей пока нет')}</p>
          <p class="adm-journal-empty-hint">${esc(spec.emptyHint || '')}</p>
        </div>
        <div class="adm-journal-table-wrap" data-j-table-wrap ${rows.length ? '' : 'hidden'}>
          <table class="adm-journal-table">
            <thead><tr>${colHead}</tr></thead>
            <tbody data-j-tbody></tbody>
          </table>
        </div>
        <div class="adm-journal-cards" data-j-cards ${rows.length ? '' : 'hidden'}></div>
        <p class="hint adm-journal-limit" data-j-limit hidden></p>
      </div>
      <aside class="adm-journal-drawer" data-j-drawer hidden aria-label="Подробности записи">
        <button type="button" class="adm-journal-drawer-close" data-j-drawer-close aria-label="Закрыть">×</button>
        <div class="adm-journal-drawer-body" data-j-drawer-body></div>
      </aside>
    </div>
  </div>`;
}

function adminJournalPaintRows(root, spec, spaceId) {
  if (!root || !spec) return;
  const f = adminJournalGetFilters(root);
  let rows = (typeof spec.getRows === 'function' ? spec.getRows(spaceId) : []).filter((r) =>
    adminJournalDefaultFilter(r, f, spec));
  const limit = spec.maxRows || 200;
  const truncated = rows.length > limit;
  if (truncated) rows = rows.slice(0, limit);
  const tbody = root.querySelector('[data-j-tbody]');
  const cards = root.querySelector('[data-j-cards]');
  const empty = root.querySelector('[data-j-empty]');
  const tableWrap = root.querySelector('[data-j-table-wrap]');
  const limitEl = root.querySelector('[data-j-limit]');
  if (!rows.length) {
    if (empty) empty.hidden = false;
    if (tableWrap) tableWrap.hidden = true;
    if (cards) { cards.hidden = true; cards.innerHTML = ''; }
    if (tbody) tbody.innerHTML = '';
    if (limitEl) limitEl.hidden = true;
    return;
  }
  if (empty) empty.hidden = true;
  if (tableWrap) tableWrap.hidden = false;
  if (cards) cards.hidden = false;
  const trHtml = rows.map((row, i) => {
    const cells = (spec.columns || []).map((c) => {
      const cls = c.align === 'num' ? 'adm-j-num' : '';
      const inner = typeof c.cell === 'function' ? c.cell(row) : esc(row[c.key] ?? '—');
      return `<td class="${cls}">${inner}</td>`;
    }).join('');
    return `<tr class="adm-j-row" data-j-row-index="${i}" tabindex="0">${cells}</tr>`;
  }).join('');
  if (tbody) tbody.innerHTML = trHtml;
  if (cards) {
    cards.innerHTML = rows.map((row, i) =>
      `<button type="button" class="adm-j-card" data-j-row-index="${i}">${typeof spec.cardHtml === 'function' ? spec.cardHtml(row) : ''}</button>`).join('');
  }
  if (limitEl) {
    limitEl.hidden = !truncated;
    limitEl.textContent = truncated ? `Показаны первые ${limit} записей. Сузьте период или фильтр.` : '';
  }
  root._admJournalRows = rows;
  root.querySelectorAll('.adm-j-row, .adm-j-card').forEach((el) => {
    const open = () => {
      const idx = +el.dataset.jRowIndex;
      const row = root._admJournalRows && root._admJournalRows[idx];
      if (!row) return;
      adminJournalOpenDrawer(root, spec, row);
    };
    el.onclick = open;
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
}
