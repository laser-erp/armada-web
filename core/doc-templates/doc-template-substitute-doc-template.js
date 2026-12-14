/* Функции из doc-templates.js (substituteDocTemplate, clientLetterheadHtml, armadaServiceFooterHtml, renderDocTemplateTextToHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО doc-templates.js. */

function substituteDocTemplate(body, ctx) {
  let out = String(body || '');
  const map = ctx && typeof ctx === 'object' ? ctx : {};
  Object.keys(map).forEach(k => {
    out = out.split(k).join(String(map[k] != null ? map[k] : ''));
  });
  return out;
}

/** Фирменный бланк кабинета (логотип space + реквизиты «нашей фирмы»). */
function clientLetterheadHtml(co, sp) {
  const p = typeof resolveParty === 'function'
    ? resolveParty(co && co.id, co && co.name, sp && sp.id || (co && co.spaceId))
    : { name: (co && co.name) || (sp && sp.name) || '—', inn: '', kpp: '', ogrn: '', address: '', phone: '', email: '' };
  const req = [
    p.address ? esc(p.address) : '',
    p.inn ? `ИНН ${esc(p.inn)}` : '',
    p.kpp ? `КПП ${esc(p.kpp)}` : '',
    p.ogrn ? `ОГРН ${esc(p.ogrn)}` : ''
  ].filter(Boolean).join(' · ');
  const logo = (sp && sp.portalLogo) ? esc(sp.portalLogo) : '';
  const contacts = [
    p.phone ? esc(typeof formatPhone === 'function' ? formatPhone(p.phone) : p.phone) : '',
    p.email ? esc(p.email) : ''
  ].filter(Boolean).join(' · ');
  return `<header class="adm-letterhead">
    ${logo ? `<img class="adm-letterhead__logo" src="${logo}" alt="" width="68" height="68" />` : '<div class="adm-letterhead__logo adm-letterhead__logo--ph" aria-hidden="true"></div>'}
    <div class="adm-letterhead__brand">
      <p class="adm-letterhead__name">${esc(p.name)}</p>
      ${req ? `<p class="adm-letterhead__req">${req}</p>` : ''}
      ${contacts ? `<p class="adm-letterhead__contacts">${contacts}</p>` : ''}
    </div>
  </header>`;
}

function armadaServiceFooterHtml() {
  return '<footer class="adm-tpl-foot adm-tpl-foot--service">Сформировано в сервисе Армада</footer>';
}

function renderDocTemplateTextToHtml(text) {
  const paras = String(text || '').split(/\n\n+/).map(p => p.trim()).filter(Boolean);
  if (!paras.length) return '<p class="no-indent">—</p>';
  return paras.map(p => {
    const lines = p.split('\n').map(l => esc(l)).join('<br/>');
    const isTitle = /^[A-ZА-ЯЁ0-9][^a-zа-яё]{8,}$/.test(p.replace(/\s/g, '')) || /^ДОГОВОР|^АКТ|^ЗАЯВКА|^Исх\./i.test(p);
    if (isTitle) return `<p class="doc-subject">${lines}</p>`;
    return `<p>${lines}</p>`;
  }).join('\n');
}

function docTemplateLetterheadHtml(spaceId) {
  const co = typeof ownCompanyForSpaceId === 'function' && spaceId
    ? ownCompanyForSpaceId(spaceId)
    : (typeof ownCompanyForAdminId === 'function' && currentAdmin
      ? ownCompanyForAdminId(currentAdmin.id)
      : (typeof currentOwnCompany === 'function' ? currentOwnCompany() : null));
  const sp = spaceId ? findSpaceById(spaceId) : null;
  return clientLetterheadHtml(co, sp);
}

function renderDocTemplatePreviewHtml(templateId, body, order, spaceId) {
  if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(templateId)) {
    return typeof renderOperatorLetterPreviewHtml === 'function'
      ? renderOperatorLetterPreviewHtml(templateId, body)
      : '';
  }
  if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(templateId)) {
    return typeof renderSignOperatorLetterPreviewHtml === 'function'
      ? renderSignOperatorLetterPreviewHtml(spaceId, templateId, body)
      : '';
  }
  const ctx = buildDocTemplateContext(order, spaceId);
  const filled = substituteDocTemplate(body, ctx);
  const inner = renderDocTemplateTextToHtml(filled);
  const meta = DOC_TEMPLATE_CATALOG.find(t => t.id === templateId)
    || (typeof signOperatorLetterMeta === 'function' ? signOperatorLetterMeta(templateId) : null);
  return `<article class="adm-letter-page adm-tpl-preview">
    ${docTemplateLetterheadHtml(spaceId)}
    ${meta ? `<p class="adm-tpl-cat">${esc(meta.title)} · пример подстановки</p>` : ''}
    <div class="adm-tpl-body">${inner}</div>
    ${typeof armadaServiceFooterHtml === 'function' ? armadaServiceFooterHtml() : ''}
  </article>`;
}

function hasCustomDocTemplate(spaceId, templateId) {
  if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(templateId)) {
    return typeof hasCustomSignOperatorLetter === 'function' && hasCustomSignOperatorLetter(spaceId, templateId);
  }
  if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(templateId)) {
    return typeof hasCustomOperatorLetter === 'function' && hasCustomOperatorLetter(templateId);
  }
  const rec = getDocTemplateRecord(spaceId, templateId);
  return !!(rec && rec.body);
}

function buildOrderDocFromTemplate(kind, o, spaceId) {
  const sid = spaceId || o.spaceId || o.partnerSpaceId;
  if (!sid || !hasCustomDocTemplate(sid, kind)) return null;
  const body = getDocTemplateBody(sid, kind);
  const html = renderDocTemplatePreviewHtml(kind, body, o, sid);
  return html.replace(/class="adm-letter-page adm-tpl-preview"/, 'class="adm-letter-page"');
}

function docTemplatesSnapshotSlice() {
  docTemplatesRoot();
  const out = { spaces: structuredClone(state.docTemplates.spaces) };
  if (state.docTemplates.platform && typeof state.docTemplates.platform === 'object') {
    out.platform = structuredClone(state.docTemplates.platform);
  }
  return out;
}

function applyDocTemplatesPayload(slice) {
  if (!slice || typeof slice !== 'object') return;
  docTemplatesRoot();
  if (slice.spaces && typeof slice.spaces === 'object') state.docTemplates.spaces = slice.spaces;
  if (slice.platform && typeof slice.platform === 'object') {
    if (typeof applyOperatorLettersPlatform === 'function') applyOperatorLettersPlatform(slice.platform);
    else state.docTemplates.platform = slice.platform;
  }
}

function openDocTemplatePrint(templateId, spaceId, order) {
  const body = getDocTemplateBody(spaceId, templateId);
  const html = renderDocTemplatePreviewHtml(templateId, body, order, spaceId);
  const title = (DOC_TEMPLATE_CATALOG.find(t => t.id === templateId) || {}).title || 'Документ';
  if (typeof openPrintHtml === 'function') {
    openPrintHtml(title, html);
  }
}
