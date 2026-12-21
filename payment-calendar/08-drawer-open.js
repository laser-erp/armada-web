/* ============================ дровер: открыть/закрыть/обновить ============================ */

function paycalFindRow(id) {
  return _pcRows.find((r) => r.calendarId === id) || null;
}
function paycalBlankRow() {
  return {
    calendarId: '__new__', isNew: true, rev: 0, customerName: '', amountKop: 0, termsText: '', termKind: 'workdays',
    termDays: null, countFrom: 'docs_received', dueOverride: '', tripDate: '', tripEndDate: '', docsRequired: true,
    docsSentAt: '', docsReceivedAt: '', deliveryChannel: '', trackNo: '', deliveryStatus: '', postCostKop: null,
    postOnlineKop: null, scansNotes: [], promisedDate: '', note: '', isCash: false, payments: [], paymentSource: 'legacy',
    orderSeq: null, externalKey: '', legacy: {}, isNew: true, status: 'no_term', statusLabel: 'Срок не задан', statusTone: 'muted',
  };
}
function paycalRenderDrawer() {
  const drawer = document.getElementById('paycal-drawer');
  const overlay = document.getElementById('paycal-drawer-overlay');
  if (!drawer || !overlay) return;
  if (!_pcDrawer || !_pcDrawer.id) {
    drawer.hidden = true;
    overlay.hidden = true;
    drawer.innerHTML = '';
    return;
  }
  const isNew = _pcDrawer.id === '__new__';
  const row = isNew ? paycalBlankRow() : paycalFindRow(_pcDrawer.id);
  if (!row) { paycalCloseDrawer(); return; }
  drawer.innerHTML = paycalDrawerHtml(row, { canEdit: paycalCanEdit(), settings: _pcSettings, todayIso: _pcAsOf || paycalTodayIso() });
  drawer.hidden = false;
  overlay.hidden = false;
  if (_pcDrawer.focusPay) {
    _pcDrawer.focusPay = false;
    setTimeout(() => {
      const el = document.getElementById('pc-pay-amount');
      if (el) { try { el.scrollIntoView({ block: 'center' }); el.focus(); } catch (_) {} }
    }, 40);
  }
}
function paycalOpenDrawer(id, opts) {
  _pcDrawer = { id: id, focusPay: !!(opts && opts.focusPay) };
  paycalRenderDrawer();
}
function paycalCloseDrawer() {
  _pcDrawer = null;
  paycalRenderDrawer();
}

function paycalApplyRowResponse(res) {
  if (!res) return;
  if (res.summary) _pcSummary = res.summary;
  if (res.row) {
    const idx = _pcRows.findIndex((r) => r.calendarId === res.row.calendarId);
    if (idx >= 0) _pcRows[idx] = res.row;
    else _pcRows.push(res.row);
  }
  paycalRender();
  paycalRenderDrawer();
}

/* ============================ дровер: действия ============================ */

function paycalFieldValue(id) {
  const el = document.getElementById(id);
  return el ? String(el.value == null ? '' : el.value).trim() : '';
}
function paycalDateFieldValue(id) {
  const raw = paycalFieldValue(id);
  if (!raw) return '';
  const iso = paycalParseInputDate(raw);
  return iso || '';
}

async function paycalPatchRow(id, patch, okMsg) {
  if (_pcBusy) return;
  const row = paycalFindRow(id);
  if (!row) return;
  _pcBusy = true;
  try {
    const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { ...patch, expectedRev: row.rev },
    });
    paycalApplyRowResponse(res);
    if (okMsg) paycalToast(okMsg, 'ok');
  } catch (e) {
    if (e && e.status === 409) {
      await paycalLoad();
      if (e.data && e.data.row) paycalOpenDrawer(id, {});
      paycalToast('Строка уже изменилась — данные обновлены', 'err');
    } else {
      paycalToast(paycalErrMessage(e), 'err');
    }
  } finally {
    _pcBusy = false;
  }
}
