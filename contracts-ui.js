/* АРМАДА — UI реестра договоров: предпросмотр/печать по шаблону, создание по шаблону, файл договора */
let contractEditorReturnTab = 'companies';
let contractModalCloseCb = null;

function contractUiEsc(v) {
  if (typeof esc === 'function') return esc(v);
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function contractUiSpaceId(spaceId) {
  const raw = spaceId || (typeof catalogViewSpaceId === 'function' ? catalogViewSpaceId() : '') || (typeof currentSpaceId === 'function' ? currentSpaceId() : '');
  return String(raw || '').trim() || null;
}

/** Метаданные прикреплённого файла договора (PDF/скан). */
function contractFileMeta(c) {
  const url = String((c && c.fileUrl) || '').trim();
  if (!url) return { has: false, isPdf: false, isImage: false, label: '', sizeLabel: '' };
  const isPdf = /^data:application\/pdf/i.test(url);
  const isImage = /^data:image\//i.test(url);
  let size = 0;
  const m = /^data:[^;]+;base64,(.*)$/i.exec(url);
  if (m) size = Math.floor((m[1].length * 3) / 4);
  let sizeLabel = '';
  if (size > 0) sizeLabel = size >= 1048576 ? `${(size / 1048576).toFixed(1)} МБ` : `${Math.max(1, Math.round(size / 1024))} КБ`;
  return { has: true, isPdf, isImage, label: isPdf ? 'PDF' : isImage ? 'скан' : 'файл', sizeLabel };
}

/** Открыть прикреплённый файл договора: PDF — в новой вкладке (blob), скан — окно печати. */
function openContractFile(c) {
  const url = String((c && c.fileUrl) || '').trim();
  if (!url) { alert('Файл договора не прикреплён'); return; }
  if (/^data:application\/pdf/i.test(url)) {
    try {
      const b64 = url.slice(url.indexOf(',') + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const objUrl = URL.createObjectURL(blob);
      const w = window.open(objUrl, '_blank');
      if (!w) { alert('Разрешите всплывающие окна, чтобы открыть PDF'); setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch (_) {} }, 1000); return; }
      setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch (_) {} }, 180000);
    } catch (err) {
      try { window.open(url, '_blank'); } catch (_) { alert('Не удалось открыть PDF'); }
    }
    return;
  }
  if (/^data:image\//i.test(url)) {
    if (typeof openPrintHtml === 'function') openPrintHtml('Скан договора', `<img src="${url}" style="max-width:100%" alt="scan"/>`);
    else window.open(url, '_blank');
    return;
  }
  window.open(url, '_blank');
}

function contractModalOverlay() {
  let el = document.getElementById('armada-ctr-modal-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'armada-ctr-modal-overlay';
    el.className = 'armada-ctr-modal-overlay';
    document.body.appendChild(el);
  }
  return el;
}

function contractModalKeydown(e) {
  if (e && e.key === 'Escape') {
    e.preventDefault();
    closeContractModal();
  }
}

function closeContractModal() {
  const el = document.getElementById('armada-ctr-modal-overlay');
  if (el) {
    el.classList.remove('show');
    el.innerHTML = '';
    el.onclick = null;
  }
  try { document.removeEventListener('keydown', contractModalKeydown); } catch (_) {}
  const cb = contractModalCloseCb;
  contractModalCloseCb = null;
  if (typeof cb === 'function') { try { cb(); } catch (_) {} }
}

function contractModalOpen(html, opts) {
  opts = opts || {};
  const overlay = contractModalOverlay();
  overlay.innerHTML = html;
  overlay.classList.add('show');
  overlay.onclick = (e) => { if (e.target === overlay) closeContractModal(); };
  try { document.addEventListener('keydown', contractModalKeydown); } catch (_) {}
  return overlay;
}

/** Предпросмотр заполненного договора + «Печать / PDF». */
function openContractPreviewModal(contract, opts) {
  opts = opts || {};
  if (!contract) return;
  const fresh = (typeof findContractById === 'function' && contract.id && findContractById(contract.id)) || contract;
  const c = fresh;
  const spaceId = c.spaceId || contractUiSpaceId();
  const cp = typeof findCompanyById === 'function' ? findCompanyById(c.counterpartyId) : null;
  const title = `Договор № ${c.contractNumber || 'б/н'}${c.contractDate ? ' от ' + (typeof contractDateRu === 'function' ? contractDateRu(c.contractDate) : c.contractDate) : ''}${cp && cp.name ? ' · ' + cp.name : ''}`;
  const fileMeta = contractFileMeta(c);
  let docHtml = '';
  try {
    docHtml = typeof renderContractTemplateDocumentHtml === 'function' ? renderContractTemplateDocumentHtml(c, { spaceId }) : '';
  } catch (err) {
    console.warn('contract preview render', err);
  }
  contractModalCloseCb = typeof opts.refreshOnClose === 'function' ? opts.refreshOnClose : null;
  contractModalOpen(`<div class="armada-ctr-modal armada-ctr-modal--preview" role="dialog" aria-modal="true" aria-label="Предпросмотр договора">
    <div class="armada-ctr-modal-head">
      <div class="armada-ctr-modal-head-txt">
        <div class="armada-ctr-modal-title">${contractUiEsc(title)}</div>
        <div class="armada-ctr-modal-sub">Предпросмотр · реквизиты подставлены из «Профиля компании» и карточки контрагента</div>
      </div>
      <button type="button" class="armada-ctr-modal-x" id="armada-ctr-preview-close" title="Закрыть" aria-label="Закрыть">×</button>
    </div>
    <div class="armada-ctr-modal-body">
      <iframe id="armada-ctr-preview-frame" class="armada-ctr-frame" title="Договор по шаблону"></iframe>
    </div>
    <div class="armada-ctr-modal-foot">
      ${fileMeta.has ? '<button type="button" class="secondary" id="armada-ctr-preview-file">Открыть ' + (fileMeta.isPdf ? 'PDF' : 'скан') + '</button>' : ''}
      <button type="button" class="secondary" id="armada-ctr-preview-edit">Открыть карточку</button>
      <button type="button" class="secondary" id="armada-ctr-preview-close2">Закрыть</button>
      <button type="button" class="primary" id="armada-ctr-preview-print">Печать / PDF</button>
    </div>
  </div>`);
  const frame = document.getElementById('armada-ctr-preview-frame');
  if (frame) {
    try { frame.srcdoc = docHtml; } catch (_) {}
  }
  const closeBtn = document.getElementById('armada-ctr-preview-close');
  if (closeBtn) closeBtn.onclick = () => closeContractModal();
  const closeBtn2 = document.getElementById('armada-ctr-preview-close2');
  if (closeBtn2) closeBtn2.onclick = () => closeContractModal();
  const printBtn = document.getElementById('armada-ctr-preview-print');
  if (printBtn) printBtn.onclick = () => {
    if (typeof openContractTemplatePrint === 'function') openContractTemplatePrint(c, { spaceId });
  };
  const editBtn = document.getElementById('armada-ctr-preview-edit');
  if (editBtn) editBtn.onclick = () => {
    const fromJournal = !!opts.fromJournal;
    closeContractModal();
    if (typeof openContractEditor === 'function') {
      const rec = (typeof findContractById === 'function' && c.id && findContractById(c.id)) || c;
      openContractEditor(rec, { fromJournal });
    }
  };
  const fileBtn = document.getElementById('armada-ctr-preview-file');
  if (fileBtn) fileBtn.onclick = () => openContractFile(c);
}

function contractCounterpartyChoices(spaceId) {
  const sid = spaceId || contractUiSpaceId();
  const ownIds = new Set();
  (state.companies || []).forEach(c => {
    if (!c || !c.id) return;
    if (typeof companyHasRole === 'function' && companyHasRole(c, 'own')) ownIds.add(c.id);
    if (typeof ownCompanyForSpaceId === 'function') {
      const oc = ownCompanyForSpaceId(sid);
      if (oc && oc.id) ownIds.add(oc.id);
    }
  });
  return (state.companies || []).filter(c => {
    if (!c || !c.id) return false;
    if (ownIds.has(c.id)) return false;
    if (sid && c.spaceId && c.spaceId !== sid) return false;
    if (typeof companyInMySpace === 'function' && !companyInMySpace(c)) return false;
    if (typeof isSpaceShadowCompany === 'function' && isSpaceShadowCompany(c)) return false;
    return true;
  }).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru'));
}

function contractNextNumberPreview() {
  try {
    if (typeof contractsCounterYear === 'function') contractsCounterYear();
    if (typeof syncContractMainCounterFromExisting === 'function') syncContractMainCounterFromExisting();
    const seq = ((state.contractsCounter && state.contractsCounter.mainSeq) || 0) + 1;
    const y = (state.contractsCounter && state.contractsCounter.year) || new Date().getFullYear();
    return `${String(seq).padStart(3, '0')}/${y}`;
  } catch (_) {
    return '';
  }
}

function contractPayModeOptionsHtml(selected) {
  return [
    ['bank_days_after_end', 'Банковских дней с даты окончания перевозки'],
    ['calendar_days_after_end', 'Календарных дней с даты окончания перевозки'],
    ['per_order', 'По заявке (срок в каждой заявке)'],
    ['month_day', 'До N-го числа следующего месяца'],
    ['prepay', 'Предоплата 100% до погрузки'],
    ['fact', 'По факту (после документов)'],
    ['custom', 'Свой текст'],
  ].map(([v, l]) => `<option value="${v}" ${v === (selected || 'bank_days_after_end') ? 'selected' : ''}>${l}</option>`).join('');
}

/** «Договор по шаблону» из журнала или карточки контрагента: выбрать контрагента/номер/дату/срок/предмет → создать карточку и сформировать. */
function openContractTemplateCreateFlow(opts) {
  opts = opts || {};
  const sid = opts.spaceId || contractUiSpaceId();
  let choices = contractCounterpartyChoices(sid);
  let fixedId = opts.companyId || '';
  if (fixedId) {
    const one = typeof findCompanyById === 'function' ? findCompanyById(fixedId) : null;
    if (one) choices = [one];
  }
  if (!choices.length) {
    alert('Сначала добавьте контрагента в разделе «Контрагенты»');
    return;
  }
  const selectedId = fixedId || (choices.find(c => typeof companyHasRole === 'function' && companyHasRole(c, 'customer')) || choices[0]).id;
  const todayIso = new Date().toISOString().slice(0, 10);
  const validDefault = typeof addYearsToContractDate === 'function' ? addYearsToContractDate(todayIso, 1) : '';
  const numberDefault = contractNextNumberPreview();
  const cpOpts = choices.map(c => `<option value="${contractUiEsc(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${contractUiEsc(c.name || c.id)}${c.inn ? ` · ИНН ${contractUiEsc(c.inn)}` : ''}</option>`).join('');
  contractModalCloseCb = null;
  contractModalOpen(`<div class="armada-ctr-modal armada-ctr-modal--form" role="dialog" aria-modal="true" aria-label="Новый договор по шаблону">
    <div class="armada-ctr-modal-head">
      <div class="armada-ctr-modal-head-txt">
        <div class="armada-ctr-modal-title">Создать договор по шаблону</div>
        <div class="armada-ctr-modal-sub">Договор перевозки грузов · реквизиты подставятся автоматически</div>
      </div>
      <button type="button" class="armada-ctr-modal-x" id="armada-ctr-create-close" title="Закрыть" aria-label="Закрыть">×</button>
    </div>
    <div class="armada-ctr-form" id="armada-ctr-create-form">
      <label class="armada-ctr-fld armada-ctr-fld--full">Контрагент
        <select id="armada-ctr-new-cp">${cpOpts}</select>
      </label>
      <div class="armada-ctr-form-row">
        <label class="armada-ctr-fld">Номер договора
          <input id="armada-ctr-new-number" value="${contractUiEsc(numberDefault)}" placeholder="например 001/2026 или б/н" autocomplete="off" />
        </label>
        <label class="armada-ctr-fld">Дата договора
          <input id="armada-ctr-new-date" value="${todayIso}" placeholder="ГГГГ-ММ-ДД" autocomplete="off" />
        </label>
      </div>
      <div class="armada-ctr-form-row">
        <label class="armada-ctr-fld">Действует до
          <input id="armada-ctr-new-valid" value="${validDefault}" placeholder="ГГГГ-ММ-ДД (пусто — бессрочный)" autocomplete="off" />
        </label>
        <label class="armada-ctr-fld">Предмет договора
          <input id="armada-ctr-new-subject" value="Договор перевозки грузов" autocomplete="off" />
        </label>
      </div>
      <div class="armada-ctr-form-row">
        <label class="armada-ctr-fld">Срок оплаты
          <select id="armada-ctr-new-pay-mode">${contractPayModeOptionsHtml('bank_days_after_end')}</select>
        </label>
        <label class="armada-ctr-fld">Дней на оплату
          <input id="armada-ctr-new-pay-days" inputmode="numeric" value="4" placeholder="например 4" autocomplete="off" />
        </label>
      </div>
      <div class="armada-ctr-checks">
        <label class="armada-ctr-check"><input type="checkbox" id="armada-ctr-new-autorenew" checked /> Автопродление</label>
        <label class="armada-ctr-check"><input type="checkbox" id="armada-ctr-new-edo" checked /> ЭДО (УКЭП)</label>
      </div>
      <p class="armada-ctr-form-hint">Карточка договора появится в журнале. После создания откроется предпросмотр — можно напечатать или сохранить в PDF.</p>
    </div>
    <div class="armada-ctr-modal-foot">
      <button type="button" class="secondary" id="armada-ctr-create-cancel">Отмена</button>
      <button type="button" class="primary" id="armada-ctr-create-submit">Создать и сформировать</button>
    </div>
  </div>`);
  const close = () => closeContractModal();
  const c1 = document.getElementById('armada-ctr-create-close');
  if (c1) c1.onclick = close;
  const c2 = document.getElementById('armada-ctr-create-cancel');
  if (c2) c2.onclick = close;
  const submit = document.getElementById('armada-ctr-create-submit');
  if (!submit) return;
  submit.onclick = () => {
    const cpId = (document.getElementById('armada-ctr-new-cp') || {}).value || '';
    if (!cpId) { alert('Выберите контрагента'); return; }
    const co = typeof findCompanyById === 'function' ? findCompanyById(cpId) : null;
    const dateRaw = String((document.getElementById('armada-ctr-new-date') || {}).value || '').trim();
    const dateIso = typeof contractDateOnly === 'function' ? contractDateOnly(dateRaw) : dateRaw;
    if (!dateIso) { alert('Укажите дату договора в формате ГГГГ-ММ-ДД'); return; }
    const validRaw = String((document.getElementById('armada-ctr-new-valid') || {}).value || '').trim();
    const validIso = validRaw ? (typeof contractDateOnly === 'function' ? contractDateOnly(validRaw) : validRaw) : '';
    if (validRaw && !validIso) { alert('Укажите срок действия в формате ГГГГ-ММ-ДД или оставьте поле пустым'); return; }
    const subject = String((document.getElementById('armada-ctr-new-subject') || {}).value || '').trim() || 'Договор перевозки грузов';
    const number = String((document.getElementById('armada-ctr-new-number') || {}).value || '').trim();
    const mode = (document.getElementById('armada-ctr-new-pay-mode') || {}).value || 'bank_days_after_end';
    const daysRaw = String((document.getElementById('armada-ctr-new-pay-days') || {}).value || '').trim();
    const days = daysRaw !== '' ? Number(daysRaw) : null;
    const autorenew = !!((document.getElementById('armada-ctr-new-autorenew') || {}).checked);
    const edo = !!((document.getElementById('armada-ctr-new-edo') || {}).checked);
    if (typeof createMainContractDraft !== 'function') { alert('Не удалось создать договор'); return; }
    const created = createMainContractDraft({
      counterpartyId: cpId,
      spaceId: (co && co.spaceId) || sid,
      contractNumber: number,
      contractDate: dateIso,
      validUntil: validRaw ? validIso : '',
      subject,
      paymentTerms: { mode, days: Number.isFinite(days) ? days : null, description: '' },
      autorenew,
      edo,
      status: 'draft',
    });
    if (!created) { alert('Не удалось создать договор'); return; }
    if (typeof bumpDataEpoch === 'function') bumpDataEpoch('contract-create');
    if (typeof persist === 'function') persist();
    if (typeof flashCatOk === 'function') flashCatOk('Договор создан — предпросмотр');
    try {
      if (typeof catalogTab !== 'undefined') catalogTab = 'contracts';
      if (typeof cabinetSettingsFromHub !== 'undefined') cabinetSettingsFromHub = true;
      if (typeof cabinetSettingsCounterpartyEdit !== 'undefined') cabinetSettingsCounterpartyEdit = false;
      if (typeof openCatalogs === 'function') openCatalogs();
    } catch (_) {}
    closeContractModal();
    openContractPreviewModal(created, { fromJournal: true });
  };
}

/** Открыть редактор шаблона договора (в «Документы → Конструктор»). Доступ — руководитель/супер. */
function openContractTemplateEditor(spaceId) {
  const sid = spaceId || contractUiSpaceId();
  if (typeof canManageContractTemplates === 'function' && !canManageContractTemplates(sid)) {
    alert('Шаблон договора может редактировать руководитель кабинета или супер-админ.');
    return false;
  }
  if (typeof adminDocsConstructorTpl !== 'undefined') adminDocsConstructorTpl = 'contract';
  if (typeof adminDocsTab !== 'undefined') adminDocsTab = 'constructor';
  if (typeof openAdminDocuments === 'function') {
    openAdminDocuments();
    return true;
  }
  alert('Раздел «Документы» недоступен');
  return false;
}
