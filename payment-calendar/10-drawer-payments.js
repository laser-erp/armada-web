async function paycalAddPayment() {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') { paycalToast('Сначала сохраните строку', 'err'); return; }
  const amountRaw = paycalFieldValue('pc-pay-amount');
  const dateRaw = paycalFieldValue('pc-pay-date');
  const comment = paycalFieldValue('pc-pay-comment');
  const body = { comment };
  if (amountRaw !== '') {
    const k = paycalRubToKop(amountRaw);
    if (k == null || k <= 0) { paycalToast('Сумма оплаты — число больше 0', 'err'); return; }
    body.amountKop = k;
  }
  if (dateRaw !== '') {
    const iso = paycalParseInputDate(dateRaw);
    if (!iso) { paycalToast('Дата оплаты: ДД.ММ.ГГГГ', 'err'); return; }
    body.paidAt = iso;
  }
  _pcBusy = true;
  try {
    const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}/payments`, { method: 'POST', body });
    paycalApplyRowResponse(res);
    paycalToast(`Оплата отмечена: ${paycalRub(res.payment && res.payment.amountKop)}`, 'ok');
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalDeletePayment(paymentId) {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || !paymentId) return;
  _pcBusy = true;
  try {
    const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}`, { method: 'DELETE' });
    paycalApplyRowResponse(res);
    paycalToast('Оплата удалена', 'ok');
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalAddScan() {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') return;
  const note = paycalFieldValue('pc-scan-note');
  if (!note) { paycalToast('Введите текст пометки', 'err'); return; }
  await paycalPatchRow(id, { scansNote: note }, 'Пометка добавлена');
}

async function paycalArchiveRow() {
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') return;
  if (typeof confirm === 'function' && !confirm('Убрать строку в архив? Она исчезнет из списка и итогов; историю можно вернуть повторным импортом.')) return;
  _pcBusy = true;
  try {
    await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}`, { method: 'DELETE' });
    _pcRows = _pcRows.filter((r) => r.calendarId !== id);
    paycalCloseDrawer();
    paycalToast('Строка убрана в архив', 'ok');
    await paycalLoad();
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalSync() {
  if (_pcBusy) return;
  _pcBusy = true;
  try {
    const res = await paycalApiJson('/payments/calendar/sync', { method: 'POST', body: {} });
    const c = (res.created || []).length;
    const u = (res.updated || []).length;
    paycalToast(`Синхронизация: создано ${c}, обновлено ${u}, пропущено ${(res.skipped || []).length}`, 'ok');
    await paycalLoad();
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalSaveHolidays() {
  const ta = document.getElementById('paycal-hol-extra');
  const raw = ta ? String(ta.value || '') : '';
  const parts = raw.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const extra = [];
  for (const p of parts) {
    const iso = paycalParseInputDate(p);
    if (!iso) { paycalToast(`Некорректная дата «${p}» (ДД.ММ.ГГГГ)`, 'err'); return; }
    extra.push(iso);
  }
  try {
    const res = await paycalApiJson('/payments/calendar/settings', { method: 'PATCH', body: { extraHolidays: extra } });
    _pcSettings = res;
    paycalRender();
    paycalToast('Праздники сохранены', 'ok');
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  }
}
