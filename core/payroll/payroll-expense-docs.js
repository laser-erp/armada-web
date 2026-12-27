/* Бухгалтерия → Расходы: колонка «Документ», фильтр «без документа», счётчик «без первички»
   и карточка расхода (вид/номер/дата/файл-ссылка). Данные — payrollFinCache (finance_ledger). */
let payrollExpDocsState = { missingOnly: false, openKey: '', fileData: '', fileName: '', err: '', saving: false };

function payrollExpenseDocsStyles() {
  if (document.getElementById('pr-exp-doc-style')) return;
  const st = document.createElement('style');
  st.id = 'pr-exp-doc-style';
  st.textContent = '.pr-fin-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}' +
    '.pr-fin-tools button{width:auto;min-height:34px;padding:0 10px}' +
    '.pr-tax-box{border:1px solid var(--border,#E4E2DD);border-radius:10px;padding:9px 11px;margin:8px 0;background:var(--field,#F2F2F0)}' +
    '.pr-tax-box b{display:block;font-size:13px;margin-bottom:2px}.pr-tax-box span{display:block;font-size:11px;line-height:1.45;color:var(--muted,#555F70)}' +
    '.pr-doc-card{border:1px solid var(--border,#E4E2DD);border-radius:10px;padding:10px;margin:8px 0;background:var(--surface,#fff)}' +
    '.pr-doc-card h4{margin:0 0 6px;font-size:13px}.pr-doc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}' +
    '.pr-doc-grid label{font-size:11px;color:var(--muted,#555F70)}' +
    '.pr-doc-grid input,.pr-doc-grid select{width:100%;min-height:36px;margin-top:3px}' +
    '.pr-doc-file{grid-column:1/-1;font-size:12px;line-height:1.5}' +
    '.pr-doc-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pr-doc-acts button{width:auto;min-height:36px;padding:0 12px}' +
    '@media(max-width:520px){.pr-doc-grid{grid-template-columns:1fr}}';
  document.head.appendChild(st);
}

function payrollExpenseDocEditorHtml(item) {
  const e = item.e || {};
  const s = payrollExpDocsState;
  const options = PAYROLL_EXPENSE_DOC_TYPES.map(([v, t]) => `<option value="${v}" ${String(e.docType || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const hasFile = !!(s.fileData || e.docFile);
  const fileLabel = s.fileName || e.docFileName || (hasFile ? 'файл прикреплён' : 'не выбран');
  const fileLink = hasFile ? `<a href="${esc(s.fileData || e.docFile)}" download="${esc(fileLabel)}">скачать файл</a>` : '';
  const urlLink = e.docUrl ? `<a href="${esc(e.docUrl)}" target="_blank" rel="noopener">открыть ссылку</a>` : '';
  const fileLine = hasFile || e.docUrl ? [hasFile ? esc(fileLabel) : '', [fileLink, urlLink].filter(Boolean).join(' · ')].filter(Boolean).join(' · ') : 'не выбран';
  return `<div class="pr-doc-card" data-pr-doc-card><h4>Документ к расходу: ${esc(String(e.date || '').split('-').reverse().join('.'))} · ${esc(e.category || e.source || '')} · ${esc(payrollFinMoney(e.amount))}</h4>
    ${typeof payrollExpenseMatchInfoHtml === 'function' ? payrollExpenseMatchInfoHtml(e) : ''}
    <div class="pr-doc-grid">
      <label>Вид документа<select id="pr-doc-type">${options}</select></label>
      <label>Номер<input id="pr-doc-number" value="${esc(e.docNumber || '')}" placeholder="номер документа" /></label>
      <label>Дата<input id="pr-doc-date" type="date" value="${esc(String(e.docDate || '').slice(0, 10))}" /></label>
      <label>Ссылка на файл<input id="pr-doc-url" type="url" value="${esc(e.docUrl || '')}" placeholder="https://…" /></label>
      <label>Файл (скан / фото / PDF)<input id="pr-doc-file" type="file" accept="image/*,application/pdf" /></label>
      <div class="pr-doc-file">${fileLine}<br><span class="hint">Подтверждён, когда указаны вид, номер и дата. Файл или ссылка — по желанию.</span></div>
    </div>
    <div class="error" id="pr-doc-err">${esc(payrollExpDocsState.err || '')}</div>
    <div class="pr-doc-acts"><button type="button" class="primary" data-pr-doc-save="1">Сохранить документ</button><button type="button" class="secondary" data-pr-doc-clear="1">Убрать документ</button><button type="button" class="secondary" data-pr-doc-cancel="1">Отмена</button></div></div>`;
}

function payrollExpenseDocsReadFile(file) {
  if (!file) return Promise.resolve({ error: '' });
  if (String(file.type || '').startsWith('image/') && typeof compressDocPhotoFile === 'function') {
    return compressDocPhotoFile(file, 500).then((dataUrl) => (dataUrl ? { dataUrl } : { error: 'Не удалось сжать фото' }));
  }
  if (file.size > 600 * 1024) return Promise.resolve({ error: 'Файл больше 600 КБ — сожмите или укажите ссылку' });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ dataUrl: String(reader.result || '') });
    reader.onerror = () => resolve({ error: 'Не удалось прочитать файл' });
    reader.readAsDataURL(file);
  });
}

function payrollExpenseDocRowHtml(item) {
  const x = item.e;
  const missing = typeof payrollExpenseDocStatus === 'function' ? payrollExpenseDocStatus(x) === 'missing' : true;
  const tag = `<span class="pr-fin-tag">${missing ? 'Без документа' : 'Подтверждён'}</span>`;
  const badges = typeof payrollExpenseSourceTags === 'function' ? payrollExpenseSourceTags(x) : '';
  const link = x.docUrl ? `<br><a href="${esc(x.docUrl)}" target="_blank" rel="noopener">ссылка</a>` : '';
  return `<tr><td>${esc(String(x.date || '').split('-').reverse().join('.'))}</td><td>${esc(x.vehiclePlate || 'Общие')}${x.odometer ? '<br><span class="hint">одо ' + esc(String(x.odometer)) + '</span>' : ''}</td><td><span class="pr-fin-tag">${esc(x.category || x.source || '—')}</span><br><span class="hint">${esc(x.supplier || x.item || x.purpose || '')}</span></td><td>${badges}${badges ? '<br>' : ''}${tag}<br><span class="hint">${esc(payrollExpenseDocText(x))}</span>${x.docFile ? '<br><span class="hint">файл прикреплён</span>' : ''}${link}<br><button type="button" class="secondary" data-pr-doc-edit="${esc(item.key)}">${missing ? 'Добавить документ' : 'Изменить'}</button></td><td class="sum">${esc(payrollFinMoney(x.amount))}</td></tr>`;
}

function payrollExpenseDocsHtml(ledgerArg) {
  const L = ledgerArg || payrollFinCache || {};
  const bank = Array.isArray(L.expenses) ? L.expenses : [];
  const sheet = Array.isArray(L.sheetExpenses) ? L.sheetExpenses : [];
  const refuels = Array.isArray(L.refuels) ? L.refuels : [];
  const fixed = Array.isArray(L.fixedCosts) ? L.fixedCosts : [];
  const all = payrollExpenseActualList(L);
  const transfers = bank.filter((x) => x && x.type !== 'expense');
  const total = all.reduce((a, x) => a + (Number(x.e.amount) || 0), 0);
  const byPlate = {};
  all.forEach((x) => { const p = String(x.e.vehiclePlate || '').trim() || 'Общие'; if (!byPlate[p]) byPlate[p] = { plate: p, sum: 0, count: 0, odo: null }; byPlate[p].sum += (Number(x.e.amount) || 0); byPlate[p].count += 1; if (x.e.odometer != null && +x.e.odometer > 0) byPlate[p].odo = Math.max(byPlate[p].odo || 0, +x.e.odometer); });
  const plates = Object.values(byPlate).sort((a, b) => b.sum - a.sum);
  const sumVehicle = plates.filter((x) => x.plate !== 'Общие').reduce((a, x) => a + x.sum, 0);
  const sumGeneral = plates.filter((x) => x.plate === 'Общие').reduce((a, x) => a + x.sum, 0);
  const adv = L.advance || {};
  const issued = (adv.issued || []).reduce((a, x) => a + (Number(x.sum) || 0), 0);
  const spent = (adv.spent || []).reduce((a, x) => a + (Number(x.sum) || 0), 0);
  const ds = payrollExpenseDocSummary(all);
  const filtered = payrollExpDocsState.missingOnly ? all.filter((x) => payrollExpenseDocStatus(x.e) === 'missing') : all;
  const list = filtered.slice().sort((a, b) => String(b.e.date || '').localeCompare(String(a.e.date || '')));
  const shown = payrollFinOpen ? list : list.slice(0, 20);
  const rows = shown.map(payrollExpenseDocRowHtml).join('');
  const plateRows = plates.map((x) => `<tr><td>${esc(x.plate)}</td><td>${esc(String(x.count))}</td><td class="sum">${esc(payrollFinMoney(x.sum))}</td><td>${x.odo ? esc(String(x.odo)) : '—'}</td></tr>`).join('');
  const fixedRows = fixed.map((x) => `<tr><td>${esc(x.article || '')}</td><td>${esc(x.vehiclePlate || '—')}</td><td class="sum">${x.month ? esc(payrollFinMoney(x.month)) : '—'}</td><td class="sum">${x.year ? esc(payrollFinMoney(x.year)) : '—'}</td></tr>`).join('');
  const open = payrollExpDocsState.openKey ? (all.find((x) => x.key === payrollExpDocsState.openKey) || all.find((x) => payrollExpDocsState.openKey === 'id:' + String(x.e.id || ''))) : null;
  const editor = open ? payrollExpenseDocEditorHtml(open) : '';
  return `<section class="pr-finance" data-pr-fin><h2>Расходы и авансы</h2>
    <div class="pr-fin-tot"><div>Расходы всего<b>${esc(payrollFinMoney(total))}</b></div><div>По машинам<b>${esc(payrollFinMoney(sumVehicle))}</b></div><div>Общие<b>${esc(payrollFinMoney(sumGeneral))}</b></div></div>
    <p class="hint">Банк: ${bank.length} операций, из них переводы/авансы ${esc(payrollFinMoney(transfers.reduce((a, x) => a + (Number(x.amount) || 0), 0)))}. Запчасти/ремонты: ${sheet.length}; заправки: ${refuels.length}; постоянные: ${fixed.length}. Аванс выдан ${esc(payrollFinMoney(issued))}, потрачено ${esc(payrollFinMoney(spent))}.</p>
    ${typeof payrollTaxSummaryHtml === 'function' ? payrollTaxSummaryHtml() : ''}
    <div class="pr-fin-tools"><button type="button" class="secondary" data-pr-doc-filter="${payrollExpDocsState.missingOnly ? 'all' : 'missing'}">${payrollExpDocsState.missingOnly ? 'Показать все расходы' : 'Только без документа'}</button><span class="hint">Без первички: <b>${ds.missingCount}</b> на ${esc(payrollFinMoney(ds.missingSum))}</span></div>
    <div class="pr-fin-list"><table class="pr-ledger"><thead><tr><th>Дата</th><th>Машина / одометр</th><th>Категория / поставщик</th><th>Документ</th><th>Сумма</th></tr></thead><tbody>${rows || '<tr><td colspan="5"><span class="hint">Расходов нет</span></td></tr>'}</tbody></table></div>
    ${list.length > 20 ? `<button type="button" class="secondary" data-pr-fin-toggle="1">${payrollFinOpen ? 'Свернуть' : 'Показать все (' + list.length + ')'}</button>` : ''}
    ${editor}
    <h3 style="margin:10px 0 4px;font-size:14px">По машинам</h3>
    <table class="pr-ledger"><thead><tr><th>Машина</th><th>Операций</th><th>Сумма</th><th>Одометр</th></tr></thead><tbody>${plateRows}</tbody></table>
    <details style="margin-top:8px"><summary>Постоянные расходы (${fixed.length})</summary><table class="pr-ledger"><thead><tr><th>Статья</th><th>Машина</th><th>В месяц</th><th>В год</th></tr></thead><tbody>${fixedRows}</tbody></table></details>
    </section>`;
}

function payrollExpenseDocsRender(form) {
  const box = form && form.querySelector('#pr-finance');
  if (!box) return;
  payrollExpenseDocsStyles();
  if (payrollFinError) { box.innerHTML = `<section class="pr-finance"><h2>Расходы и авансы</h2><p class="hint">Не загрузились: ${esc(payrollFinError)}</p></section>`; return; }
  if (!payrollFinCache) { box.innerHTML = '<section class="pr-finance"><h2>Расходы и авансы</h2><p class="hint">Загрузка…</p></section>'; return; }
  box.innerHTML = payrollExpenseDocsHtml();
  const t = box.querySelector('[data-pr-fin-toggle]');
  if (t) t.onclick = () => { payrollFinOpen = !payrollFinOpen; payrollExpenseDocsRender(form); };
  const f = box.querySelector('[data-pr-doc-filter]');
  if (f) f.onclick = () => { payrollExpDocsState.missingOnly = !payrollExpDocsState.missingOnly; payrollExpenseDocsRender(form); };
  box.querySelectorAll('[data-pr-doc-edit]').forEach((b) => { b.onclick = () => { payrollExpDocsState.openKey = b.dataset.prDocEdit; payrollExpDocsState.err = ''; const item = payrollExpenseActualList(payrollFinCache).find((x) => x.key === b.dataset.prDocEdit); payrollExpDocsState.fileData = item ? item.e.docFile || '' : ''; payrollExpDocsState.fileName = item ? item.e.docFileName || '' : ''; payrollExpenseDocsRender(form); }; });
  const cancel = box.querySelector('[data-pr-doc-cancel]');
  if (cancel) cancel.onclick = () => { payrollExpDocsState.openKey = ''; payrollExpDocsState.err = ''; payrollExpenseDocsRender(form); };
  const save = box.querySelector('[data-pr-doc-save]');
  if (save) save.onclick = () => payrollExpenseDocSave(form, box);
  const clear = box.querySelector('[data-pr-doc-clear]');
  if (clear) clear.onclick = () => payrollExpenseDocSave(form, box, true);
  const file = box.querySelector('#pr-doc-file');
  if (file) file.onchange = async () => {
    const f0 = file.files && file.files[0];
    if (!f0) return;
    const res = await payrollExpenseDocsReadFile(f0);
    const err = box.querySelector('#pr-doc-err');
    if (res.error) { if (err) err.textContent = res.error; return; }
    payrollExpDocsState.fileData = res.dataUrl || '';
    payrollExpDocsState.fileName = f0.name || '';
    const label = box.querySelector('.pr-doc-file');
    if (label) label.innerHTML = `${esc(payrollExpDocsState.fileName)} · <a href="${esc(payrollExpDocsState.fileData)}" download="${esc(payrollExpDocsState.fileName)}">скачать файл</a><br><span class="hint">Подтверждён, когда указаны вид, номер и дата. Файл или ссылка — по желанию.</span>`;
  };
}

async function payrollExpenseDocSave(form, box, clear) {
  const item = payrollExpenseActualList(payrollFinCache).find((x) => x.key === payrollExpDocsState.openKey);
  if (!item) return;
  const v = (id) => (box.querySelector('#' + id) || {}).value || '';
  const patch = clear ? { docType: '', docNumber: '', docDate: '', docUrl: '', docFile: '', docFileName: '' } : { docType: v('pr-doc-type'), docNumber: v('pr-doc-number'), docDate: v('pr-doc-date'), docUrl: v('pr-doc-url'), docFile: payrollExpDocsState.fileData || '', docFileName: payrollExpDocsState.fileName || '' };
  patch.section = item.section; patch.index = item.index;
  if (item.e.id) patch.id = item.e.id;
  const save = box.querySelector('[data-pr-doc-save]');
  if (save) save.disabled = true;
  try {
    const res = await fetchArmadaApi('/finance/ledger', { method: 'PATCH', headers: armadaApiJsonHeaders(), body: JSON.stringify({ spaceId: payrollAcctSpaceId(), expenseDoc: patch }) }, 30000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || ('HTTP ' + res.status));
    payrollFinCache = data.ledger || payrollFinCache;
    payrollExpDocsState = { missingOnly: payrollExpDocsState.missingOnly, openKey: '', fileData: '', fileName: '', err: '', saving: false };
    payrollExpenseDocsRender(form);
  } catch (err) {
    if (save) save.disabled = false;
    const box2 = box.querySelector('#pr-doc-err');
    if (box2) box2.textContent = err && err.message ? err.message : 'Ошибка сохранения';
  }
}
