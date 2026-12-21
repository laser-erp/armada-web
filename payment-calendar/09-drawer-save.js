function paycalCollectDrawerPayload(isNew) {
  const payload = {};
  const customerName = paycalFieldValue('pc-f-customerName');
  if (isNew || customerName) payload.customerName = customerName;
  const amtRaw = paycalFieldValue('pc-f-amount');
  if (amtRaw !== '') {
    const k = paycalRubToKop(amtRaw);
    if (k == null || k <= 0) return { error: 'Сумма должна быть числом больше 0' };
    payload.amountKop = k;
  }
  if (isNew && payload.amountKop == null) return { error: 'Укажите сумму' };
  const dateIds = [
    ['dueOverride', 'pc-f-dueOverride'], ['tripDate', 'pc-f-tripDate'], ['tripEndDate', 'pc-f-tripEndDate'],
    ['docsSentAt', 'pc-f-docsSentAt'], ['docsReceivedAt', 'pc-f-docsReceivedAt'], ['promisedDate', 'pc-f-promisedDate'],
  ];
  for (const [key, fid] of dateIds) {
    const el = document.getElementById(fid);
    if (!el) continue;
    const raw = paycalFieldValue(fid);
    if (!raw) { payload[key] = ''; continue; }
    const iso = paycalParseInputDate(raw);
    if (!iso) return { error: `Некорректная дата в поле «${key}» (нужно ДД.ММ.ГГГГ)` };
    payload[key] = iso;
  }
  payload.termsText = paycalFieldValue('pc-f-termsText');
  payload.termKind = paycalFieldValue('pc-f-termKind') || 'needs_terms';
  const tdRaw = paycalFieldValue('pc-f-termDays');
  if (tdRaw === '') payload.termDays = null;
  else {
    const n = Number(tdRaw);
    if (!Number.isFinite(n) || n < 0 || n > 365) return { error: 'Дней на оплату — число 0–365' };
    payload.termDays = Math.round(n);
  }
  payload.countFrom = paycalFieldValue('pc-f-countFrom') || 'docs_received';
  payload.deliveryChannel = paycalFieldValue('pc-f-deliveryChannel');
  payload.trackNo = paycalFieldValue('pc-f-trackNo');
  payload.note = paycalFieldValue('pc-f-note');
  const postRaw = paycalFieldValue('pc-f-postCostRub');
  if (postRaw === '') payload.postCostKop = null;
  else {
    const k = paycalRubToKop(postRaw);
    if (k == null || k < 0) return { error: 'Почта, ₽ — некорректная сумма' };
    payload.postCostKop = k;
  }
  const onlineRaw = paycalFieldValue('pc-f-postOnlineRub');
  if (onlineRaw === '') payload.postOnlineKop = null;
  else {
    const k = paycalRubToKop(onlineRaw);
    if (k == null || k < 0) return { error: 'С баланса Почты, ₽ — некорректная сумма' };
    payload.postOnlineKop = k;
  }
  const seqRaw = paycalFieldValue('pc-f-orderSeq');
  if (seqRaw !== '') {
    const n = Number(seqRaw);
    if (!Number.isFinite(n) || n < 0) return { error: '№ заказа — число' };
    payload.orderSeq = Math.round(n);
  } else if (!isNew) payload.orderSeq = null;
  return { payload };
}

async function paycalSaveDrawer() {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id) return;
  const isNew = id === '__new__';
  const { payload, error } = paycalCollectDrawerPayload(isNew);
  if (error) { paycalToast(error, 'err'); return; }
  _pcBusy = true;
  const btn = document.querySelector('#paycal-drawer [data-pc-save]');
  if (btn) btn.disabled = true;
  try {
    if (isNew) {
      const res = await paycalApiJson('/payments/calendar/rows', { method: 'POST', body: payload });
      if (res.summary) _pcSummary = res.summary;
      if (res.row) _pcRows.push(res.row);
      paycalRender();
      _pcDrawer = { id: res.row.calendarId };
      paycalRenderDrawer();
      paycalToast('Строка добавлена', 'ok');
    } else {
      const row = paycalFindRow(id);
      const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { ...payload, expectedRev: row ? row.rev : undefined },
      });
      paycalApplyRowResponse(res);
      paycalToast('Сохранено', 'ok');
    }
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
    const b2 = document.querySelector('#paycal-drawer [data-pc-save]');
    if (b2) b2.disabled = false;
  }
}

async function paycalQuick(kind) {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') { paycalToast('Сначала сохраните строку', 'err'); return; }
  const row = paycalFindRow(id);
  if (!row) return;
  const today = paycalTodayIso();
  const yest = paycalAddDays(today, -1);
  if (kind === 'payFull') {
    _pcBusy = true;
    try {
      const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}/payments`, { method: 'POST', body: { paidAt: today, comment: 'оплачено полностью' } });
      paycalApplyRowResponse(res);
      paycalToast('Оплата отмечена', 'ok');
    } catch (e) { paycalToast(paycalErrMessage(e), 'err'); }
    finally { _pcBusy = false; }
    return;
  }
  let patch = null;
  let msg = '';
  if (kind === 'docsSentToday') { patch = { docsSentAt: today }; msg = 'Отправка документов: сегодня'; }
  else if (kind === 'docsSentYesterday') { patch = { docsSentAt: yest }; msg = 'Отправка документов: вчера'; }
  else if (kind === 'docsReceivedToday') { patch = { docsReceivedAt: today }; msg = 'Получение документов: сегодня'; }
  else if (kind === 'edoToday') {
    const digits = String(row.trackNo || '').replace(/\D/g, '');
    patch = { docsSentAt: today, docsReceivedAt: today, deliveryChannel: 'edo', trackNo: digits.length === 14 ? row.trackNo : 'ЭДО (не почта)' };
    msg = 'ЭДО: счёт/акт отправлены и получены сегодня';
  } else if (kind === 'notRequired') { patch = { docsRequired: false, deliveryChannel: 'none', docsSentAt: '', docsReceivedAt: '' }; msg = 'Документы не требуются'; }
  else if (kind === 'dueToday') { patch = { dueOverride: today }; msg = 'Ручной срок: сегодня'; }
  else if (kind === 'dueReset') { patch = { dueOverride: '' }; msg = 'Ручной срок сброшен — срок пересчитан'; }
  if (!patch) return;
  await paycalPatchRow(id, patch, msg);
}
