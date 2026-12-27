/* Окно «Добавить документ»: камера, выбор файла, drag&drop, загрузка. */
function docIntakeCloseUpload() {
  const ov = document.getElementById('doc-intake-upload');
  if (ov) ov.remove();
}

function docIntakeOpenUpload() {
  if (!docIntakeSpaceId()) {
    docIntakeState.error = 'Не выбран кабинет — выберите фирму в фильтре.';
    docIntakeRenderHome();
    return;
  }
  docIntakeCloseUpload();
  docIntakeEnsureStyles();
  const rec = docIntakeState.recognition || { configured: false, provider: 'none' };
  const flash = docIntakeState.flash || { configured: false };
  const note = rec.configured
    ? `Распознавание: ${docIntakeProviderLabel(rec)}. ` + (flash.configured ? 'DeepSeek-проверка: включена.' : 'DeepSeek-проверка: нет ключа — поля пойдут без проверки.')
    : 'Распознавание не настроено — файл сохранится, поля заявки/чека можно заполнить вручную.';
  const ov = document.createElement('div');
  ov.className = 'di-overlay';
  ov.id = 'doc-intake-upload';
  ov.innerHTML = `<div class="di-dialog" role="dialog" aria-modal="true" aria-labelledby="di-upload-title">
    <h2 id="di-upload-title">Добавить документ</h2>
    <p class="hint">Сфотографируйте документ на телефон или выберите файл. Можно сразу несколько: фото, PDF, Word.</p>
    <div class="di-drop" id="di-drop">
      <div class="di-drop-btns">
        <button type="button" class="primary" data-di-camera>Сфотографировать</button>
        <button type="button" class="secondary" data-di-pick>Выбрать файл</button>
      </div>
      <p class="hint" style="margin:10px 0 0">На компьютере файл можно перетащить в это поле.</p>
      <input type="file" accept="image/*" capture="environment" data-di-camera-input hidden>
      <input type="file" accept="image/*,application/pdf,.doc,.docx" multiple data-di-file-input hidden>
    </div>
    <p class="hint">${esc(note)}</p>
    <p class="di-msg error" data-di-err></p>
    <div class="di-foot"><button type="button" class="secondary" data-di-close>Закрыть</button></div>
  </div>`;
  document.body.appendChild(ov);
  const drop = ov.querySelector('#di-drop');
  const camInput = ov.querySelector('[data-di-camera-input]');
  const fileInput = ov.querySelector('[data-di-file-input]');
  const errEl = ov.querySelector('[data-di-err]');
  const cameraBtn = ov.querySelector('[data-di-camera]');
  const pickBtn = ov.querySelector('[data-di-pick]');
  const closeBtn = ov.querySelector('[data-di-close]');
  const showErr = (msg) => { if (errEl) errEl.textContent = msg || ''; };
  if (cameraBtn) cameraBtn.addEventListener('click', () => { if (camInput) camInput.click(); });
  if (pickBtn) pickBtn.addEventListener('click', () => { if (fileInput) fileInput.click(); });
  if (camInput) camInput.addEventListener('change', () => {
    if (!camInput.files || !camInput.files.length) return;
    docIntakeUploadFiles(camInput.files);
  });
  if (fileInput) fileInput.addEventListener('change', () => {
    if (!fileInput.files || !fileInput.files.length) return;
    docIntakeUploadFiles(fileInput.files);
  });
  if (closeBtn) closeBtn.addEventListener('click', docIntakeCloseUpload);
  ov.addEventListener('click', (e) => { if (e.target === ov) docIntakeCloseUpload(); });
  if (drop) {
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.add('di-over');
    }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.remove('di-over');
    }));
    drop.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) docIntakeUploadFiles(files);
    });
  }
}

async function docIntakeUploadFiles(files) {
  const list = Array.from(files || []).filter(Boolean);
  if (!list.length) return;
  docIntakeCloseUpload();
  const errors = [];
  const saved = [];
  for (let i = 0; i < list.length; i++) {
    const file = list[i];
    docIntakeState.uploading = { name: file.name || 'файл', index: i + 1, total: list.length };
    docIntakeRenderHome();
    try {
      const upload = await docIntakeReadUpload(file);
      const data = await docIntakeUpload(upload);
      if (data && data.item) saved.push(data.item);
    } catch (err) {
      errors.push(`${file.name || 'файл'}: ${err && err.message ? err.message : 'ошибка загрузки'}`);
    }
  }
  docIntakeState.uploading = null;
  await docIntakeRefresh();
  if (errors.length) {
    docIntakeState.error = errors.join('; ');
    docIntakeRenderHome();
  }
  if (saved.length) {
    const last = saved[saved.length - 1];
    if (typeof docIntakeOpenDraft === 'function') docIntakeOpenDraft(last);
  }
}
