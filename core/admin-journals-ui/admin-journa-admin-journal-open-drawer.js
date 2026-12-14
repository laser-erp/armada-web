/* Функции из admin-journals-ui.js (adminJournalOpenDrawer, adminJournalCloseDrawer, adminJournalLandscapePrintStyles, adminJournalBuildPrintTable …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-journals-ui.js. */

function adminJournalOpenDrawer(root, spec, row) {
  const drawer = root.querySelector('[data-j-drawer]');
  const body = root.querySelector('[data-j-drawer-body]');
  if (!drawer || !body) return;
  body.innerHTML = typeof spec.detailHtml === 'function' ? spec.detailHtml(row) : '';
  drawer.hidden = false;
  root.classList.add('adm-journal--drawer-open');
}

function adminJournalCloseDrawer(root) {
  const drawer = root.querySelector('[data-j-drawer]');
  if (drawer) drawer.hidden = true;
  root.classList.remove('adm-journal--drawer-open');
}

function adminJournalLandscapePrintStyles() {
  return `<style>
    @page{size:A4 landscape;margin:10mm 12mm}
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:10px;color:#111;margin:0;line-height:1.35}
    h1{font-size:14px;margin:0 0 4px}
    .npa{font-size:9px;color:#444;margin:0 0 10px;max-width:100%}
    table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}
    th{background:#eef0f2;font-weight:600;font-size:9px}
    td.num{text-align:right;font-variant-numeric:tabular-nums}
    .plate{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.03em}
    .print-toolbar{margin-bottom:10px}
    @media print{.print-toolbar{display:none}}
  </style>`;
}

function adminJournalBuildPrintTable(spec, rows) {
  const cols = spec.printColumns || spec.columns || [];
  const head = cols.map((c) => `<th>${esc(c.label)}</th>`).join('');
  const body = rows.map((row) => {
    const cells = cols.map((c) => {
      const cls = c.align === 'num' ? ' class="num"' : (c.type === 'plate' ? ' class="plate"' : '');
      let v = typeof c.print === 'function' ? c.print(row) : (typeof c.cell === 'function' ? c.cell(row) : row[c.key]);
      if (c.type === 'plate') v = formatJournalPlate(row[c.key] || row.vehiclePlate || row._plate);
      if (c.type === 'datetime') v = formatJournalDateTime(row[c.key] || row._at || row.at);
      if (typeof v === 'string') v = v.replace(/<[^>]+>/g, '');
      return `<td${cls}>${esc(String(v == null ? '' : v))}</td>`;
    }).join('');
    return `<tr>${cells}</tr>`;
  }).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function adminJournalOpenPrint(spec, rows, mode) {
  const title = spec.printTitle || spec.title;
  const npa = spec.printNpa ? `<p class="npa">${esc(spec.printNpa)}</p>` : '';
  const table = adminJournalBuildPrintTable(spec, rows);
  const toolbar = typeof printWindowToolbarHtml === 'function' ? printWindowToolbarHtml('Печать журнала') : '';
  const body = adminJournalLandscapePrintStyles() + toolbar + `<h1>${esc(title)}</h1>${npa}${table}`;
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body>' + body + '</body></html>';
  if (mode === 'print' && typeof openPrintDocumentHtml === 'function') openPrintDocumentHtml(html);
  else if (typeof openPrintDocumentHtml === 'function') openPrintDocumentHtml(html);
}

function adminJournalExportExcel(spec, rows) {
  const table = adminJournalBuildPrintTable(spec, rows).replace(/class="[^"]*"/g, '');
  const blob = new Blob([table], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (spec.exportName || spec.id || 'journal') + '.xls';
  a.click();
  URL.revokeObjectURL(a.href);
}

function adminJournalWireOne(root) {
  const id = root.dataset.admJournalId;
  const spec = _adminJournalRegistry[id];
  if (!spec) return;
  const spaceId = root.dataset.admJournalSpace || '';
  const repaint = () => adminJournalPaintRows(root, spec, spaceId);
  root.querySelectorAll('[data-j-filter]').forEach((el) => {
    el.oninput = repaint;
    if (el.tagName === 'SELECT') el.onchange = repaint;
  });
  const closeBtn = root.querySelector('[data-j-drawer-close]');
  if (closeBtn) closeBtn.onclick = () => adminJournalCloseDrawer(root);
  root.querySelectorAll('[data-j-act]').forEach((btn) => {
    btn.onclick = () => {
      const f = adminJournalGetFilters(root);
      const rows = (typeof spec.getRows === 'function' ? spec.getRows(spaceId) : [])
        .filter((r) => adminJournalDefaultFilter(r, f, spec));
      const act = btn.dataset.jAct;
      if (act === 'excel') adminJournalExportExcel(spec, rows);
      else adminJournalOpenPrint(spec, rows, act);
    };
  });
  if (typeof spec.wireExtra === 'function') spec.wireExtra(root, spaceId, repaint);
  repaint();
}

function wireAdminJournalsPanel() {
  document.querySelectorAll('.adm-journal[data-adm-journal-id]').forEach(adminJournalWireOne);
}

function renderRegisteredAdminJournal(id, spaceId) {
  const spec = _adminJournalRegistry[id];
  if (!spec) return '';
  const body = renderAdminJournalHtml(spec, spaceId);
  return `<section class="adm-docs-section adm-docs-section--journal">${body}</section>`;
}
