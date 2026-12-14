/* Функции из admin-docs.js (adminDocsConstructorCatalog, adminDocsConstructorCanEdit, adminDocsLettersPanelHtml, adminDocsConstructorIsOpLetter …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-docs.js. */

function adminDocsConstructorCatalog() {
  const buh = (typeof DOC_TEMPLATE_CATALOG !== 'undefined' ? DOC_TEMPLATE_CATALOG : []);
  const signOps = (typeof SIGN_OPERATOR_LETTER_CATALOG !== 'undefined')
    ? SIGN_OPERATOR_LETTER_CATALOG.map(t => ({
      id: t.id,
      title: t.title,
      hint: t.hint,
      group: 'sign'
    }))
    : [];
  const ops = (typeof canShowKonturIntegrationLetters === 'function' && canShowKonturIntegrationLetters()
    && typeof OPERATOR_LETTER_CATALOG !== 'undefined')
    ? OPERATOR_LETTER_CATALOG.map(t => ({
      id: t.id,
      title: 'Платформа → ' + t.title,
      hint: t.hint + ' · только супер-админ',
      group: 'operators'
    }))
    : [];
  return buh.concat(signOps).concat(ops);
}

function adminDocsConstructorCanEdit(tplId) {
  if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(tplId)) {
    return typeof canEditOperatorLetters === 'function' && canEditOperatorLetters();
  }
  if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(tplId)) {
    const sid = adminDocsSpaceId();
    return sid && typeof canEditDocTemplatesForSpace === 'function' && canEditDocTemplatesForSpace(sid);
  }
  const sid = adminDocsSpaceId();
  return sid && typeof canEditDocTemplatesForSpace === 'function' && canEditDocTemplatesForSpace(sid);
}

function adminDocsLettersPanelHtml() {
  const sid = adminDocsSpaceId();
  const signOps = (typeof SIGN_OPERATOR_LETTER_CATALOG !== 'undefined' ? SIGN_OPERATOR_LETTER_CATALOG : []).map(t => {
    const custom = sid && typeof hasCustomSignOperatorLetter === 'function' && hasCustomSignOperatorLetter(sid, t.id);
    const main = `<h3>${esc(t.title)}</h3><p class="meta">${esc(t.hint)}${custom ? ' · изменено' : ''}</p>`;
    const actions = `<button type="button" class="primary adm-sign-letter-print" data-sign-letter="${esc(t.id)}">Печать</button>
        <button type="button" class="linkish adm-sign-letter-edit" data-sign-letter="${esc(t.id)}">Редактировать</button>`;
    return adminDocsCardTop(main, actions);
  }).join('');
  const konturBlock = (typeof canShowKonturIntegrationLetters === 'function' && canShowKonturIntegrationLetters())
    ? (() => {
      const ops = (typeof OPERATOR_LETTER_CATALOG !== 'undefined' ? OPERATOR_LETTER_CATALOG : []).map(t => {
        const custom = typeof hasCustomOperatorLetter === 'function' && hasCustomOperatorLetter(t.id);
        const outMeta = typeof operatorLetterOutMetaLine === 'function' ? operatorLetterOutMetaLine(t.id) : '';
        const main = `<h3>${esc(t.title)}</h3><p class="meta">${esc(t.hint)}${custom ? ' · изменено' : ''}${outMeta ? `<br>${esc(outMeta)}` : ''}</p>`;
        const actions = `<button type="button" class="primary adm-op-letter-print" data-op-letter="${esc(t.id)}">Печать</button>
            <button type="button" class="linkish adm-op-letter-edit" data-op-letter="${esc(t.id)}">Редактировать</button>
            <button type="button" class="linkish adm-op-letter-pdf" data-op-letter="${esc(t.id)}">PDF</button>`;
        return adminDocsCardTop(main, actions);
      }).join('');
      const body = ops
        ? `<div class="adm-docs-card-grid">${ops}</div>`
        : adminDocsEmptyBlock('Нет шаблонов', 'Шаблоны писем оператору появятся в каталоге платформы.');
      return adminDocsSection(
        'Письма оператору Контура (платформа)',
        'Только супер-админ (не в режиме просмотра кабинета): заявка на API и ключи.',
        body,
      );
    })()
    : '';
  const blankCard = adminDocsCardTop(
    '<h3>Пустой фирменный бланк</h3><p class="meta">Новое письмо · реквизиты из «Наша фирма»</p>',
    '<button type="button" class="primary" id="adm-letter-blank">Печать</button>',
  );
  const signBlock = signOps
    ? `<div class="adm-docs-card-grid">${signOps}</div>`
    : adminDocsEmptyBlock('Нет шаблонов писем', 'Шаблоны подключения подписи появятся после настройки кабинета.');
  return `<div class="adm-docs-panel-intro">
    <p class="cat-panel-hint"><strong>Печать</strong> — на бланке вашей компании. Логотип и реквизиты — в <span aria-hidden="true">⚙</span> Настройки кабинета. Произвольное письмо — <button type="button" class="linkish" data-adm-goto-constructor="letter">конструктор «Письмо»</button>.</p>
  </div>
    <div class="adm-docs-card-grid adm-docs-blank-grid">${blankCard}</div>
    ${adminDocsSection(
      'Письма оператору подписи (КЭП / ПЭП)',
      'Подключение подписи для ЭТрН: T1 грузоотправитель, T2/T4 перевозчик, T3 грузополучатель, ПЭП водителя.',
      signBlock,
    )}
    ${konturBlock}`;
}

function adminDocsConstructorIsOpLetter(tplId) {
  return (typeof isOperatorLetterId === 'function' && isOperatorLetterId(tplId))
    || (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(tplId));
}

function adminDocsTplVarGroupsForTemplate(tplId) {
  const isOp = adminDocsConstructorIsOpLetter(tplId);
  const isSignOp = typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(tplId);
  if (isOp) {
    const vars = isSignOp && typeof SIGN_OPERATOR_LETTER_VARS !== 'undefined'
      ? SIGN_OPERATOR_LETTER_VARS
      : (typeof OPERATOR_LETTER_VARS !== 'undefined' ? OPERATOR_LETTER_VARS : [{ key: '{{today}}', label: 'Сегодня', hint: 'Текущая дата' }]);
    return [{ title: isSignOp ? 'Данные компании' : 'Служебные поля', vars }];
  }
  return typeof DOC_TEMPLATE_VAR_GROUPS !== 'undefined' ? DOC_TEMPLATE_VAR_GROUPS : [];
}

function adminDocsTplVarsPanelHtml(groups) {
  const intro = `<p class="adm-tpl-vars-intro">Подстановочные поля: нажмите строку — код вставится в текст. При печати подставятся данные из выбранной заявки и справочников.</p>`;
  const body = (groups || []).map(g => `
    <details class="adm-tpl-var-group" open>
      <summary class="adm-tpl-var-group-title">${esc(g.title)}</summary>
      <ul class="adm-tpl-var-list">
        ${(g.vars || []).map(v => `
          <li>
            <button type="button" class="adm-tpl-var-row" data-adm-tpl-var="${esc(v.key)}" title="Вставить ${esc(v.key)}">
              <span class="adm-tpl-var-label">${esc(v.label || v.key)}</span>
              ${v.hint ? `<span class="adm-tpl-var-hint">${esc(v.hint)}</span>` : ''}
              <code class="adm-tpl-var-key">${esc(v.key)}</code>
            </button>
          </li>`).join('')}
      </ul>
    </details>`).join('');
  return intro + body;
}

function adminDocsConstructorPanelHtml() {
  const sid = adminDocsSpaceId();
  const tplId = adminDocsConstructorTpl || 'application';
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
  const preview = typeof renderDocTemplatePreviewHtml === 'function'
    ? renderDocTemplatePreviewHtml(tplId, body, order, sid)
    : '';
  const orderOpts = !isOp && sid ? (state.orders || [])
    .filter(o => o && (o.spaceId === sid || o.partnerSpaceId === sid))
    .slice(0, 30)
    .map(o => `<option value="${esc(o.id)}"${order && order.id === o.id ? ' selected' : ''}>№${esc(o.sequentialNumber)} · ${esc(o.customer || '—')}</option>`)
    .join('') : '';
  const tplList = adminDocsConstructorCatalog().map(t => `
    <button type="button" class="adm-tpl-item${t.id === tplId ? ' on' : ''}" data-adm-tpl-id="${esc(t.id)}">
      <span class="adm-tpl-item-title">${esc(t.title)}</span>
      <span class="adm-tpl-item-hint">${esc(t.hint)}</span>
    </button>`).join('');
  const varGroups = adminDocsTplVarGroupsForTemplate(tplId);
  const varsPanel = adminDocsTplVarsPanelHtml(varGroups);
  const readOnlyHint = canEdit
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
          ${!isOp ? `<label class="adm-tpl-order-lbl">Пример заявки для превью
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
        <textarea id="adm-tpl-editor" class="adm-tpl-editor" rows="14"${canEdit ? '' : ' readonly'}>${esc(body)}</textarea>
        <h3 class="adm-tpl-preview-title">Превью на бланке</h3>
        <div class="adm-tpl-preview-wrap adm-docs-preview-wrap" id="adm-tpl-preview">${preview}</div>
      </div>
    </div></div>`;
}
