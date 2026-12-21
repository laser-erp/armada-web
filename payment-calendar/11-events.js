/* ============================ события ============================ */

function paycalOnTableClick(e) {
  const t = e.target;
  const payBtn = t && t.closest ? t.closest('[data-pc-pay]') : null;
  if (payBtn) { e.preventDefault(); paycalOpenDrawer(payBtn.dataset.pcPay, { focusPay: true }); return; }
  const editBtn = t && t.closest ? t.closest('[data-pc-edit]') : null;
  if (editBtn) { e.preventDefault(); paycalOpenDrawer(editBtn.dataset.pcEdit, {}); return; }
  const row = t && t.closest ? t.closest('[data-pc-open]') : null;
  if (row) paycalOpenDrawer(row.dataset.pcOpen, {});
}

function paycalOnFiltersClick(e) {
  const t = e.target;
  const view = t && t.closest ? t.closest('[data-pc-view]') : null;
  if (view) { _pcView = view.dataset.pcView === 'table' ? 'table' : 'cards'; paycalRender(); return; }
  if (t && t.id === 'paycal-m-filter-btn') { _pcMobileFiltersOpen = !_pcMobileFiltersOpen; paycalRenderFilters(); return; }
  const chip = t && t.closest ? t.closest('[data-pc-chip]') : null;
  if (chip) { _pcFilter = chip.dataset.pcChip || 'all'; paycalRender(); return; }
  if (t && t.closest && t.closest('[data-pc-reset]')) {
    _pcFilter = 'all'; _pcSearch = ''; _pcLinked = 'all'; _pcDateBy = 'due'; _pcFrom = ''; _pcTo = '';
    paycalRender();
  }
}
function paycalOnFiltersInput(e) {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'paycal-search') { _pcSearch = String(t.value || ''); paycalRenderTable(); return; }
}
function paycalOnFiltersChange(e) {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'paycal-linked') { _pcLinked = String(t.value || 'all'); paycalRender(); }
  else if (t.id === 'paycal-date-by') { _pcDateBy = String(t.value || 'due'); paycalRender(); }
  else if (t.id === 'paycal-from') { _pcFrom = String(t.value || ''); paycalRender(); }
  else if (t.id === 'paycal-to') { _pcTo = String(t.value || ''); paycalRender(); }
}

function paycalOnDrawerClick(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const q = (sel) => t.closest(sel);
  if (q('[data-pc-close]')) { paycalCloseDrawer(); return; }
  const quick = q('[data-pc-quick]');
  if (quick) { paycalQuick(quick.dataset.pcQuick); return; }
  if (q('[data-pc-save]')) { paycalSaveDrawer(); return; }
  if (q('[data-pc-archive]')) { paycalArchiveRow(); return; }
  if (q('[data-pc-add-payment]')) { paycalAddPayment(); return; }
  if (q('[data-pc-add-scan]')) { paycalAddScan(); return; }
  const del = q('[data-pc-del-payment]');
  if (del) { paycalDeletePayment(del.dataset.pcDelPayment); return; }
  const ord = q('[data-pc-open-order]');
  if (ord) {
    const oid = ord.dataset.pcOpenOrder;
    if (oid && typeof openDetail === 'function') { paycalCloseDrawer(); openDetail(oid); }
    return;
  }
}

function paycalOnHolidaysClick(e) {
  const t = e.target;
  if (t && t.closest && t.closest('#paycal-hol-save')) { paycalSaveHolidays(); }
}

function wirePaycalScreen() {
  if (_pcWired) return;
  _pcWired = true;
  const byId = (id) => document.getElementById(id);
  const back = byId('paycal-back');
  if (back) back.onclick = () => { paycalCloseDrawer(); show('admin'); if (typeof renderAdmin === 'function') renderAdmin(); };
  const table = byId('paycal-table');
  if (table) table.addEventListener('click', paycalOnTableClick);
  const filters = byId('paycal-filters');
  if (filters) {
    filters.addEventListener('click', paycalOnFiltersClick);
    filters.addEventListener('input', paycalOnFiltersInput);
    filters.addEventListener('change', paycalOnFiltersChange);
  }
  const drawer = byId('paycal-drawer');
  if (drawer) {
    drawer.addEventListener('click', paycalOnDrawerClick);
    drawer.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.id && e.target.id.startsWith('pc-pay-')) { e.preventDefault(); paycalAddPayment(); } });
  }
  const overlay = byId('paycal-drawer-overlay');
  if (overlay) overlay.addEventListener('click', () => paycalCloseDrawer());
  const hol = byId('paycal-holidays');
  if (hol) hol.addEventListener('click', paycalOnHolidaysClick);
  const add = byId('paycal-add');
  if (add) add.onclick = () => paycalOpenDrawer('__new__', {});
  const addM = byId('paycal-add-mobile');
  if (addM) addM.onclick = () => paycalOpenDrawer('__new__', {});
  const more = byId('paycal-more-btn');
  const topbar = document.querySelector('#admin-pay-calendar-screen .pc-topbar');
  if (more && topbar) more.onclick = () => { topbar.classList.toggle('pc-actions-open'); more.setAttribute('aria-expanded', topbar.classList.contains('pc-actions-open') ? 'true' : 'false'); };
  const actions = document.querySelector('#admin-pay-calendar-screen .pc-topbar-actions');
  if (actions && topbar) actions.addEventListener('click', () => topbar.classList.remove('pc-actions-open'));
  const sync = byId('paycal-sync');
  if (sync) sync.onclick = () => paycalSync();
  const csv = byId('paycal-export-csv');
  if (csv) csv.onclick = () => paycalExport('csv');
  const xls = byId('paycal-export-xls');
  if (xls) xls.onclick = () => paycalExport('xls');
  const hb = byId('paycal-holidays-btn');
  if (hb) hb.onclick = () => { _pcHolidaysOpen = !_pcHolidaysOpen; paycalRenderHolidays(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && _pcDrawer) paycalCloseDrawer(); });
}

function openAdminPaymentCalendar() {
  if (typeof currentAdmin === 'undefined' || !currentAdmin) { alert('Войдите в админку'); return; }
  if (typeof paycalCanView === 'function' && !paycalCanView()) { alert('Недостаточно прав для просмотра платёжного календаря'); return; }
  wirePaycalScreen();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach((b) => {
    b.classList.toggle('on', b.dataset.nav === 'payment-calendar');
  });
  show('admin-pay-calendar-screen');
  paycalRender();
  paycalLoad();
}

if (typeof globalThis !== 'undefined') {
  globalThis.openAdminPaymentCalendar = openAdminPaymentCalendar;
  globalThis.paycalCanView = paycalCanView;
  globalThis.paycalCanEdit = paycalCanEdit;
  globalThis.paycalCanEditSettings = paycalCanEditSettings;
  globalThis.paycalRub = paycalRub;
  globalThis.paycalRubToKop = paycalRubToKop;
  globalThis.paycalDateRu = paycalDateRu;
  globalThis.paycalParseInputDate = paycalParseInputDate;
  globalThis.paycalAddDays = paycalAddDays;
  globalThis.paycalDiffDays = paycalDiffDays;
  globalThis.paycalFilteredRows = paycalFilteredRows;
  globalThis.paycalFilterCounts = paycalFilterCounts;
  globalThis.paycalRowMatchesFilter = paycalRowMatchesFilter;
  globalThis.paycalRowHtml = paycalRowHtml;
  globalThis.paycalTableHtml = paycalTableHtml;
  globalThis.paycalKpiHtml = paycalKpiHtml;
  globalThis.paycalMiniHtml = paycalMiniHtml;
  globalThis.paycalChipsHtml = paycalChipsHtml;
  globalThis.paycalDrawerHtml = paycalDrawerHtml;
  globalThis.paycalDueCell = paycalDueCell;
  globalThis.paycalCsv = paycalCsv;
  globalThis.paycalXlsHtml = paycalXlsHtml;
  globalThis.paycalExport = paycalExport;
  globalThis.paycalErrMessage = paycalErrMessage;
  globalThis.paycalDocsExternalBlock = paycalDocsExternalBlock;
}
