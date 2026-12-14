/* Функции из operator-letters.js (setOperatorLetterBody, hasCustomOperatorLetter, canEditOperatorLetters, operatorLetterContext …) — перенесено без изменений, фаза 7.4. Грузится ДО operator-letters.js. */

function setOperatorLetterBody(templateId, body) {
  if (!templateId) return false;
  operatorLetterPlatformRoot();
  state.docTemplates.platform[templateId] = {
    body: String(body || ''),
    updatedAt: new Date().toISOString()
  };
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('operator-letter');
  return true;
}

function hasCustomOperatorLetter(templateId) {
  const platform = operatorLetterPlatformRoot();
  const rec = platform[templateId];
  return !!(rec && rec.body);
}

function canEditOperatorLetters() {
  return typeof isSuperAdmin === 'function' && isSuperAdmin();
}

function operatorLetterContext(templateId, opts) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const issued = options.assign ? ensureOperatorLetterOutNo(templateId) : peekOperatorLetterOutNo(templateId);
  const outNo = issued && issued.seq != null ? String(issued.seq) : '—';
  const outDate = operatorLetterOutDateRu(issued && (issued.date || issued.issuedAt));
  const todayFormal = operatorLetterOutDateRu(new Date().toISOString());
  return {
    '{{today}}': todayFormal,
    '{{letter.outNo}}': outNo,
    '{{letter.outDate}}': outDate
  };
}

function fillOperatorLetterBody(body, templateId, opts) {
  const ctx = operatorLetterContext(templateId, opts);
  let out = typeof substituteDocTemplate === 'function'
    ? substituteDocTemplate(body, ctx)
    : String(body || '');
  if (ctx['{{letter.outNo}}'] && ctx['{{letter.outNo}}'] !== '—') {
    out = out.replace(/(Исх\.\s*№\s*)_+(?=\s+от)/i, `$1${ctx['{{letter.outNo}}']}`);
    out = out.replace(/(Исх\.\s*№\s*)\{\{letter\.outNo\}\}/i, `$1${ctx['{{letter.outNo}}']}`);
  }
  if (ctx['{{letter.outDate}}'] && ctx['{{letter.outDate}}'] !== '—') {
    out = out.replace(/(от\s+)\{\{today\}\}/i, `$1${ctx['{{letter.outDate}}']}`);
    out = out.replace(/(от\s+)__+[^\n]*/i, `от ${ctx['{{letter.outDate}}']}`);
    out = out.replace(/(от\s+)\d{1,2}\.\d{1,2}\.\d{4}/i, `от ${ctx['{{letter.outDate}}']}`);
  }
  return out;
}

function platformArmadaLetterheadHtml() {
  const p = ARMADA_PLATFORM_PARTY;
  const req = [
    esc(p.address),
    `ИНН ${esc(p.inn)}`,
    p.kpp ? `КПП ${esc(p.kpp)}` : '',
    p.ogrn ? `ОГРН ${esc(p.ogrn)}` : ''
  ].filter(Boolean).join(' · ');
  return `<header class="adm-letterhead adm-letterhead--platform">
    <span class="adm-letterhead__logo armada-wordmark-icon" style="width:52px;height:52px;border-radius:12px"><img src="/brand/armada-mark.svg" alt="" width="28" height="28" /></span>
    <div class="adm-letterhead__brand">
      <p class="adm-letterhead__name">${esc(p.brand)}</p>
      <p class="adm-letterhead__req">${req}</p>
      <p class="adm-letterhead__contacts">тел.: ${esc(p.phone)} · ${esc(p.email)} · ${esc(p.site)}</p>
    </div>
  </header>`;
}

function renderOperatorLetterPreviewHtml(templateId, body, opts) {
  const meta = operatorLetterMeta(templateId);
  const filled = fillOperatorLetterBody(body, templateId, opts);
  const inner = typeof renderDocTemplateTextToHtml === 'function'
    ? renderDocTemplateTextToHtml(filled)
    : `<p>${esc(filled)}</p>`;
  const outHint = !operatorLetterOutRecord(templateId) && !(opts && opts.assign)
    ? '<p class="hint adm-operator-out-hint">Номер и дата исходящего присваиваются автоматически при первой печати.</p>'
    : '';
  return `<article class="adm-letter-page adm-tpl-preview adm-operator-letter">
    ${platformArmadaLetterheadHtml()}
    ${meta ? `<p class="adm-tpl-cat">Письмо оператору · ${esc(meta.title)}</p>` : ''}
    ${outHint}
    <div class="adm-tpl-body adm-operator-letter-body">${inner}</div>
    <footer class="adm-tpl-foot">ООО «АРМАДА» · ИНН ${esc(ARMADA_PLATFORM_PARTY.inn)} · ${esc(ARMADA_PLATFORM_PARTY.site)}</footer>
  </article>`;
}

function platformLetterheadPrintHtml() {
  const p = ARMADA_PLATFORM_PARTY;
  const origin = typeof location !== 'undefined' && location.origin ? location.origin : '';
  const logo = origin ? `${origin}/brand/armada-mark.svg` : '/brand/armada-mark.svg';
  return `<header class="letterhead">
    <img class="letterhead__logo" src="${logo}" alt="АРМАДА" width="68" height="68" />
    <div class="letterhead__brand">
      <p class="letterhead__name">${esc(p.brand)}</p>
      <p class="letterhead__full">${esc(p.full)}</p>
      <p class="letterhead__req">${esc(p.address)}<br />
        ИНН ${esc(p.inn)} · КПП ${esc(p.kpp)} · ОГРН ${esc(p.ogrn)}</p>
      <p class="letterhead__contacts">тел.: ${esc(p.phone)} · e-mail: ${esc(p.email)} · ${esc(p.site)}</p>
    </div>
  </header>`;
}

function operatorLetterParaHtml(text, className) {
  const cls = className ? ` class="${className}"` : '';
  return `<p${cls}>${esc(text).replace(/\n/g, '<br/>')}</p>`;
}

function operatorLetterBodyToPrintHtml(filled, opts) {
  const paras = String(filled || '').split(/\n\n+/).map(p => p.trim()).filter(Boolean);
  if (!paras.length) return '<div class="body-text"><p class="no-indent">—</p></div>';

  let i = 0;
  let parts = '';

  if (/^Исх\./i.test(paras[0])) {
    parts += `<div class="meta-row"><div class="meta-row__out">${esc(paras[0]).replace(/\n/g, '<br/>')}</div></div>`;
    i = 1;
  }

  const recipient = [];
  while (i < paras.length && !/^О .+/i.test(paras[i]) && !/^Уважаем/i.test(paras[i])) {
    recipient.push(paras[i]);
    i += 1;
  }
  if (recipient.length) {
    parts += `<div class="recipient-block">${recipient.map(p => operatorLetterParaHtml(p)).join('')}</div>`;
  }

  if (i < paras.length && /^О .+/i.test(paras[i])) {
    parts += `<p class="subject">${esc(paras[i])}</p>`;
    i += 1;
  }

  const bodyParas = [];
  const closingParas = [];
  for (; i < paras.length; i += 1) {
    if (/^С уважением/i.test(paras[i])) {
      closingParas.push(paras[i]);
      i += 1;
      while (i < paras.length) {
        closingParas.push(paras[i]);
        i += 1;
      }
      break;
    }
    bodyParas.push(paras[i]);
  }

  if (bodyParas.length) {
    parts += '<div class="body-text">';
    bodyParas.forEach(p => {
      const noIndent = /^Контактное/i.test(p) || /^Уважаем/i.test(p);
      parts += operatorLetterParaHtml(p, noIndent ? 'no-indent' : '');
    });
    parts += '</div>';
  }

  if (closingParas.length) {
    const tail = closingParas.slice(1);
    const sigName = tail.length ? tail[0] : '';
    const sigRole = tail.slice(1);
    const marksHtml = typeof operatorLetterSignMarksHtml === 'function'
      ? operatorLetterSignMarksHtml(opts && opts.signed ? 'scan' : 'blank')
      : '<div class="signature__line"></div>';
    parts += `<div class="closing">
      <p class="closing__respect">${esc(closingParas[0])}</p>
      <div class="signature">
        <p class="signature__role">${sigRole.map(l => esc(l)).join('<br/>')}</p>
        ${marksHtml}
        <p class="signature__name">${esc(sigName)}</p>
      </div>
    </div>`;
  }

  return parts;
}

function operatorLetterSignMarksHtml(mode) {
  if (mode !== 'scan') return '<div class="signature__line"></div>';
  const assets = typeof currentAdminDocAssets === 'function'
    ? currentAdminDocAssets({ platformStamp: true, platformSignature: true })
    : { stamp: null, signature: null };
  const stamp = assets && assets.stamp;
  const signature = assets && assets.signature;
  if (!stamp && !signature) return '<div class="signature__line"></div>';
  let html = '<div class="signature__marks signature__marks--scan">';
  if (signature) html += `<img class="signature__sig" src="${esc(signature)}" alt="Подпись" />`;
  if (stamp) html += `<img class="signature__stamp" src="${esc(stamp)}" alt="Печать" />`;
  html += '</div>';
  return html;
}
