/* Черновик распознанного документа: поля, уверенность, действия. */
let docIntakeDraft = { item: null, error: '' };
const DI_NUM_KEYS = ['price', 'sum', 'amount', 'liters', 'unitPrice'];
const DI_FALLBACK_KINDS = [
  { id: 'zayavka', label: 'заявка на перевозку' }, { id: 'receipt_shop', label: 'кассовый чек магазина' }, { id: 'receipt_fuel', label: 'кассовый чек АЗС' },
  { id: 'receipt_post', label: 'чек Почты России' }, { id: 'ttn', label: 'транспортная накладная' },
  { id: 'act', label: 'акт выполненных работ / оказанных услуг' }, { id: 'bill', label: 'счёт на оплату' },
  { id: 'upd', label: 'УПД' }, { id: 'unknown', label: 'не понял, что это' },
];
function docIntakeIsMoneyKind(kind) {
  return ['receipt_shop', 'receipt_fuel', 'receipt_post', 'act', 'upd', 'bill', 'payment', 'claim', 'contract'].indexOf(kind) >= 0;
}
function docIntakeKindList(item) {
  const list = docIntakeState.kinds && docIntakeState.kinds.length ? docIntakeState.kinds.slice() : DI_FALLBACK_KINDS.slice();
  if (item && item.kind && !list.some((k) => k.id === item.kind)) list.unshift({ id: item.kind, label: item.kindLabel || item.kind });
  return list;
}
function docIntakeConfClass(v) { return v >= 0.75 ? 'hi' : (v >= 0.45 ? 'mid' : 'low'); }
function docIntakeFieldHtml(key, value, conf) {
  const label = (docIntakeState.fieldLabels || {})[key] || key;
  const isDate = key === 'date';
  const isTime = key === 'time';
  const v = isDate ? (docIntakeDateRu(value) || String(value || '')) : (value == null ? '' : String(value));
  const isNum = DI_NUM_KEYS.indexOf(key) >= 0;
  const inputmode = isDate || isTime ? 'numeric' : (isNum ? 'decimal' : (key === 'contactPhone' ? 'tel' : ''));
  const placeholder = conf > 0 ? '' : (isDate ? 'ДД.ММ.ГГГГ' : (isTime ? 'ЧЧ:ММ' : 'не найдено'));
  const cls = docIntakeConfClass(Number(conf) || 0);
  const badge = conf > 0 ? `${Math.round(Number(conf) * 100)}%` : 'не найдено';
  const wide = ['customer', 'load', 'unload', 'cargo', 'name', 'supplier'].indexOf(key) >= 0 ? ' di-wide' : '';
  return `<div class="di-field${wide}"><label for="di-f-${esc(key)}">${esc(label)}
      <span class="di-conf di-conf-${cls}">${esc(badge)}</span></label>
    <input id="di-f-${esc(key)}" data-di-field="${esc(key)}" type="text" value="${esc(v)}"
      ${inputmode ? `inputmode="${inputmode}"` : ''} placeholder="${placeholder}" autocomplete="off"></div>`;
}
function docIntakeDraftHtml(item) {
  const kinds = docIntakeKindList(item);
  const fields = (docIntakeState.kindFields || {})[item.kind] || ['number', 'date', 'amount', 'supplier', 'customer', 'inn'];
  const f = item.fields || {};
  const conf = item.confidence || {};
  const provider = item.recognitionConfigured ? docIntakeProviderLabel({ provider: item.provider }) : 'не настроено';
  const notes = [];
  if (item.orderNumber) notes.push(`Привязан к заказу №${item.orderNumber}.`);
  const flashNote = typeof docIntakeFlashNote === 'function' ? docIntakeFlashNote(item) : '';
  if (flashNote) notes.push(flashNote);
  const orderCreate = item.kind === 'zayavka' ? '<button type="button" class="primary" data-di-order-create>Создать заказ</button>' : '';
  const expense = docIntakeIsMoneyKind(item.kind) ? '<button type="button" class="secondary" data-di-expense-open>Создать расход</button>' : '';
  const orderDoc = item.kind !== 'zayavka' ? '<button type="button" class="secondary" data-di-order-doc>Сохранить как документ заказа</button>' : '';
  const errMsg = docIntakeDraft.error || '';
  const noteMsg = item.message || '';
  const opt = (x) => `<option value="${esc(x.id)}"${x.id === item.kind ? ' selected' : ''}>${esc(x.label)}</option>`;
  return `<div class="di-dialog" role="dialog" aria-modal="true" aria-labelledby="di-draft-title">
    <h2 id="di-draft-title">Черновик документа</h2>
    <p class="hint">${esc(item.fileName || 'файл')} · ${esc(docIntakeStatusLabel(item.status))}${item.createdByName ? ` · ${esc(item.createdByName)}` : ''} · Распознавание: ${esc(provider)}</p>
    ${notes.length ? `<p class="di-msg">${esc(notes.join(' '))}</p>` : ''}
    ${noteMsg ? `<p class="di-msg">${esc(noteMsg)}</p>` : ''}
    ${item.expenseId ? `<p class="di-msg"><button type="button" class="secondary" data-di-expense-jump="${esc(item.expenseId)}">Открыть расход</button></p>` : ''}
    ${errMsg ? `<p class="di-msg error">${esc(errMsg)}</p>` : ''}
    <div class="di-kind-row"><label for="di-kind">Тип документа</label>
      <select id="di-kind" data-di-kind>${kinds.map(opt).join('')}</select></div>
    <div class="di-fields">${fields.map((k) => docIntakeFieldHtml(k, f[k], conf[k])).join('')}</div>
    <div class="di-foot">${orderCreate}${expense}${orderDoc}
      <button type="button" class="secondary" data-di-link>Привязать к заказу</button>
      <button type="button" class="primary" data-di-save>Сохранить черновик</button>
      <button type="button" class="secondary" data-di-recheck>Распознать заново</button>
      <button type="button" class="secondary" data-di-delete>Удалить</button>
      <button type="button" class="secondary" data-di-close>Закрыть</button>
    </div>
  </div>`;
}
function docIntakeReadDraftFields() {
  const out = {};
  const root = document.getElementById('doc-intake-draft');
  if (!root) return out;
  root.querySelectorAll('[data-di-field]').forEach((inp) => {
    const key = inp.dataset.diField;
    const raw = String(inp.value == null ? '' : inp.value);
    if (DI_NUM_KEYS.indexOf(key) >= 0) {
      const s = raw.replace(/\s+/g, '').replace(',', '.');
      if (!s) out[key] = '';
      else { const n = Number(s); out[key] = Number.isFinite(n) ? n : raw; }
    } else if (key === 'date') out[key] = docIntakeDateIso(raw) || raw;
    else out[key] = raw;
  });
  return out;
}
function docIntakeApplyItem(item) {
  const idx = docIntakeState.items.findIndex((x) => x.id === item.id);
  if (idx >= 0) docIntakeState.items[idx] = item;
  else docIntakeState.items.unshift(item);
  docIntakeRenderHome();
}
function docIntakeOpenDraft(item) {
  docIntakeEnsureStyles();
  docIntakeDraft = { item, error: '' }; docIntakeRenderDraft(item);
}
function docIntakeCloseDraft() {
  const ov = document.getElementById('doc-intake-draft'); if (ov) ov.remove();
  docIntakeDraft = { item: null, error: '' };
  if (typeof docIntakeDraftPhotoRevoke === 'function') docIntakeDraftPhotoRevoke();
}

function docIntakeRenderDraft(item) {
  const old = document.getElementById('doc-intake-draft'); if (old) old.remove();
  if (typeof docIntakeDraftPhotoRevoke === 'function') docIntakeDraftPhotoRevoke();
  docIntakeDraft = { item, error: docIntakeDraft.error || '' };
  docIntakeEnsureStyles();
  const ov = document.createElement('div');
  ov.className = 'di-overlay';
  ov.id = 'doc-intake-draft';
  ov.innerHTML = docIntakeDraftHtml(item);
  document.body.appendChild(ov);
  if (typeof docIntakeDraftPhotoMount === 'function') docIntakeDraftPhotoMount(item, ov);
  const close = () => docIntakeCloseDraft();
  ov.querySelector('[data-di-close]').addEventListener('click', close);
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  ov.querySelector('[data-di-save]').addEventListener('click', () => { docIntakeSaveDraft(item); });
  ov.querySelector('[data-di-recheck]').addEventListener('click', () => { docIntakeRecheck(item); });
  const delBtn = ov.querySelector('[data-di-delete]');
  if (delBtn) delBtn.addEventListener('click', async () => {
    const ask = typeof armadaAsk === 'function' ? armadaAsk('Удалить эту запись приёма и файл?') : Promise.resolve(window.confirm('Удалить эту запись приёма и файл?'));
    const ok = await ask;
    if (!ok) return;
    try {
      await docIntakeDelete(item.id);
      docIntakeState.items = docIntakeState.items.filter((x) => x.id !== item.id);
      close();
      docIntakeRenderHome();
    } catch (err) {
      docIntakeDraft.error = err && err.message ? err.message : 'Не удалось удалить запись';
      docIntakeRenderDraft(item);
    }
  });
  const kindSel = ov.querySelector('[data-di-kind]');
  if (kindSel) kindSel.addEventListener('change', () => {
    const vals = Object.assign({}, item.fields || {}, docIntakeReadDraftFields());
    const found = docIntakeKindList(item).find((k) => k.id === kindSel.value);
    const next = Object.assign({}, item, { kind: kindSel.value, kindLabel: found ? found.label : kindSel.value, fields: vals, message: '' });
    docIntakeDraft.error = '';
    docIntakeRenderDraft(next);
  });
  const afterSave = (mode) => docIntakeSaveDraft(item, (updated) => {
    if (mode === 'order-create') {
      close();
      if (typeof docIntakeCreateOrder === 'function') docIntakeCreateOrder(updated);
      return;
    }
    if (mode === 'link' || mode === 'doc') {
      if (typeof docIntakeOpenOrderPicker === 'function') docIntakeOpenOrderPicker(updated, mode);
      return;
    }
    if (mode === 'expense') {
      if (typeof docIntakeOpenExpenseForm === 'function') docIntakeOpenExpenseForm(updated);
    }
  });
  const oc = ov.querySelector('[data-di-order-create]');
  if (oc) oc.addEventListener('click', () => afterSave('order-create'));
  const exp = ov.querySelector('[data-di-expense-open]');
  if (exp) exp.addEventListener('click', () => afterSave('expense'));
  const lnk = ov.querySelector('[data-di-link]');
  if (lnk) lnk.addEventListener('click', () => afterSave('link'));
  const od = ov.querySelector('[data-di-order-doc]');
  if (od) od.addEventListener('click', () => afterSave('doc'));
}

async function docIntakeSaveDraft(item, after) {
  const fields = Object.assign({}, item.fields || {}, docIntakeReadDraftFields());
  docIntakeDraft.error = '';
  try {
    const data = await docIntakePatch(item.id, {
      kind: item.kind,
      fields,
      confidence: item.confidence || {},
      status: item.status === 'linked' ? 'linked' : 'draft',
    });
    const updated = Object.assign({}, item, data.item || {});
    docIntakeApplyItem(updated);
    docIntakeDraft.item = updated;
    docIntakeRenderDraft(updated);
    if (typeof after === 'function') after(updated);
    return updated;
  } catch (err) {
    docIntakeDraft.error = err && err.message ? err.message : 'Не удалось сохранить черновик';
    docIntakeRenderDraft(item);
    return null;
  }
}

async function docIntakeRecheck(item) {
  docIntakeDraft.error = '';
  try {
    const data = await docIntakeRecognize(item.id);
    const updated = Object.assign({}, item, data.item || {});
    docIntakeApplyItem(updated);
    docIntakeDraft.item = updated;
    docIntakeRenderDraft(updated);
  } catch (err) {
    docIntakeDraft.error = err && err.message ? err.message : 'Не удалось распознать заново';
    docIntakeRenderDraft(item);
  }
}
