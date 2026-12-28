/* Раздел «Документы» → «Приём документов»: кнопка, недавние загрузки, файл. */
let docIntakeState = {
  items: [], loading: false, loaded: false, error: '', uploading: null,
  kinds: [], fieldLabels: {}, kindFields: {}, recognition: { configured: false, provider: 'none' },
  flash: { configured: false, model: '' }, learn: { examples: 0, stats: { total: 0, byField: {} } },
  lastFetch: 0, draftId: '',
};

function docIntakeStatusLabel(status) {
  return { uploaded: 'Загружен', recognized: 'Распознан', review: 'Проверить', draft: 'Черновик', linked: 'Привязан', error: 'Ошибка' }[status] || status || '';
}

function docIntakeProviderLabel(rec) {
  const provider = rec && rec.provider;
  if (provider === 'yandex') return 'Яндекс OCR';
  if (provider === 'deepseek') return 'DeepSeek vision';
  if (provider === 'local') return 'текст из файла';
  if (provider === 'mail') return 'текст письма';
  return 'не настроено';
}

function docIntakeWhen(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function docIntakeSummary(item) {
  const f = item.fields || {};
  if (f.customer) return f.customer;
  if (f.name) return f.name;
  if (f.sum != null && f.sum !== '') return `${f.sum} ₽`;
  if (f.amount != null && f.amount !== '') return `${f.amount} ₽`;
  if (item.orderNumber) return `Заказ №${item.orderNumber}`;
  return item.message || '';
}

function docIntakeRenderCard(item) {
  const st = docIntakeStatusLabel(item.status);
  const summary = docIntakeSummary(item);
  const who = item.createdByName ? ` · ${item.createdByName}` : '';
  const linked = item.orderNumber ? ` · заказ №${item.orderNumber}` : (item.expenseId ? (item.expenseLinked ? ' · привязан к расходу' : ' · расход создан') : '');
  const isMail = item.source === 'mail';
  const mailTag = isMail ? '<span class="di-tag di-tag-mail">✉ письмо</span>' : '';
  const mailLine = isMail
    ? `<span class="hint">От: ${esc(item.mailFrom || '—')}${item.mailSubject ? ` · Тема: ${esc(item.mailSubject)}` : ''}</span>`
    : '';
  return `<article class="di-card" data-di-id="${esc(item.id)}">
    <div class="di-card-main"><b>${esc(item.kindLabel || 'документ')}</b><span class="di-tag di-tag-${esc(item.status || '')}">${esc(st)}</span>${mailTag}
      <span class="hint">${esc(item.fileName || 'файл')} · ${esc(docIntakeWhen(item.createdAt))}${esc(who)}${esc(linked)}</span>
      ${mailLine}${summary ? `<span class="hint">${esc(summary)}</span>` : ''}
    </div>
    <div class="di-card-actions"><button type="button" class="primary" data-di-open>Открыть</button><button type="button" class="secondary" data-di-file>Файл</button></div>
  </article>`;
}

function docIntakeRenderHome() {
  const home = document.getElementById('doc-intake-home');
  if (!home) return;
  docIntakeEnsureStyles();
  const st = docIntakeState;
  let status = '';
  let isErr = false;
  if (st.uploading) {
    status = `Загружаю «${st.uploading.name}»… (${st.uploading.index} из ${st.uploading.total})`;
  } else if (st.error) {
    status = st.error;
    isErr = true;
  } else if (st.loaded) {
    if (st.recognition.configured) {
      status = `Распознавание: ${docIntakeProviderLabel(st.recognition)}`
        + (st.flash && st.flash.configured ? ' · DeepSeek-проверка включена' : ' · DeepSeek-проверка пропущена (нет ключа)')
        + (st.learn && st.learn.stats && st.learn.stats.total ? ` · исправлений DeepSeek: ${st.learn.stats.total}` : '');
    } else {
      status = 'Распознавание не настроено — файл сохранится, поля можно заполнить вручную.';
    }
  }
  const recent = st.items.length
    ? st.items.map(docIntakeRenderCard).join('')
    : `<p class="hint">${st.loading ? 'Загрузка…' : 'Пока нет загруженных документов.'}</p>`;
  home.innerHTML = `<div class="di-head"><div><h2>Приём документов</h2>
      <p class="hint">Сфотографируйте или выберите файл — Армада распознает заявку, чек, ТН, акт или счёт. Файл сохраняется в кабинете.</p></div>
      <button type="button" class="primary di-add" data-di-add>Добавить документ</button></div>
    <p class="di-status${isErr ? ' error' : ''}" id="di-status">${esc(status)}</p>
    <div class="di-recent">${recent}</div>`;
  const add = home.querySelector('[data-di-add]');
  if (add) add.addEventListener('click', () => {
    if (typeof docIntakeOpenUpload === 'function') docIntakeOpenUpload();
  });
  home.querySelectorAll('.di-card').forEach((card) => {
    const item = st.items.find((x) => x.id === card.dataset.diId);
    if (!item) return;
    const openBtn = card.querySelector('[data-di-open]');
    if (openBtn) openBtn.addEventListener('click', () => {
      if (typeof docIntakeOpenDraft === 'function') docIntakeOpenDraft(item);
    });
    const fileBtn = card.querySelector('[data-di-file]');
    if (fileBtn) fileBtn.addEventListener('click', () => { docIntakeOpenFile(item); });
  });
}

async function docIntakeRefresh() {
  if (docIntakeState.loading) return;
  docIntakeState.loading = true;
  docIntakeState.error = '';
  try {
    const data = await docIntakeList();
    docIntakeState.items = Array.isArray(data.items) ? data.items : [];
    docIntakeState.kinds = Array.isArray(data.kinds) ? data.kinds : [];
    docIntakeState.kindFields = data.kindFields || {};
    docIntakeState.fieldLabels = data.fieldLabels || {};
    docIntakeState.recognition = data.recognition || { configured: false, provider: 'none' };
    docIntakeState.flash = data.flash || { configured: false, model: '' };
    docIntakeState.learn = data.learn || { examples: 0, stats: { total: 0, byField: {} } };
    docIntakeState.loaded = true;
    docIntakeState.lastFetch = Date.now();
  } catch (err) {
    docIntakeState.error = err && err.message ? err.message : 'Не удалось загрузить список';
  } finally {
    docIntakeState.loading = false;
    docIntakeRenderHome();
  }
}

async function docIntakeOpenFile(item) {
  try {
    const blob = await docIntakeFileBlob(item);
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank', 'noopener');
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
    docIntakeState.error = err && err.message ? err.message : 'Не удалось открыть файл';
    docIntakeRenderHome();
  }
}

function docIntakeOnDocsRender() {
  const screen = document.getElementById('admin-docs-screen');
  const tabs = document.getElementById('adm-docs-tabs');
  if (!screen || !tabs) return;
  docIntakeEnsureStyles();
  if (!document.getElementById('doc-intake-home')) {
    const home = document.createElement('section');
    home.id = 'doc-intake-home';
    home.className = 'doc-intake-home';
    tabs.insertAdjacentElement('afterend', home);
  }
  docIntakeRenderHome();
  if (!docIntakeState.loading && (!docIntakeState.loaded || Date.now() - docIntakeState.lastFetch > 15000)) {
    void docIntakeRefresh();
  }
}

function docIntakeWrapRenderAdminDocsBody() {
  if (typeof window === 'undefined' || typeof window.renderAdminDocsBody !== 'function') return false;
  const orig = window.renderAdminDocsBody;
  if (orig.__docIntakeWrapped) return true;
  const wrapped = function (...args) {
    try { return orig.apply(this, args); }
    finally { try { docIntakeOnDocsRender(); } catch (err) { console.warn('docIntake render', err); } }
  };
  wrapped.__docIntakeWrapped = true;
  window.renderAdminDocsBody = wrapped;
  const screen = document.getElementById('admin-docs-screen');
  if (screen && screen.classList.contains('show')) {
    try { docIntakeOnDocsRender(); } catch (err) { console.warn('docIntake render', err); }
  }
  return true;
}

if (typeof armadaLateWrap === 'function') armadaLateWrap(docIntakeWrapRenderAdminDocsBody);
else docIntakeWrapRenderAdminDocsBody();
