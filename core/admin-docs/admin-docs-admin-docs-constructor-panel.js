/* Функции admin-docs.js (adminDocsConstructorPanelHtml) — перенесено без изменений, фаза 7.4 (разделение >200 строк). */
function adminDocsConstructorPanelHtml() {
  const sid = adminDocsSpaceId();
  const tplId = adminDocsConstructorTpl || 'application';
  const isContract = tplId === 'contract';
  const isOp = adminDocsConstructorIsOpLetter(tplId);
  const isSignOp = typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(tplId);
  const isKonturOp = typeof isOperatorLetterId === 'function' && isOperatorLetterId(tplId);
  if (!sid && !isOp) {
    return adminDocsEmptyBlock(
      'Нет привязки к фирме',
      'У учётной записи нет space — шаблоны документов привязаны к кабинету перевозчика. Обратитесь к супер-админу.',
    );
  }
  const canEdit = adminDocsConstructorCanEdit(tplId);
  const sp = sid ? findSpaceById(sid) : null;
  const body = typeof getDocTemplateBody === 'function' ? getDocTemplateBody(sid, tplId) : '';
  const sample = sid && typeof docTemplateSampleOrder === 'function' ? docTemplateSampleOrder(sid) : null;
  let order = sample;
  if (!isOp && adminDocsConstructorOrderId) {
    order = (state.orders || []).find(o => o.id === adminDocsConstructorOrderId) || sample;
  }
  let previewContract = null;
  if (isContract) {
    previewContract = adminDocsContractId ? ((state.contracts || []).find(c => c && c.id === adminDocsContractId) || null) : null;
    if (!previewContract && typeof contractTemplateSampleContract === 'function') previewContract = contractTemplateSampleContract(sid);
  }
  const preview = isContract
    ? (typeof renderContractTemplateHtml === 'function' && previewContract
      ? renderContractTemplateHtml(previewContract, { body, spaceId: sid })
      : '')
    : (typeof renderDocTemplatePreviewHtml === 'function'
      ? renderDocTemplatePreviewHtml(tplId, body, order, sid)
      : '');
  const orderOpts = !isOp && !isContract && sid ? (state.orders || [])
    .filter(o => o && (o.spaceId === sid || o.partnerSpaceId === sid))
    .slice(0, 30)
    .map(o => `<option value="${esc(o.id)}"${order && order.id === o.id ? ' selected' : ''}>№${esc(o.sequentialNumber)} · ${esc(o.customer || '—')}</option>`)
    .join('') : '';
  const contractOpts = isContract && sid ? (state.contracts || [])
    .filter(c => c && c.id && (!c.spaceId || c.spaceId === sid) && !c.orderId)
    .map(c => {
      const cp = typeof findCompanyById === 'function' ? findCompanyById(c.counterpartyId) : null;
      return `<option value="${esc(c.id)}"${previewContract && previewContract.id === c.id ? ' selected' : ''}>№ ${esc(c.contractNumber || 'б/н')}${c.contractDate ? ' от ' + esc(typeof contractDateRu === 'function' ? contractDateRu(c.contractDate) : c.contractDate) : ''}${cp ? ' · ' + esc(cp.name || '') : ''}</option>`;
    })
    .join('') : '';
  const tplList = adminDocsConstructorCatalog().map(t => `
    <button type="button" class="adm-tpl-item${t.id === tplId ? ' on' : ''}" data-adm-tpl-id="${esc(t.id)}">
      <span class="adm-tpl-item-title">${esc(t.title)}</span>
      <span class="adm-tpl-item-hint">${esc(t.hint)}</span>
    </button>`).join('');
  const varGroups = adminDocsTplVarGroupsForTemplate(tplId);
  const contractIntro = `<p class="adm-tpl-vars-intro">Подстановочные поля: нажмите строку — код вставится в текст на месте курсора. Одна строка шаблона — один абзац; <code># Заголовок</code> — раздел, <code>#! Заголовок</code> — раздел с новой страницы, <code>**текст**</code> — жирный; блоки <code>{{block:req}}</code>, <code>{{block:sign}}</code>, <code>{{block:note}}</code> — отдельной строкой. При печати подставятся реквизиты нашей компании и контрагента, поля договора и оплата.</p>`;
  const varsPanel = adminDocsTplVarsPanelHtml(varGroups, isContract ? contractIntro : '');
  const readOnlyHint = isContract
    ? (canEdit
      ? `<p class="cat-panel-hint">Шаблон договора фирмы «${esc(sp && sp.name || sid)}». Правка доступна руководителю кабинета и супер-админу; фирменный стиль (Golos Text, #E5242A, официальный логотип) применяется при предпросмотре и печати. После сохранения шаблон уходит на сервер кабинета.</p>`
      : '<p class="hint">Просмотр шаблона договора. Редактировать может руководитель кабинета или супер-админ.</p>')
    : canEdit
    ? isKonturOp
      ? '<p class="cat-panel-hint">Письмо платформы ООО «АРМАДА» оператору ЭТрН. Исходящий номер и дата присваиваются при первой печати. Сохранение синхронизируется на сервер.</p>'
      : isSignOp
        ? '<p class="cat-panel-hint">Письмо на бланке вашей компании для подключения подписи ЭТрН (T1/T2/T3/T4). Логотип и реквизиты — в ⚙ Настройки кабинета.</p>'
        : `<p class="cat-panel-hint">Шаблоны фирмы «${esc(sp && sp.name || sid)}». После сохранения подстановка полей используется при печати документов.</p>`
    : isKonturOp
      ? '<p class="hint">Просмотр письма оператору. Редактировать может только супер-админ.</p>'
      : isSignOp
        ? '<p class="hint">Просмотр шаблона письма оператору подписи.</p>'
        : `<p class="hint">Просмотр шаблонов другой фирмы. Редактировать можно только шаблоны своего space${typeof isSuperAdmin === 'function' && isSuperAdmin() ? ' (ваш space как супер-админа)' : ''}.</p>`;
  return `<div class="adm-docs-constructor-wrap">${readOnlyHint}
    <div class="adm-tpl-layout adm-docs-constructor-layout">
      <aside class="adm-tpl-side">
        <h3 class="adm-tpl-side-title">Шаблоны</h3>
        <div class="adm-tpl-list adm-docs-card-grid adm-docs-tpl-grid">${tplList}</div>
        <h3 class="adm-tpl-side-title">Подстановочные поля</h3>
        <div class="adm-tpl-vars">${varsPanel}</div>
      </aside>
      <div class="adm-tpl-main">
        <div class="adm-tpl-toolbar">
          ${isContract ? `<label class="adm-tpl-order-lbl">Договор для превью
            <span class="adm-tpl-order-hint">Подставятся реквизиты нашей компании, контрагента и поля договора</span>
            <select id="adm-tpl-contract"${canEdit ? '' : ' disabled'}>
              <option value="">— демо-договор —</option>
              ${contractOpts}
            </select>
          </label>` : !isOp ? `<label class="adm-tpl-order-lbl">Пример заявки для превью
            <span class="adm-tpl-order-hint">От чьих данных заполнятся поля {{order…}} и {{customer…}}</span>
            <select id="adm-tpl-order"${canEdit ? '' : ' disabled'}>
              <option value="">— демо-данные —</option>
              ${orderOpts}
            </select>
          </label>` : `<span class="hint">${isSignOp ? 'Письмо оператору подписи · бланк компании' : 'Письмо оператору · без привязки к заявке'}</span>`}
          <div class="adm-tpl-actions">
            ${canEdit ? `<button type="button" class="secondary" id="adm-tpl-reset">Сброс</button>
              <button type="button" class="primary" id="adm-tpl-save">Сохранить</button>` : ''}
            <button type="button" class="secondary" id="adm-tpl-print">Печать</button>
          </div>
        </div>
        <textarea id="adm-tpl-editor" class="adm-tpl-editor" rows="${isContract ? 24 : 14}"${canEdit ? '' : ' readonly'}>${esc(body)}</textarea>
        <h3 class="adm-tpl-preview-title">${isContract ? 'Превью договора на фирменном бланке' : 'Превью на бланке'}</h3>
        <div class="adm-tpl-preview-wrap adm-docs-preview-wrap" id="adm-tpl-preview">${preview}</div>
      </div>
    </div></div>`;
}
