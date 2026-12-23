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
  // 17.12: шаблон договора — только руководитель кабинета / супер-админ
  if (tplId === 'contract') {
    const sid = adminDocsSpaceId();
    return !!(sid && typeof canManageContractTemplates === 'function' && canManageContractTemplates(sid));
  }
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
  if (tplId === 'contract' && typeof contractTemplateVarGroups === 'function') return contractTemplateVarGroups();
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

function adminDocsTplVarsPanelHtml(groups, introOverride) {
  const intro = introOverride || `<p class="adm-tpl-vars-intro">Подстановочные поля: нажмите строку — код вставится в текст. При печати подставятся данные из выбранной заявки и справочников.</p>`;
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

/* adminDocsConstructorPanelHtml вынесена в admin-docs-admin-docs-constructor-panel.js (разделение >200 строк). */
