/* Функции из operator-letters.js (operatorLetterPrintCss, operatorLetterPrintShell, renderOperatorLetterPrintHtml, openOperatorLetterPrintDocument …) — перенесено без изменений, фаза 7.4. Грузится ДО operator-letters.js. */

function operatorLetterPrintCss() {
  return `@page{size:A4;margin:18mm 20mm 22mm 25mm}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.45;color:#111;background:#fff}
.letter-page{position:relative;min-height:255mm}
.letterhead{display:grid;grid-template-columns:72px 1fr;gap:14px 16px;align-items:start;padding-bottom:10px;border-bottom:2.5px solid #1e5aa8;margin-bottom:18px}
.letterhead__logo{width:68px;height:auto}
.letterhead__brand{font-family:Inter,Arial,sans-serif}
.letterhead__name{font-size:15pt;font-weight:700;letter-spacing:.04em;color:#1e5aa8;margin:0 0 2px}
.letterhead__full{font-size:8.5pt;color:#334155;margin:0 0 6px}
.letterhead__req{font-size:8.5pt;color:#475569;margin:0;line-height:1.35}
.letterhead__contacts{font-size:8.5pt;color:#475569;margin:4px 0 0}
.meta-row{display:flex;justify-content:flex-end;margin:0 0 22px}
.meta-row__out{text-align:right;font-size:11pt}
.recipient-block{margin:0 0 18px;font-size:12pt}
.recipient-block p{margin:0 0 4px}
.subject{text-align:center;font-weight:700;margin:0 0 16px;font-size:12pt}
.body-text p{margin:0 0 10px;text-align:justify;text-indent:1.25cm}
.body-text p.no-indent{text-indent:0}
.closing{margin-top:22px}
.closing__respect{margin:0 0 28px;text-indent:1.25cm}
.signature{display:grid;grid-template-columns:1fr 120px 1fr;align-items:end;gap:8px;margin-top:8px;font-size:11pt}
.signature__role{margin:0}
.signature__line{border-bottom:1px solid #111;height:1px}
.signature__marks{position:relative;height:56px;grid-column:2}
.signature__marks--scan{height:24mm;width:58mm;margin:0 auto}
.signature__stamp{position:absolute;right:0;bottom:0;width:38mm;height:38mm;object-fit:contain;opacity:.9;mix-blend-mode:multiply;filter:contrast(1.06) saturate(.92);transform:rotate(-7deg);transform-origin:70% 80%}
.signature__sig{position:absolute;right:26mm;bottom:1.5mm;width:44mm;max-height:14mm;object-fit:contain;object-position:left bottom;opacity:.93;mix-blend-mode:multiply;filter:contrast(1.08);transform:rotate(-2deg);transform-origin:left bottom}
.signature__name{margin:0;text-align:right}
.letter-footer{margin-top:28px;padding-top:6px;border-top:1px solid #cbd5e1;font-family:Inter,Arial,sans-serif;font-size:7.5pt;color:#64748b;text-align:center}
.print-toolbar{display:flex;gap:8px;margin:0 0 16px;position:sticky;top:0;background:#fff;padding:10px 0;z-index:2;font-family:Inter,Arial,sans-serif}
.print-toolbar button{border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer;font-size:14px;background:#1e5aa8;color:#fff}
.print-toolbar button.secondary{background:#f1f5f9;color:#111}
@media screen{
  body{background:#e8edf3;padding:24px 16px 48px}
  .letter-sheet{max-width:210mm;margin:0 auto;padding:18mm 20mm 22mm 25mm;background:#fff;box-shadow:0 4px 24px rgba(0,0,0,.12)}
}
@media print{
  .print-toolbar{display:none!important}
  body{background:#fff;padding:0}
  .letter-sheet{padding:0;box-shadow:none;max-width:none}
}`;
}

function operatorLetterPrintShell(title, articleHtml, printLabel) {
  const toolbar = typeof printWindowToolbarHtml === 'function'
    ? printWindowToolbarHtml(printLabel || 'Печать')
    : '';
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8" />
<title>${esc(title)}</title>
<style>${operatorLetterPrintCss()}</style></head><body>
<div class="letter-sheet">
  ${toolbar}
  ${articleHtml}
</div>
</body></html>`;
}

function renderOperatorLetterPrintHtml(templateId, body, opts) {
  const p = ARMADA_PLATFORM_PARTY;
  const filled = fillOperatorLetterBody(body, templateId, opts);
  const inner = operatorLetterBodyToPrintHtml(filled, { signed: !!(opts && opts.signed) });
  return `<article class="letter-page">
    ${platformLetterheadPrintHtml()}
    ${inner}
    <footer class="letter-footer">ООО «АРМАДА» · ИНН ${esc(p.inn)} · ${esc(p.site)}</footer>
  </article>`;
}

function openOperatorLetterPrintDocument(templateId, body, opts) {
  const title = (operatorLetterMeta(templateId) || {}).title || 'Письмо оператору';
  const html = renderOperatorLetterPrintHtml(templateId, body, opts);
  const shell = operatorLetterPrintShell(title, html, 'Печать');
  if (typeof openPrintDocumentHtml === 'function') {
    openPrintDocumentHtml(shell);
    return;
  }
  const w = window.open('', '_blank');
  if (!w) {
    alert('Разрешите всплывающие окна, чтобы печатать документ');
    return;
  }
  w.document.open();
  w.document.write(shell);
  w.document.close();
  if (typeof wirePrintWindowControls === 'function') wirePrintWindowControls(w);
}

function openOperatorLetterSignedPdfDocument(templateId, body, opts) {
  const title = ((operatorLetterMeta(templateId) || {}).title || 'Письмо оператору') + ' · PDF';
  const html = renderOperatorLetterPrintHtml(templateId, body, Object.assign({}, opts || {}, { signed: true }));
  const shell = operatorLetterPrintShell(title, html, 'Сохранить PDF');
  if (typeof openPrintDocumentHtml === 'function') {
    openPrintDocumentHtml(shell);
    return;
  }
  const w = window.open('', '_blank');
  if (!w) {
    alert('Разрешите всплывающие окна');
    return;
  }
  w.document.open();
  w.document.write(shell);
  w.document.close();
  if (typeof wirePrintWindowControls === 'function') wirePrintWindowControls(w);
}


function openOperatorLetterPrint(templateId) {
  ensureOperatorLetterOutNo(templateId);
  const body = getOperatorLetterBody(templateId);
  openOperatorLetterPrintDocument(templateId, body, { assign: true });
}

function openOperatorLetterSignedPdf(templateId) {
  ensureOperatorLetterOutNo(templateId);
  const body = getOperatorLetterBody(templateId);
  openOperatorLetterSignedPdfDocument(templateId, body, { assign: true });
}

function applyOperatorLettersPlatform(platform) {
  if (!platform || typeof platform !== 'object') return;
  operatorLetterPlatformRoot();
  if (platform._outgoing && typeof platform._outgoing === 'object') {
    operatorOutgoingRegistry();
    state.docTemplates.platform._outgoing = Object.assign(
      { nextSeq: 1, byId: {} },
      state.docTemplates.platform._outgoing,
      structuredClone(platform._outgoing)
    );
  }
  Object.keys(platform).forEach(id => {
    if (id === '_outgoing') return;
    const rec = platform[id];
    if (!rec || typeof rec !== 'object' || !rec.body) return;
    state.docTemplates.platform[id] = { body: String(rec.body), updatedAt: rec.updatedAt || null };
  });
}
