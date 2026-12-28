/* Фото/файл загруженного документа в черновике приёма: превью, открытие, текст. */
let docIntakeDraftPhoto = { itemId: '', url: '', blob: null, token: 0 };
const DI_PHOTO_TEXT_RE = /\.(txt|eml|md|csv|log|json)$/i;

function docIntakeDraftPhotoEnsureStyles() {
  if (document.getElementById('doc-intake-photo-style')) return;
  const st = document.createElement('style');
  st.id = 'doc-intake-photo-style';
  st.textContent = `
.di-photo{margin-top:10px;border:1px solid var(--border,#E4E2DD);background:var(--field,#F2F2F0);border-radius:10px;padding:9px 10px}
.di-photo-head{display:flex;gap:8px;align-items:baseline;justify-content:space-between;flex-wrap:wrap}
.di-photo-head b{font-size:13px}
.di-photo-head .hint{font-size:11px;color:var(--muted,#555F70);word-break:break-word}
.di-photo-box{margin-top:6px;display:flex;justify-content:center;background:var(--surface,#fff);border-radius:8px;overflow:hidden;min-height:80px;align-items:center}
.di-photo-img{display:block;max-width:100%;max-height:260px;cursor:zoom-in;object-fit:contain}
.di-photo-box .hint{padding:12px;font-size:12px;color:var(--muted,#555F70);text-align:center}
.di-photo-text{margin:0;padding:8px;width:100%;max-height:180px;overflow:auto;white-space:pre-wrap;font-size:12px;line-height:1.45;box-sizing:border-box;text-align:left}
.di-photo-actions{margin-top:8px;display:flex;gap:6px}
.di-photo-actions button{width:auto;min-height:34px;padding:0 10px;font-size:12px}
.di-photo-fulltext{max-height:60vh;white-space:pre-wrap}
@media(max-width:520px){.di-photo-img{max-height:220px}.di-photo-actions button{flex:1;min-height:42px}}
`;
  document.head.appendChild(st);
}

function docIntakeDraftPhotoIsText(item) {
  const mime = String(item && item.mime || '').toLowerCase();
  if (mime.startsWith('text/')) return true;
  return DI_PHOTO_TEXT_RE.test(String(item && item.fileName || ''));
}

function docIntakeDraftPhotoIsImage(item) {
  if (docIntakeDraftPhotoIsText(item)) return false;
  const mime = String(item && item.mime || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(String(item && item.fileName || ''));
}

/** Текст из байтов: строгий UTF-8, при битых байтах — windows-1251. */
function docIntakeDecodeText(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(u8), encoding: 'utf-8' };
  } catch (_) {
    try {
      return { text: new TextDecoder('windows-1251').decode(u8), encoding: 'windows-1251' };
    } catch (__) {
      return { text: new TextDecoder('utf-8').decode(u8), encoding: 'utf-8' };
    }
  }
}

function docIntakeDraftPhotoRevoke() {
  const token = docIntakeDraftPhoto.token + 1;
  if (docIntakeDraftPhoto.url) { try { URL.revokeObjectURL(docIntakeDraftPhoto.url); } catch (_) {} }
  const modal = document.getElementById('doc-intake-text-view');
  if (modal) modal.remove();
  docIntakeDraftPhoto = { itemId: '', url: '', blob: null, token };
}

function docIntakeDraftPhotoOpenText(item, text, encoding) {
  const old = document.getElementById('doc-intake-text-view');
  if (old) old.remove();
  const ov = document.createElement('div');
  ov.className = 'di-overlay';
  ov.id = 'doc-intake-text-view';
  ov.innerHTML = `<div class="di-dialog" role="dialog" aria-modal="true" aria-label="Текст документа">
    <h2>Текст документа</h2>
    <p class="hint">${esc(item.fileName || 'файл')} · кодировка ${esc(encoding || 'utf-8')}</p>
    <pre class="di-text-preview di-photo-fulltext">${esc(String(text || ''))}</pre>
    <div class="di-foot"><button type="button" class="secondary" data-di-text-close>Закрыть</button></div>
  </div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.querySelector('[data-di-text-close]').addEventListener('click', close);
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
}

async function docIntakeDraftPhotoOpen(item) {
  try {
    let blob = docIntakeDraftPhoto.itemId === item.id ? docIntakeDraftPhoto.blob : null;
    if (!blob) blob = await docIntakeFileBlob(item);
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = item.fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 60000);
  } catch (err) {
    const box = document.querySelector('[data-di-photo-box]');
    if (box) box.innerHTML = '<span class="hint">Не удалось открыть файл.</span>';
  }
}

async function docIntakeDraftPhotoReadText(item) {
  let blob = docIntakeDraftPhoto.itemId === item.id ? docIntakeDraftPhoto.blob : null;
  if (!blob) blob = await docIntakeFileBlob(item);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return docIntakeDecodeText(bytes);
}

async function docIntakeDraftPhotoOpenTextItem(item) {
  try {
    const decoded = await docIntakeDraftPhotoReadText(item);
    docIntakeDraftPhotoOpenText(item, decoded.text, decoded.encoding);
  } catch (err) {
    docIntakeDraftPhotoOpenText(item, 'Не удалось открыть файл.', '');
  }
}

async function docIntakeDraftPhotoMount(item, overlay) {
  if (!overlay || !item || !item.id) return;
  docIntakeDraftPhotoEnsureStyles();
  const old = overlay.querySelector('[data-di-photo]');
  if (old) old.remove();
  docIntakeDraftPhotoRevoke();
  const token = docIntakeDraftPhoto.token;
  const isText = docIntakeDraftPhotoIsText(item);
  const isImage = docIntakeDraftPhotoIsImage(item);
  const wrap = document.createElement('div');
  wrap.className = 'di-photo';
  wrap.setAttribute('data-di-photo', '');
  wrap.innerHTML = `<div class="di-photo-head"><b>${isImage ? 'Фото документа' : 'Файл документа'}</b>
      <span class="hint">${esc(item.fileName || 'файл')}</span></div>
    <div class="di-photo-box" data-di-photo-box><span class="hint">Загрузка…</span></div>
    <div class="di-photo-actions"><button type="button" class="secondary" data-di-photo-open>${isText ? 'Открыть текст' : (isImage ? 'Открыть фото' : 'Открыть файл')}</button></div>`;
  const anchor = overlay.querySelector('.di-kind-row') || overlay.querySelector('.di-fields');
  if (anchor) anchor.parentNode.insertBefore(wrap, anchor);
  else { const dlg = overlay.querySelector('.di-dialog'); if (dlg) dlg.appendChild(wrap); }
  const box = wrap.querySelector('[data-di-photo-box]');
  const btn = wrap.querySelector('[data-di-photo-open]');
  if (typeof docIntakeFileBlob !== 'function') {
    box.innerHTML = '<span class="hint">Файл недоступен.</span>';
    return;
  }
  try {
    const blob = await docIntakeFileBlob(item);
    if (token !== docIntakeDraftPhoto.token) return;
    docIntakeDraftPhoto.itemId = item.id;
    docIntakeDraftPhoto.blob = blob;
    if (isText) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (token !== docIntakeDraftPhoto.token) return;
      const decoded = docIntakeDecodeText(bytes);
      const text = String(decoded.text || '');
      const preview = text.length > 1600 ? `${text.slice(0, 1600)}…` : text;
      box.innerHTML = `<pre class="di-photo-text" data-di-photo-text>${esc(preview)}</pre>`;
      btn.addEventListener('click', () => docIntakeDraftPhotoOpenText(item, text, decoded.encoding));
      return;
    }
    const url = URL.createObjectURL(blob);
    docIntakeDraftPhoto.url = url;
    if (isImage) {
      box.innerHTML = `<img class="di-photo-img" data-di-photo-img alt="${esc(item.fileName || 'фото документа')}" src="${url}">`;
      box.querySelector('[data-di-photo-img]').addEventListener('click', () => docIntakeDraftPhotoOpen(item));
    } else {
      box.innerHTML = '<span class="hint">Предпросмотр недоступен — откройте файл.</span>';
    }
    btn.addEventListener('click', () => docIntakeDraftPhotoOpen(item));
  } catch (err) {
    if (token === docIntakeDraftPhoto.token) box.innerHTML = '<span class="hint">Не удалось загрузить файл.</span>';
  }
}

// Кнопка «Файл» в списке: текстовые документы показываем читаемым текстом, а не сырым файлом.
(function docIntakeWrapOpenFileForText() {
  if (typeof docIntakeOpenFile !== 'function' || docIntakeOpenFile.__diPhotoTextWrapped) return;
  const prev = docIntakeOpenFile;
  const wrapped = function (item) {
    if (item && docIntakeDraftPhotoIsText(item)) return docIntakeDraftPhotoOpenTextItem(item);
    return prev(item);
  };
  wrapped.__diPhotoTextWrapped = true;
  docIntakeOpenFile = wrapped;
})();
