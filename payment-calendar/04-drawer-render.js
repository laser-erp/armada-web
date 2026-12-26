/* ============================ рендер: дровер ============================ */

function paycalOpts(list, current) {
  return (list || []).map(([v, label]) => `<option value="${esc(v)}"${String(current == null ? '' : current) === String(v) ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function paycalCalcHtml(row) {
  if (row.isNew) return '<div class="pc-calc-line">Заполните условие и дату получения документов (G) — сервер рассчитает срок по рабочим дням с праздниками РФ.</div>';
  const parts = [];
  if (row.dueDate) {
    const src = row.dueSource === 'override' ? 'вручную (H)' : 'авторасчёт';
    parts.push(`Срок: <b>${esc(row.dueDateRu || paycalDateRu(row.dueDate))}</b> — ${esc(src)}.`);
    if (row.dueSource === 'override' && row.dueAuto && row.dueAuto !== row.dueDate) parts.push(`Авторасчёт: ${esc(paycalDateRu(row.dueAuto))} (${esc(row.dueRule || '')}).`);
    else if (row.dueRule) parts.push(`Правило: ${esc(row.dueRule)}${row.dueBase ? `, база ${esc(paycalDateRu(row.dueBase))}` : ''}.`);
  } else if (row.dueWaitingFor) {
    parts.push(`Срок не начался: ждём <b>${esc(row.dueWaitingFor)}</b>.`);
    if (row.termKind !== 'none' && row.termKind !== 'needs_terms') parts.push(`Условие: ${row.termDays != null ? esc(row.termDays) + ' дн.' : 'дни не заданы'} (${row.termKind === 'calendar' ? 'календарные' : 'рабочие'}).`);
  } else if (row.status === 'cash') {
    parts.push('Наличные — срок не рассчитывается, в «ожидается/просрочено» не входит.');
  } else if (row.termKind === 'none') {
    parts.push('«Без срока» — срок не рассчитывается, не считается просрочкой.');
  } else if (row.termKind === 'needs_terms') {
    parts.push('Срок не задан — уточните условие или укажите дни/ручной срок.');
  } else {
    parts.push('Срок не рассчитан — проверьте условие и дату получения документов.');
  }
  return `<div class="pc-calc-line">${parts.join(' ')}</div>`;
}

function paycalExtDocHtml(row) {
  const has = row.hasExternalDoc || row.externalInvoiceNo || row.externalInvoiceId || row.actNo || row.externalActId;
  const inner = [];
  if (has) {
    if (row.externalInvoiceNo || row.externalInvoiceId) {
      inner.push(`<div class="pc-ext-row"><span>Счёт Точки (бот)</span><b>№ ${esc(row.externalInvoiceNo || '—')}${row.invoiceDate ? ' от ' + esc(paycalDateRu(row.invoiceDate)) : ''}${row.externalInvoiceStatus ? ' · ' + esc(row.externalInvoiceStatus) : ''}</b></div>`);
      if (row.externalInvoiceId) inner.push(`<div class="pc-ext-row"><span>UUID счёта</span><b>${esc(row.externalInvoiceId)}</b></div>`);
    }
    if (row.actNo || row.externalActId) {
      inner.push(`<div class="pc-ext-row"><span>Акт Точки (бот)</span><b>№ ${esc(row.actNo || '—')}${row.actDate ? ' от ' + esc(paycalDateRu(row.actDate)) : ''}${row.externalActStatus ? ' · ' + esc(row.externalActStatus) : ''}</b></div>`);
      if (row.externalActId) inner.push(`<div class="pc-ext-row"><span>UUID акта</span><b>${esc(row.externalActId)}</b></div>`);
    }
    if (row.externalSentAt) inner.push(`<div class="pc-ext-row"><span>Отправлен</span><b>${esc(paycalDateRu(row.externalSentAt))}</b></div>`);
  } else {
    inner.push('<div class="pc-ext-row"><span>Внешний счёт/акт</span><b>нет данных бота</b></div>');
  }
  if (row.invoiceId || row.orderId) {
    inner.push(`<div class="pc-ext-row"><span>Счёт АРМАДЫ</span><b>${row.invoiceId ? esc(row.invoiceId) + ' · ' + esc(row.invoiceKey || 'main') : 'не выставлен'}</b></div>`);
  }
  if (row.orderId) inner.push(`<div class="pc-ext-row"><span>Заказ АРМАДЫ</span><b>${esc(row.orderSeq != null ? '№ ' + row.orderSeq : row.orderId)}</b></div>`);
  if (row.contractId) inner.push(`<div class="pc-ext-row"><span>Договор</span><b>${esc(row.contractId)}</b></div>`);
  inner.push('<p class="pc-pay-hint">Бот продолжает выставлять и отправлять счёт/акт (Точка); АРМАДА видит и синхронизирует реквизиты. Для исторических строк счёт АРМАДЫ не создаётся — «Долги» не меняются.</p>');
  return `<div class="pc-ext-doc">${inner.join('')}</div>`;
}

function paycalPaymentsHtml(row, canEdit) {
  const pays = row.payments || [];
  const list = pays.length
    ? `<div class="pc-pay-list">${pays.map((p) => `<div class="pc-pay-item"><span><b>${esc(paycalRub(p.amountKop))}</b> <span class="pc-pay-meta">${esc(paycalDateRu(p.paidAt) || p.paidAt || '')}${p.comment ? ' · ' + esc(p.comment) : ''}</span></span>${canEdit && p.source !== 'advance' ? `<button type="button" class="pc-pay-del" data-pc-del-payment="${esc(p.id || p.paymentId)}" title="Удалить оплату" aria-label="Удалить оплату">×</button>` : ''}</div>`).join('')}</div>`
    : '<p class="pc-pay-hint" style="margin-bottom:8px">Оплат пока нет.</p>';
  const totalsLine = `<p class="pc-pay-hint" style="margin:0 0 8px">Сумма ${esc(paycalRub(row.amountKop))} · оплачено ${esc(paycalRub(row.paidKop || 0))} · остаток ${esc(paycalRub(row.remainingKop != null ? row.remainingKop : row.amountKop))}</p>`;
  if (!canEdit) return totalsLine + list;
  const sourceNote = row.paymentSource === 'invoice'
    ? 'Связана со счётом АРМАДЫ: оплата попадёт в app_invoice_payments и будет видна в «Долгах» и карточке заказа.'
    : 'Строка без счёта АРМАДЫ (историческая/внешняя): оплата хранится в legacyPayments, «Долги» не меняются.';
  const todayRu = paycalDateRu(paycalTodayIso());
  const canPay = row.paymentState !== 'paid';
  if (!canPay) return list + totalsLine + `<p class="pc-pay-hint">${esc(sourceNote)}</p>`;
  const defaultAmount = paycalKopToInput(row.remainingKop != null ? row.remainingKop : row.amountKop);
  return `${list}${totalsLine}
    <div class="pc-pay-form">
      <div class="pc-field"><label for="pc-pay-amount">Сумма, ₽</label><input class="pc-input" id="pc-pay-amount" type="text" inputmode="decimal" placeholder="остаток" value="${esc(defaultAmount)}"></div>
      <div class="pc-field"><label for="pc-pay-date">Дата оплаты</label><input class="pc-input" id="pc-pay-date" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${esc(todayRu)}"></div>
      <div class="pc-field comment"><label for="pc-pay-comment">Комментарий</label><input class="pc-input" id="pc-pay-comment" type="text" placeholder="напр. платёжное поручение / банк" maxlength="200"></div>
      <button type="button" class="pc-btn pc-btn-primary pc-btn-sm" data-pc-add-payment="1">Отметить оплату</button>
    </div>
    <div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="payFull">Оплачено полностью (остаток, сегодня)</button></div>
    <p class="pc-pay-hint">${esc(sourceNote)} Частичные оплаты поддерживаются: сумма может быть меньше остатка.</p>`;
}

function paycalDrawerHtml(row, opts) {
  const o = opts || {};
  const canEdit = !!o.canEdit;
  const isNew = !!row.isNew;
  const settings = o.settings || {};
  const todayIso = o.todayIso || paycalTodayIso();
  const d = (iso) => esc(paycalDateRu(iso));
  const val = (v) => esc(v == null ? '' : v);
  const dis = canEdit ? '' : ' disabled';
  const sourceLabel = row.source === 'import' ? 'импорт Google-таблицы' : row.source === 'armada' ? 'АРМАДА (заказ/счёт)' : row.source === 'bot' ? 'бот' : row.source === 'manual' ? 'вручную' : (row.source || '—');
  const headSub = isNew
    ? '<span class="pc-src-badge">новая строка</span>'
    : `${paycalStatusChipHtml(row)} <span class="pc-src-badge">${esc(sourceLabel)}</span>${row.legacy && row.legacy.sourceRow ? ` <span class="pc-src-badge">строка ${esc(row.legacy.sourceRow)}</span>` : ''}${row.isHistorical ? ' <span class="pc-src-badge">историческая</span>' : ''}`;
  const orderBtn = row.orderId && typeof openDetail === 'function' ? `<button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-open-order="${esc(row.orderId)}">Открыть заказ</button>` : '';

  const secTerms = `<section class="pc-dsec">
    <h3>Условие и срок оплаты</h3>
    <div class="pc-grid2">
      <div class="pc-field"><label for="pc-f-amount">Сумма, ₽</label><input class="pc-input" id="pc-f-amount" type="text" inputmode="decimal" value="${esc(paycalKopToInput(row.amountKop))}"${dis}></div>
      <div class="pc-field"><label for="pc-f-orderSeq">№ заказа (A)</label><input class="pc-input" id="pc-f-orderSeq" type="text" inputmode="numeric" value="${val(row.orderSeq)}"${dis}></div>
      <div class="pc-field full"><label for="pc-f-termsText">Условие оплаты (E)</label><textarea class="pc-textarea" id="pc-f-termsText" rows="2"${dis}>${val(row.termsText)}</textarea></div>
      <div class="pc-field"><label for="pc-f-termKind">Вид срока</label><select class="pc-select" id="pc-f-termKind"${dis}>${paycalOpts(PC_TERM_KINDS, row.termKind || 'workdays')}</select></div>
      <div class="pc-field"><label for="pc-f-termDays">Дней на оплату (K)</label><input class="pc-input" id="pc-f-termDays" type="text" inputmode="numeric" value="${row.termDays != null ? esc(row.termDays) : ''}" placeholder="напр. 4"${dis}></div>
      <div class="pc-field"><label for="pc-f-countFrom">Считать от</label><select class="pc-select" id="pc-f-countFrom"${dis}>${paycalOpts(PC_COUNT_FROM, row.countFrom || 'docs_received')}</select></div>
      <div class="pc-field"><label for="pc-f-dueOverride">Ручной срок (H)</label><input class="pc-input" id="pc-f-dueOverride" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.dueOverride)}"${dis}>
        ${canEdit ? '<div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="dueToday">Сегодня</button><button type="button" class="pc-quick-btn" data-pc-quick="dueReset">Сбросить ручной</button></div>' : ''}
      </div>
      <div class="pc-field"><label for="pc-f-tripDate">Дата рейса (B)</label><input class="pc-input" id="pc-f-tripDate" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.tripDate)}"${dis}></div>
      <div class="pc-field"><label for="pc-f-tripEndDate">Окончание перевозки (выгрузка)</label><input class="pc-input" id="pc-f-tripEndDate" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.tripEndDate)}"${dis}><p class="hint">Для договоров «N б.д. с даты окончания перевозки»</p></div>
    </div>
    ${paycalCalcHtml(row)}
  </section>`;

  const secDocs = `<section class="pc-dsec">
    <h3>Документы, трек и почта</h3>
    <div class="pc-grid2">
      <div class="pc-field"><label for="pc-f-docsSentAt">Отправка документов (F)</label><input class="pc-input" id="pc-f-docsSentAt" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.docsSentAt)}"${dis}>
        ${canEdit ? '<div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="docsSentToday">Сегодня</button><button type="button" class="pc-quick-btn" data-pc-quick="docsSentYesterday">Вчера</button><button type="button" class="pc-quick-btn" data-pc-quick="edoToday">ЭДО — сегодня</button><button type="button" class="pc-quick-btn" data-pc-quick="notRequired">Не требуется</button></div>' : ''}
      </div>
      <div class="pc-field"><label for="pc-f-docsReceivedAt">Получение контрагентом (G)</label><input class="pc-input" id="pc-f-docsReceivedAt" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.docsReceivedAt)}"${dis}>
        ${canEdit ? '<div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="docsReceivedToday">Получено сегодня</button></div>' : ''}
      </div>
      <div class="pc-field"><label for="pc-f-deliveryChannel">Канал доставки</label><select class="pc-select" id="pc-f-deliveryChannel"${dis}>${paycalOpts(PC_CHANNELS, row.deliveryChannel || '')}</select></div>
      <div class="pc-field"><label for="pc-f-trackNo">Трек-номер Почты России (M)</label><input class="pc-input" id="pc-f-trackNo" type="text" value="${val(row.trackNo)}" placeholder="14 цифр / ЭДО (не почта)"${dis}></div>
      <div class="pc-field"><label for="pc-f-postCostRub">Почта, ₽ (N)</label><input class="pc-input" id="pc-f-postCostRub" type="text" inputmode="decimal" value="${row.postCostKop != null ? esc(paycalKopToInput(row.postCostKop)) : ''}"${dis}></div>
      <div class="pc-field"><label for="pc-f-postOnlineRub">С баланса Почты, ₽ (Q)</label><input class="pc-input" id="pc-f-postOnlineRub" type="text" inputmode="decimal" value="${row.postOnlineKop != null ? esc(paycalKopToInput(row.postOnlineKop)) : ''}"${dis}></div>
      <div class="pc-field"><label for="pc-f-promisedDate">Обещанная дата оплаты (P)</label><input class="pc-input" id="pc-f-promisedDate" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.promisedDate)}"${dis}></div>
      <div class="pc-field"><label>Статус письма (из трека)</label><input class="pc-input" type="text" value="${val(row.deliveryStatusLabel || '—')}" disabled></div>
    </div>
    <div class="pc-field full" style="margin-top:9px"><label>Сканы / фото по e-mail (O) — журнал пометок (дописывается, не затирает прежние)</label>
      <div class="pc-scan-list">${(row.scansNotes || []).length ? row.scansNotes.map((n) => `<div class="pc-scan-item">${n.at ? `<span class="pc-scan-at">${esc(paycalDateRu(n.at))}</span>` : ''}${esc(n.text)}</div>`).join('') : '<p class="pc-pay-hint" style="margin:0">Пометок пока нет.</p>'}</div>
      ${canEdit ? `<div class="pc-scans-add"><input class="pc-input" id="pc-scan-note" type="text" placeholder="напр. 17.12 счёт и акт → e-mail заказчика" maxlength="500"><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-add-scan="1">+ Пометка</button></div>` : ''}
    </div>
    <div class="pc-field full" style="margin-top:9px"><label for="pc-f-note">Комментарий</label><textarea class="pc-textarea" id="pc-f-note" rows="2" placeholder="служебная заметка (не уходит в бота)"${dis}>${val(row.note)}</textarea></div>
  </section>`;

  const secDoc = `<section class="pc-dsec"><h3>Счёт и акт (Точка / бот)</h3>${paycalExtDocHtml(row)}</section>`;

  const secPay = isNew ? '' : `<section class="pc-dsec" id="pc-pay-section"><h3>Оплаты</h3>${paycalPaymentsHtml(row, canEdit)}</section>`;

  const secMeta = isNew ? '' : `<section class="pc-dsec"><h3>Служебное</h3>
    <div class="pc-ext-doc">
      <div class="pc-ext-row"><span>externalKey</span><b>${val(row.externalKey)}</b></div>
      ${row.importBatchId ? `<div class="pc-ext-row"><span>Импорт (batch)</span><b>${esc(row.importBatchId)}</b></div>` : ''}
      ${row.legacy && row.legacy.sourceRow ? `<div class="pc-ext-row"><span>Строка Google-листа</span><b>${esc(row.legacy.sourceRow)}</b>${row.legacy.mainRow ? ` · L=${esc(row.legacy.mainRow)}` : ''}${row.legacy.billNo ? ` · счёт ${esc(row.legacy.billNo)}` : ''}</b></div>` : ''}
      <div class="pc-ext-row"><span>Обновлено</span><b>${esc(row.updatedAt ? String(row.updatedAt).replace('T', ' ').slice(0, 16) : '—')}</b></div>
      <div class="pc-ext-row"><span>Версия (rev)</span><b>${esc(row.rev != null ? row.rev : '—')}</b></div>
    </div></section>`;

  const foot = canEdit
    ? `<div class="pc-drawer-foot">
        <div class="pc-foot-actions">${orderBtn}${!isNew ? `<button type="button" class="pc-btn pc-btn-ghost pc-btn-sm" data-pc-archive="1">В архив</button>` : ''}</div>
        <div class="pc-foot-actions"><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-close="1">Отмена</button><button type="button" class="pc-btn pc-btn-primary pc-btn-sm" data-pc-save="1">${isNew ? 'Добавить строку' : 'Сохранить'}</button></div>
      </div>`
    : `<div class="pc-drawer-foot"><div class="pc-foot-actions">${orderBtn}</div><div class="pc-foot-actions"><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-close="1">Закрыть</button></div></div>`;

  return `<div class="pc-drawer-head">
      <div><h2>${isNew ? 'Новая строка календаря' : esc(row.customerName || 'Строка календаря')}</h2><div class="pc-drawer-sub">${isNew ? 'ручная строка' : headSub}</div></div>
      <button type="button" class="pc-drawer-close" data-pc-close="1" aria-label="Закрыть">×</button>
    </div>
    <div class="pc-drawer-body">
      ${isNew ? '<section class="pc-dsec"><h3>Заказчик и сумма</h3><div class="pc-grid2"><div class="pc-field full"><label for="pc-f-customerName">Заказчик (C)</label><input class="pc-input" id="pc-f-customerName" type="text" value="" placeholder="ООО / ИП / ФИО" maxlength="500"></div></div></section>' : ''}
      ${secTerms}${secDocs}${secDoc}${secPay}${secMeta}
    </div>
    ${foot}`;
}
