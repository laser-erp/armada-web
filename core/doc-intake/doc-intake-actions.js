/* Действия черновика: создать заказ, привязать к заказу, создать расход. */
async function docIntakeCreateOrder(item) {
  if (typeof openAdminCreateScreen !== 'function') { alert('Форма заказа недоступна'); return; }
  await openAdminCreateScreen();
  const f = item.fields || {};
  const modeEl = document.getElementById('create-exec-mode');
  const fake = {
    customer: f.customer || '', customerInn: f.inn || '',
    loadingAddress: f.load || '', unloadingAddress: f.unload || '',
    loadingContactName: f.contactName || '', loadingContactPhone: f.contactPhone || '',
    contactName: f.contactName || '', contactPhone: f.contactPhone || '',
    cargoDescription: f.cargo || '', tripPrice: f.price || '', priceForClient: f.price || '',
    executorType: modeEl ? modeEl.value : 'own', createdAt: new Date().toISOString(),
  };
  if (typeof fillCreateFormFromOrder === 'function') fillCreateFormFromOrder(fake);
  if (f.price) {
    const clientEl = document.getElementById('create-price-client');
    if (clientEl) { clientEl.value = String(f.price); clientEl.dataset.auto = '0'; }
    const tripEl = document.getElementById('create-trip-price');
    if (tripEl) tripEl.value = String(f.price);
  }
  const dateEl = document.getElementById('create-vehicle-date');
  if (dateEl && f.date) dateEl.value = docIntakeDateRu(f.date);
  const timeEl = document.getElementById('create-vehicle-time');
  if (timeEl && f.time) timeEl.value = f.time;
}

function docIntakeOrderCandidates() {
  const sid = docIntakeSpaceId();
  let orders = (state.orders || []).filter((o) => o && (!sid || !o.spaceId || o.spaceId === sid));
  if (!orders.length) orders = (state.orders || []).slice();
  return orders.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function docIntakeOpenOrderPicker(item, mode) {
  docIntakeEnsureStyles();
  const existing = document.getElementById('doc-intake-order-picker');
  if (existing) existing.remove();
  const orders = docIntakeOrderCandidates();
  const ov = document.createElement('div');
  ov.className = 'di-overlay';
  ov.id = 'doc-intake-order-picker';
  ov.innerHTML = `<div class="di-dialog" role="dialog" aria-modal="true" aria-labelledby="di-order-title">
    <h2 id="di-order-title">${mode === 'doc' ? 'Сохранить как документ заказа' : 'Привязать к заказу'}</h2>
    <p class="hint">Найдите заказ по номеру, заказчику или адресу и нажмите на него.</p>
    <div class="di-kind-row"><input id="di-order-search" type="search" placeholder="№ заказа, заказчик, адрес" style="flex:1 1 260px;min-height:40px"></div>
    <div class="di-order-list" data-di-orders></div>
    <p class="di-msg error" data-di-order-err></p>
    <div class="di-foot"><button type="button" class="secondary" data-di-order-close>Отмена</button></div>
  </div>`;
  document.body.appendChild(ov);
  const searchEl = ov.querySelector('#di-order-search');
  const listEl = ov.querySelector('[data-di-orders]');
  const errEl = ov.querySelector('[data-di-order-err]');
  const render = () => {
    const q = String((searchEl && searchEl.value) || '').trim().toLowerCase();
    const hits = orders.filter((o) => {
      if (!q) return true;
      const text = [o.sequentialNumber, o.customer, o.loadingAddress, o.unloadingAddress].map((x) => String(x == null ? '' : x)).join(' ').toLowerCase();
      return text.includes(q);
    }).slice(0, 20);
    listEl.innerHTML = hits.length
      ? hits.map((o) => `<button type="button" class="di-order" data-di-order-id="${esc(o.id)}"><b>№${esc(o.sequentialNumber || '—')} · ${esc(o.customer || '—')}</b><span class="hint">${esc([o.loadingAddress, o.unloadingAddress].filter(Boolean).join(' → '))}</span></button>`).join('')
      : '<p class="hint">Заказы не найдены. Измените поиск.</p>';
    listEl.querySelectorAll('[data-di-order-id]').forEach((b) => b.addEventListener('click', async () => {
      const order = orders.find((o) => String(o.id) === b.dataset.diOrderId);
      if (!order) return;
      errEl.textContent = '';
      try {
        const data = await docIntakePatch(item.id, {
          orderId: order.id, orderNumber: String(order.sequentialNumber || ''),
          orderCustomer: String(order.customer || ''), status: 'linked',
          target: mode === 'doc' ? 'order_document' : 'order',
        });
        const updated = Object.assign({}, item, data.item || {});
        ov.remove();
        docIntakeApplyItem(updated);
        if (typeof docIntakeOpenDraft === 'function') docIntakeOpenDraft(updated);
      } catch (err) {
        errEl.textContent = err && err.message ? err.message : 'Не удалось привязать заказ';
      }
    }));
  };
  render();
  if (searchEl) {
    searchEl.addEventListener('input', render);
    searchEl.focus();
  }
  const closeBtn = ov.querySelector('[data-di-order-close]');
  if (closeBtn) closeBtn.addEventListener('click', () => ov.remove());
  ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
}

function docIntakeExpenseFormHtml(item) {
  const f = item.fields || {};
  const sid = docIntakeSpaceId();
  let vehicles = (state.vehicles || []).filter((v) => v && (!sid || !v.spaceId || v.spaceId === sid));
  if (!vehicles.length) vehicles = (state.vehicles || []).slice();
  const plateOpts = ['<option value="">Общие (без машины)</option>']
    .concat(vehicles.slice(0, 300).map((v) => `<option value="${esc(v.plate || '')}" data-vehicle-id="${esc(v.id || '')}">${esc([v.plate, v.name || v.model].filter(Boolean).join(' · '))}</option>`)).join('');
  const amount = f.sum != null ? f.sum : (f.amount != null ? f.amount : '');
  const dateIso = docIntakeDateIso(f.date) || new Date().toISOString().slice(0, 10);
  const name = f.name || f.cargo || item.kindLabel || 'Документ';
  return `<div class="di-dialog" role="dialog" aria-modal="true" aria-labelledby="di-expense-title">
    <h2 id="di-expense-title">Создать расход</h2>
    <p class="hint">Расход появится в «Бухгалтерия → Расходы и авансы». Файл чека/акта прикрепится к расходу.</p>
    <div class="di-fields">
      <div class="di-field di-wide"><label for="di-exp-vehicle">Машина</label><select id="di-exp-vehicle">${plateOpts}</select></div>
      <div class="di-field"><label for="di-exp-amount">Сумма, ₽</label><input id="di-exp-amount" inputmode="decimal" value="${esc(amount == null ? '' : String(amount))}"></div>
      <div class="di-field"><label for="di-exp-date">Дата</label><input id="di-exp-date" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${esc(docIntakeDateRu(dateIso))}"></div>
      <div class="di-field di-wide"><label for="di-exp-supplier">Поставщик / исполнитель</label><input id="di-exp-supplier" value="${esc(f.supplier || '')}"></div>
      <div class="di-field di-wide"><label for="di-exp-name">Наименование</label><input id="di-exp-name" value="${esc(name)}"></div>
    </div>
    <p class="di-msg error" data-di-exp-err></p>
    <div class="di-foot"><button type="button" class="primary" data-di-exp-save>Записать расход</button>
      <button type="button" class="secondary" data-di-exp-cancel>Отмена</button></div>
  </div>`;
}

function docIntakeOpenExpenseForm(item) {
  docIntakeEnsureStyles();
  const old = document.getElementById('doc-intake-expense');
  if (old) old.remove();
  const ov = document.createElement('div');
  ov.className = 'di-overlay';
  ov.id = 'doc-intake-expense';
  ov.innerHTML = docIntakeExpenseFormHtml(item);
  document.body.appendChild(ov);
  const errEl = ov.querySelector('[data-di-exp-err]');
  const cancel = ov.querySelector('[data-di-exp-cancel]');
  if (cancel) cancel.addEventListener('click', () => ov.remove());
  ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
  const save = ov.querySelector('[data-di-exp-save]');
  if (!save) return;
  save.addEventListener('click', async () => {
    errEl.textContent = '';
    const amountRaw = String((ov.querySelector('#di-exp-amount') || {}).value || '').replace(/\s+/g, '').replace(',', '.');
    const amount = Number(amountRaw);
    if (!(amount > 0)) { errEl.textContent = 'Укажите сумму расхода'; return; }
    const vehicleSel = ov.querySelector('#di-exp-vehicle');
    const vehicleId = vehicleSel && vehicleSel.selectedOptions && vehicleSel.selectedOptions[0] ? vehicleSel.selectedOptions[0].dataset.vehicleId || '' : '';
    save.disabled = true;
    try {
      const data = await docIntakeCreateExpense(item.id, {
        vehiclePlate: vehicleSel ? vehicleSel.value : '', vehicleId, amount,
        date: (ov.querySelector('#di-exp-date') || {}).value || '',
        supplier: (ov.querySelector('#di-exp-supplier') || {}).value || '',
        name: (ov.querySelector('#di-exp-name') || {}).value || '',
      });
      const updated = Object.assign({}, item, data.item || {});
      if (data.item) {
        updated.message = data.linked
          ? (data.item.message || updated.message)
          : (data.fileAttached ? 'Расход создан.' : 'Расход создан, но файл больше 900 КБ и не вложен в расход — он доступен в приёме документа.');
      }
      ov.remove();
      docIntakeApplyItem(updated);
      if (typeof docIntakeOpenDraft === 'function') docIntakeOpenDraft(updated);
    } catch (err) {
      save.disabled = false;
      errEl.textContent = err && err.message ? err.message : 'Не удалось создать расход';
    }
  });
}
