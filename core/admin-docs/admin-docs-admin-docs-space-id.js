/* Функции из admin-docs.js (adminDocsSpaceId, adminDocsCardTop, adminDocsEmptyBlock, adminDocsSection …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-docs.js. */

function adminDocsSpaceId() {
  return typeof currentSpaceId === 'function' ? currentSpaceId() : null;
}

function adminDocsCardTop(mainHtml, actionsHtml) {
  return `<article class="adm-doc-card">
    <div class="adm-doc-card-top">
      <div class="adm-doc-card-main">${mainHtml}</div>
      <div class="adm-doc-actions adm-doc-actions--compact">${actionsHtml}</div>
    </div>
  </article>`;
}

function adminDocsEmptyBlock(title, hint) {
  return `<div class="adm-docs-empty">
    <p class="adm-docs-empty-title">${esc(title)}</p>
    <p class="hint adm-docs-empty-hint">${hint}</p>
  </div>`;
}

function adminDocsSection(title, hint, bodyHtml) {
  return `<section class="adm-docs-section">
    <h3 class="adm-docs-subtitle">${esc(title)}</h3>
    ${hint ? `<p class="cat-panel-hint adm-docs-section-hint">${hint}</p>` : ''}
    ${bodyHtml}
  </section>`;
}

function adminDocsLetterheadHtml(co, sp) {
  if (typeof clientLetterheadHtml === 'function') return clientLetterheadHtml(co, sp);
  const p = typeof resolveParty === 'function'
    ? resolveParty(co && co.id, co && co.name, sp && sp.id || (co && co.spaceId))
    : { name: (co && co.name) || (sp && sp.name) || '—', inn: '', kpp: '', ogrn: '', address: '' };
  const req = [
    p.address ? esc(p.address) : '',
    p.inn ? `ИНН ${esc(p.inn)}` : '',
    p.kpp ? `КПП ${esc(p.kpp)}` : '',
    p.ogrn ? `ОГРН ${esc(p.ogrn)}` : ''
  ].filter(Boolean).join(' · ');
  return `<header class="adm-letterhead"><p class="adm-letterhead__name">${esc(p.name)}</p>${req ? `<p class="adm-letterhead__req">${req}</p>` : ''}</header>`;
}

function openAdminLetterBlank() {
  const sid = adminDocsSpaceId();
  if (typeof openDocTemplatePrint === 'function' && sid) {
    openDocTemplatePrint('letter', sid, null);
    return;
  }
  const co = typeof currentOwnCompany === 'function' ? currentOwnCompany() : null;
  const sp = adminDocsSpaceId() ? findSpaceById(adminDocsSpaceId()) : null;
  const body = `${adminDocsLetterheadHtml(co, sp)}
    <p style="text-align:right">Исх. № _____ от «___» __________ 20__ г.</p>
    <p>Кому: _______________________</p>
    <p>Уважаемые коллеги!</p>
    <p>Текст письма…</p>
    <p style="margin-top:32px">________________ / ________________</p>`;
  if (typeof openPrintHtml === 'function') {
    openPrintHtml('Письмо на фирменном бланке', `<div class="adm-letter-page">${body}</div>`);
  }
}

function adminDocsLegalPanelHtml() {
  const cards = ADMIN_LEGAL_DOCS.map(d => {
    const pdfHidden=d.htmlOnly||(ADMIN_LEGAL_PDF_SOON&&d.pdfSoon);
    const webHref=d.htmlHref||d.href;
    const webLbl=d.htmlOnly?'Открыть':(d.htmlHref?'На сайте':'Открыть');
    const pdfQuiet = pdfHidden
      ? (d.pdfSoon && !d.htmlOnly ? `<span class="adm-doc-quiet">PDF · скоро</span>` : '')
      : `<a class="linkish adm-doc-quiet" href="${esc(d.href)}" target="_blank" rel="noopener">PDF</a>`;
    const webPrimary = (d.htmlHref || d.htmlOnly || !d.pdfSoon)
      ? `<a class="primary adm-doc-primary" href="${esc(webHref)}" target="_blank" rel="noopener">${webLbl}</a>`
      : '';
    const actions = `${webPrimary || pdfQuiet}${webPrimary && pdfQuiet ? pdfQuiet : ''}`;
    const main = `<span class="adm-doc-badge">${esc(d.n)}</span><h3>${esc(d.title)}</h3><p class="meta">${esc(d.meta)}</p>`;
    return adminDocsCardTop(main, actions || pdfQuiet);
  }).join('');
  return `<div class="adm-docs-panel-intro">
    <p class="cat-panel-hint">Платформа — оферта и ПДн платформы. Заявка на <strong>перевозку</strong> — <a href="legal-transport.html" target="_blank" rel="noopener">legal-transport.html</a> (отдельно от платформы).</p>
    <p class="hint adm-docs-quick-links"><a href="legal.html" target="_blank" rel="noopener">legal.html</a> · <a href="legal-transport.html" target="_blank" rel="noopener">legal-transport.html</a></p>
  </div>
    <div class="adm-docs-card-grid adm-docs-legal-grid">${cards}</div>`;
}

function adminDocsBuhToolbarHtml() {
  const superAll = typeof isSuperAdmin === 'function' && isSuperAdmin();
  const firmFilter = adminDocsFirmFilter || adminDocsDefaultFirmFilter();
  let firmOpts = '';
  if (superAll) {
    const spaces = (state.spaces || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ru'));
    firmOpts = `<select id="adm-docs-firm" aria-label="Фирма">
      <option value="all"${firmFilter === 'all' ? ' selected' : ''}>Все кабинеты (супер-админ)</option>
      ${spaces.map(s => `<option value="${esc(s.id)}"${firmFilter === s.id ? ' selected' : ''}>${esc(s.name || s.id)}</option>`).join('')}
    </select>`;
  }
  return `<div class="adm-docs-toolbar adm-docs-filter-bar">
    ${firmOpts}
    <select id="adm-docs-role" aria-label="Роль в сделке">
      <option value="all"${adminDocsRoleFilter === 'all' ? ' selected' : ''}>Все роли</option>
      <option value="carrier"${adminDocsRoleFilter === 'carrier' ? ' selected' : ''}>Мы перевозчик</option>
      <option value="customer"${adminDocsRoleFilter === 'customer' ? ' selected' : ''}>Мы заказчик</option>
    </select>
    <input type="search" id="adm-docs-search" placeholder="Заказчик, № заявки…" value="${esc(adminDocsSearch)}" />
  </div>`;
}

function adminDocsOrderGroupHtml(o, viewSpaceId) {
  const role = typeof orderDocRoleForSpace === 'function' ? orderDocRoleForSpace(o, viewSpaceId) : null;
  const roleLbl = typeof orderDocRoleLabel === 'function' ? orderDocRoleLabel(role) : '';
  const when = o.vehicleAt ? dayOnly(o.vehicleAt) : dayOnly(o.createdAt);
  const items = typeof adminOrderDocItems === 'function' ? adminOrderDocItems() : [];
  const lines = items.map(it => {
    const st = typeof customerOrderDocStatus === 'function' ? customerOrderDocStatus(it.id, o) : { label: '—', cls: 'draft', available: false };
    const openBtn = st.available
      ? `<button type="button" class="primary adm-doc-open" data-order-id="${esc(o.id)}" data-doc-kind="${esc(it.id)}">Открыть</button>`
      : `<span class="adm-doc-line-wait hint">${esc(st.label)}</span>`;
    return `<div class="adm-order-doc-line">
      <span class="adm-order-doc-line-title">${esc(it.title)} · <span class="doc-status ${esc(st.cls)}">${esc(st.label)}</span></span>
      <span class="adm-order-doc-line-act">${openBtn}</span>
    </div>`;
  }).join('');
  const readyCount = items.filter(it => {
    const st = customerOrderDocStatus(it.id, o);
    return st.available;
  }).length;
  const packBtn = readyCount
    ? `<button type="button" class="primary adm-doc-pack" data-order-id="${esc(o.id)}">Скачать всё (${readyCount})</button>`
    : '';
  return `<article class="adm-order-group adm-order-group-card">
    <div class="adm-order-group-head">
      <h4 class="adm-order-group-title">№${esc(o.sequentialNumber)} · ${esc(o.customer || '—')}</h4>
      ${roleLbl ? `<span class="adm-doc-role-tag">${esc(roleLbl)}</span>` : ''}
    </div>
    <p class="meta adm-order-group-meta">${esc(when || '—')} · ${esc(routeText(o) || '—')}${o.ownCompanyName ? ` · ${esc(o.ownCompanyName)}` : ''}</p>
    <div class="adm-order-doc-lines">${lines}</div>
    ${packBtn ? `<div class="adm-order-pack-row">${packBtn}</div>` : ''}
  </article>`;
}

function adminDocsBuhPanelHtml() {
  const sid = adminDocsSpaceId();
  const superAll = typeof isSuperAdmin === 'function' && isSuperAdmin();
  const firmFilter = adminDocsFirmFilter || adminDocsDefaultFirmFilter();
  const viewSpaceId = superAll && firmFilter !== 'all' ? firmFilter : sid;
  const orders = typeof adminOrdersForDocs === 'function'
    ? adminOrdersForDocs({
      spaceId: sid,
      superAll,
      roleFilter: adminDocsRoleFilter,
      firmFilter,
      search: adminDocsSearch
    })
    : [];
  const scopeHint = superAll && firmFilter === 'all'
    ? '<p class="hint">Супер-админ: сейчас все фирмы. Чтобы видеть только свою — выберите её в списке.</p>'
    : superAll
      ? `<p class="hint">Фирма: ${esc((findSpaceById(firmFilter) || {}).name || firmFilter)}</p>`
      : `<p class="hint">Только документы вашей фирмы${sid ? '' : ' (нет space у учётки)'}</p>`;
  const list = orders.length
    ? `<div class="adm-docs-buh-grid">${orders.slice(0, 40).map(o => adminDocsOrderGroupHtml(o, viewSpaceId)).join('')}</div>`
    : adminDocsEmptyBlock(
      'Нет заявок по фильтру',
      'Создайте заказ в разделе «Рабочий стол логиста» или уточните поиск: заказчик, номер заявки, роль в сделке.',
    );
  const more = orders.length > 40 ? `<p class="hint adm-docs-more-hint">Показаны последние 40 из ${orders.length}. Уточните поиск.</p>` : '';
  const waybillJournal = typeof renderWaybillJournalHtml === 'function'
    ? renderWaybillJournalHtml(viewSpaceId || sid)
    : '';
  const fleetCrewJournal = typeof renderFleetCrewJournalHtml === 'function'
    ? renderFleetCrewJournalHtml(viewSpaceId || sid)
    : '';
  const complianceJournals = typeof renderComplianceJournalsHtml === 'function'
    ? renderComplianceJournalsHtml(viewSpaceId || sid)
    : '';
  return `${adminDocsBuhToolbarHtml()}
    <div class="adm-docs-panel-intro">${scopeHint}
    <p class="cat-panel-hint">Счета, договоры и акты по заявкам. Фильтр «Мы заказчик» — биржа и субподряд; «Мы перевозчик» — свой парк.</p></div>
    ${waybillJournal}
    ${complianceJournals}
    ${fleetCrewJournal}
    ${list}${more}`;
}
