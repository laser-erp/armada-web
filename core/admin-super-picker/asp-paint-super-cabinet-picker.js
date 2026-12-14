/* Функции из admin-super-cabinet-picker.js (paintSuperCabinetPicker) — перенесено без изменений, фаза 7.4. Грузится ДО admin-super-cabinet-picker.js. */

function paintSuperCabinetPicker(box, opts) {
  if (!box) return;
  const onPick = opts && opts.onPick;
  const allowAll = !(opts && opts.allowAll === false);
  const allowNone = !(opts && opts.allowNone === false);
  const variant =
    opts && opts.variant === 'header'
      ? 'header'
      : opts && opts.variant === 'sidebar'
        ? 'sidebar'
        : 'inline';
  if (typeof isSuperAdmin !== 'function' || !isSuperAdmin()) {
    box.classList.remove('show');
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.classList.add('show');
  const inst = box.id || 'picker';
  const cur = state.adminOwnerFilter || 'all';
  const showTest = superAdminPickerShowTest();

  if (variant === 'header') {
    const listId = `super-cabinet-list-${inst}`;
    const qId = `super-cabinet-q-${inst}`;
    const buildList = (query) => {
      const list = superCabinetPickerSpaces({
        showTest: superAdminPickerShowTest(),
        allowAll,
        allowNone,
        query,
      });
      const c = state.adminOwnerFilter || 'all';
      return list
        .map((r) => {
          const on = r.id === c ? ' aria-current="true"' : '';
          return `<button type="button" class="super-cabinet-picker-item${r.id === c ? ' on' : ''}" data-space-id="${esc(r.id)}"${on}>${esc(superCabinetPickerLabel(r))}</button>`;
        })
        .join('');
    };
    box.innerHTML = `<div class="super-cabinet-picker super-cabinet-picker--header" data-inst="${esc(inst)}">
      <button type="button" class="super-cabinet-picker-trigger" id="super-cabinet-trigger-${esc(inst)}" aria-expanded="false" aria-controls="${esc(listId)}">Кабинет: ${esc(superCabinetHeaderTriggerLabel())} ▾</button>
      <div class="super-cabinet-picker-pop" id="${esc(listId)}" role="dialog" hidden>
        <input type="search" id="${esc(qId)}" class="super-cabinet-picker-q" placeholder="Поиск: название или ИНН" autocomplete="off" enterkeyhint="search" />
        <label class="check super-cabinet-picker-test-wrap"><input type="checkbox" class="super-cabinet-picker-test" ${showTest ? 'checked' : ''}/> Показать тестовые</label>
        <div class="super-cabinet-picker-items">${buildList('')}</div>
      </div>
    </div>`;
    const trigger = box.querySelector('.super-cabinet-picker-trigger');
    const pop = box.querySelector('.super-cabinet-picker-pop');
    const qEl = box.querySelector('.super-cabinet-picker-q');
    const items = box.querySelector('.super-cabinet-picker-items');
    const closePop = () => {
      if (!pop || !trigger) return;
      pop.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    };
    const openPop = () => {
      if (!pop || !trigger) return;
      pop.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      if (qEl) {
        qEl.value = '';
        if (items) items.innerHTML = buildList('');
        qEl.focus();
      }
    };
    if (trigger) {
      trigger.textContent = `Кабинет: ${superCabinetHeaderTriggerLabel()} ▾`;
      trigger.onclick = (e) => {
        e.stopPropagation();
        if (pop.hidden) openPop();
        else closePop();
      };
    }
    if (!box.dataset.headerPickerDocWired) {
      box.dataset.headerPickerDocWired = '1';
      document.addEventListener('click', (e) => {
        if (!box.contains(e.target)) closePop();
      });
    }
    if (items && !box.dataset.headerPickerWired) {
      box.dataset.headerPickerWired = '1';
      box.addEventListener('click', (e) => {
        const t = e.target;
        if (t && t.classList && t.classList.contains('super-cabinet-picker-item')) {
          applySuperAdminOwnerFilter(t.dataset.spaceId, onPick);
          closePop();
          if (typeof updateAdminChrome === 'function') updateAdminChrome();
          if (typeof renderAdmin === 'function') renderAdmin();
          return;
        }
        if (t && t.classList && t.classList.contains('super-cabinet-picker-test')) {
          setSuperAdminPickerShowTest(!!t.checked);
          if (items) items.innerHTML = buildList(qEl ? qEl.value : '');
          return;
        }
      });
      box.addEventListener('input', (e) => {
        const t = e.target;
        if (t && t.classList && t.classList.contains('super-cabinet-picker-q') && items) {
          items.innerHTML = buildList(t.value);
        }
      });
    } else if (items) {
      items.innerHTML = buildList(qEl ? qEl.value : '');
      if (trigger) trigger.textContent = `Кабинет: ${superCabinetHeaderTriggerLabel()} ▾`;
    }
    return;
  }

  const rows = superCabinetPickerSpaces({ showTest, allowAll, allowNone, query: '' });
  const optsHtml = rows
    .map((r) => {
      const sel = r.id === cur ? ' selected' : '';
      return `<option value="${esc(r.id)}"${sel}>${esc(superCabinetPickerLabel(r))}</option>`;
    })
    .join('');
  const hint =
    variant === 'sidebar'
      ? 'Справочник и заказы выбранного кабинета.'
      : 'Кабинет справочника и парка. «ИП Нечаев», «МБН» — другие перевозчики, не контрагенты Армады.';
  const labelRow =
    variant === 'sidebar'
      ? `<span class="super-cabinet-picker-label super-cabinet-picker-label--sr">Кабинет</span>`
      : `<label class="super-cabinet-picker-label" for="super-cabinet-q-${esc(inst)}">Кабинет перевозчика</label>`;
  const morePanel = `<details class="super-cabinet-picker-more">
      <summary class="super-cabinet-picker-more-btn" aria-label="Дополнительно"><span class="super-cabinet-picker-more-ico" aria-hidden="true">⋮</span></summary>
      <div class="super-cabinet-picker-more-panel">
        <label class="check super-cabinet-picker-test-wrap"><input type="checkbox" class="super-cabinet-picker-test" ${showTest ? 'checked' : ''}/> Показать тестовые</label>
        <p class="hint super-cabinet-picker-hint">${hint}</p>
      </div>
    </details>`;
  box.innerHTML = `<div class="super-cabinet-picker super-cabinet-picker--${variant}" data-inst="${esc(inst)}">
    ${labelRow}
    <div class="super-cabinet-picker-row">
      <input type="search" id="super-cabinet-q-${esc(inst)}" class="super-cabinet-picker-q" placeholder="Поиск: название или ИНН" autocomplete="off" enterkeyhint="search" />
      <select id="super-cabinet-sel-${esc(inst)}" class="super-cabinet-picker-sel" size="1" aria-label="Кабинет перевозчика">${optsHtml}</select>
      ${morePanel}
    </div>
  </div>`;
  const root = box.querySelector('.super-cabinet-picker');
  const qEl = box.querySelector('.super-cabinet-picker-q');
  const sel = box.querySelector('.super-cabinet-picker-sel');
  const testCb = box.querySelector('.super-cabinet-picker-test');
  if (!root || !sel) return;

  const refill = (query) => {
    const list = superCabinetPickerSpaces({
      showTest: superAdminPickerShowTest(),
      allowAll,
      allowNone,
      query,
    });
    const c = state.adminOwnerFilter || 'all';
    sel.innerHTML = list
      .map((r) => {
        const on = r.id === c ? ' selected' : '';
        return `<option value="${esc(r.id)}"${on}>${esc(superCabinetPickerLabel(r))}</option>`;
      })
      .join('');
    sel.value = c;
    sel.size = 1;
  };

  refill('');
  sel.value = cur;

  if (!box.dataset.pickerWired) {
    box.dataset.pickerWired = '1';
    box.addEventListener('change', (e) => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('super-cabinet-picker-test')) {
        setSuperAdminPickerShowTest(!!t.checked);
        const qv = qEl ? qEl.value : '';
        refill(qv);
        return;
      }
      if (t && t.classList && t.classList.contains('super-cabinet-picker-sel')) {
        applySuperAdminOwnerFilter(t.value, onPick);
        if (typeof updateAdminChrome === 'function') updateAdminChrome();
        if (typeof renderAdmin === 'function') renderAdmin();
      }
    });
    box.addEventListener('input', (e) => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('super-cabinet-picker-q')) {
        refill(t.value);
      }
    });
  } else if (qEl) {
    qEl.value = '';
  }
}
