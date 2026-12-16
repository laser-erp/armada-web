/* АРМАДА customer-portal — блок 18: вкладка «Контрагенты» — полноценный справочник ГО/ГП (16.12, Евгений:
 * «Нужна отдельная вкладка. И по каждому должны заполняться все данные. Должен быть полноценный справочник.»)
 *  - список всех контрагентов заказчика (роли: грузоотправитель / грузополучатель), поиск, фильтр по роли;
 *  - карточка: роль, название, ИНН, КПП, ОГРН, адрес, руководитель, контактное лицо, телефон, email; отметка полноты;
 *  - добавление/правка/удаление; «Найти по ИНН» (ЕГРЮЛ) и «Сверить с ФНС»; «В заявку» — подставить в форму заявки;
 *  - хранение — на компании заказчика: POST/DELETE /customer/counterparties (API), список приходит в /state.
 * Зависимости из других модулей: $, resolveCustomerPortalCompany, findCompanyById, currentCustomer, isValidInn,
 * formatPhone, lookupPartyByInn, custPartyApplySaved, setCustomerPortalTab, armadaConfirm, API_BASE, armadaApiToken.
 */
var CUST_CP_ROLES = { shipper: 'Грузоотправитель', consignee: 'Грузополучатель' };
var CUST_CP_FIELD_LABELS = {
  role: 'роль', name: 'название', inn: 'ИНН', kpp: 'КПП', ogrn: 'ОГРН', address: 'адрес',
  director: 'руководитель', contactName: 'контактное лицо', contactPhone: 'телефон', email: 'email',
};
var CUST_CP_FIELDS = {
  role: 'cpdir-role', name: 'cpdir-name', inn: 'cpdir-inn', kpp: 'cpdir-kpp', ogrn: 'cpdir-ogrn',
  address: 'cpdir-address', director: 'cpdir-director', email: 'cpdir-email',
  contactName: 'cpdir-contact-name', contactPhone: 'cpdir-contact-phone',
};
var custCpState = { formOpen: false, editingId: '', filter: 'all', query: '', status: '', statusKind: '', verify: { at: '', status: '', source: '' } };

function custCpEl(id) { return (typeof $ === 'function' ? $('cpdir-' + id) : null) || document.getElementById('cpdir-' + id) || document.getElementById('cpdir-' + id.replace(/^cpdir-/, '')); }
function custCpByDom(id) { return (typeof $ === 'function' ? $(id) : null) || document.getElementById(id); }
function custCpEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function custCpDigits(v, max) { return String(v == null ? '' : v).replace(/\D/g, '').slice(0, max || 15); }
function custCpClean(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 400); }
function custCpDateLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
function custCpCompany() {
  try {
    if (typeof resolveCustomerPortalCompany === 'function') {
      const co = resolveCustomerPortalCompany();
      if (co) return co;
    }
    if (typeof currentCustomer !== 'undefined' && currentCustomer && typeof findCompanyById === 'function') {
      return findCompanyById(currentCustomer.companyId);
    }
  } catch (_) {}
  return null;
}
function custCpList() {
  const co = custCpCompany();
  const arr = co && Array.isArray(co.counterparties) ? co.counterparties.filter((x) => x && typeof x === 'object') : [];
  return arr.slice().sort((a, b) => {
    const ra = String(a.role || ''), rb = String(b.role || '');
    if (ra !== rb) return ra.localeCompare(rb);
    return String(a.name || '').localeCompare(String(b.name || ''), 'ru');
  });
}
/** Каких полей не хватает для полноценной карточки (КПП не требуется для ИП с 12-значным ИНН). */
function custCpMissing(item) {
  const it = item || {};
  const miss = [];
  if (!CUST_CP_ROLES[it.role]) miss.push('role');
  if (!custCpClean(it.name)) miss.push('name');
  const inn = custCpDigits(it.inn, 12);
  if (!inn) miss.push('inn');
  if (inn.length === 10 && !custCpDigits(it.kpp, 9)) miss.push('kpp');
  if (!custCpDigits(it.ogrn, 15)) miss.push('ogrn');
  if (!custCpClean(it.address)) miss.push('address');
  if (!custCpClean(it.director)) miss.push('director');
  if (!custCpClean(it.contactName)) miss.push('contactName');
  if (custCpDigits(it.contactPhone, 20).length < 10) miss.push('contactPhone');
  return miss;
}
function custCpMissingText(item) {
  const miss = custCpMissing(item);
  return miss.map((k) => CUST_CP_FIELD_LABELS[k] || k).join(', ');
}
/** Проверка формы: все данные заполнены и корректны. → {ok, errors:[]} */
function custCpValidate(data) {
  const d = data || {};
  const errors = [];
  if (!CUST_CP_ROLES[d.role]) errors.push('Выберите роль: грузоотправитель или грузополучатель');
  if (!custCpClean(d.name)) errors.push('Укажите название организации (или ФИО)');
  const inn = custCpDigits(d.inn, 12);
  if (!inn) errors.push('Укажите ИНН');
  else if (inn.length !== 10 && inn.length !== 12) errors.push('ИНН — 10 цифр (юрлицо) или 12 (ИП/физлицо)');
  else if (typeof isValidInn === 'function' && !isValidInn(inn)) errors.push('ИНН не проходит проверку контрольной суммы');
  const kpp = custCpDigits(d.kpp, 9);
  if (inn.length === 10) {
    if (!kpp) errors.push('Укажите КПП (9 цифр)');
    else if (kpp.length !== 9) errors.push('КПП — 9 цифр');
  } else if (kpp && kpp.length !== 9) errors.push('КПП — 9 цифр (или оставьте пустым для ИП)');
  const ogrn = custCpDigits(d.ogrn, 15);
  if (!ogrn) errors.push('Укажите ОГРН (13 цифр) или ОГРНИП (15 цифр)');
  else if (ogrn.length !== 13 && ogrn.length !== 15) errors.push('ОГРН — 13 цифр, ОГРНИП — 15 цифр');
  if (!custCpClean(d.address)) errors.push('Укажите адрес');
  if (!custCpClean(d.director)) errors.push('Укажите руководителя');
  const phone = custCpDigits(d.contactPhone, 20);
  if (!phone) errors.push('Укажите контактное лицо и телефон');
  else if (phone.length < 10) errors.push('Телефон — не короче 10 цифр');
  if (!custCpClean(d.contactName)) errors.push('Укажите контактное лицо');
  const email = custCpClean(d.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Проверьте email');
  return { ok: errors.length === 0, errors };
}
/** Данные формы → объект контрагента (для API). */
function custCpFormData() {
  const val = (id) => { const el = custCpByDom(id); return el ? String(el.value || '').trim() : ''; };
  return {
    role: val(CUST_CP_FIELDS.role) || 'consignee',
    name: custCpClean(val(CUST_CP_FIELDS.name), 300),
    inn: custCpDigits(val(CUST_CP_FIELDS.inn), 12),
    kpp: custCpDigits(val(CUST_CP_FIELDS.kpp), 9),
    ogrn: custCpDigits(val(CUST_CP_FIELDS.ogrn), 15),
    address: custCpClean(val(CUST_CP_FIELDS.address), 400),
    director: custCpClean(val(CUST_CP_FIELDS.director), 200),
    email: custCpClean(val(CUST_CP_FIELDS.email), 120),
    contactName: custCpClean(val(CUST_CP_FIELDS.contactName), 120),
    contactPhone: (() => { const p = val(CUST_CP_FIELDS.contactPhone); return typeof formatPhone === 'function' ? formatPhone(p) : p; })(),
  };
}
/** Заполнить поля формы значениями (пустые — очистить). */
function custCpFillForm(data) {
  const d = data || {};
  Object.keys(CUST_CP_FIELDS).forEach((k) => {
    const el = custCpByDom(CUST_CP_FIELDS[k]);
    if (el) el.value = d[k] == null ? '' : String(d[k]);
  });
}
/** Подстановка данных ЕГРЮЛ: пустые поля — всегда; overwrite=true — заменить все (кроме контактов). */
function custCpLookupFill(data, fresh, opts) {
  const d = Object.assign({}, data || {});
  const f = fresh || {};
  const ow = !!(opts && opts.overwrite);
  const map = [['name', 'name'], ['inn', 'inn'], ['kpp', 'kpp'], ['ogrn', 'ogrn'], ['address', 'address'], ['director', 'director']];
  map.forEach(([k, fk]) => {
    const fv = custCpClean(f[fk], k === 'inn' || k === 'kpp' || k === 'ogrn' ? 15 : 400);
    if (!fv) return;
    if (ow || !custCpClean(d[k])) d[k] = fv;
  });
  return d;
}
function custCpPayload(data, id) {
  const p = {
    role: data.role, name: data.name, inn: data.inn, kpp: data.kpp, ogrn: data.ogrn,
    address: data.address, director: data.director, email: data.email || '',
    contactName: data.contactName, contactPhone: data.contactPhone,
  };
  if (id) p.id = id;
  if (custCpState.verify && custCpState.verify.at) {
    p.verifiedAt = custCpState.verify.at;
    p.verifyStatus = custCpState.verify.status || 'ok';
    p.verifySource = custCpState.verify.source || 'egrul';
  }
  return p;
}
function custCpSetStatus(text, kind) {
  custCpState.status = text || '';
  custCpState.statusKind = kind || '';
}
async function custCpRequest(method, path, body) {
  if (typeof ensureCustomerPortalApiToken === 'function') await ensureCustomerPortalApiToken();
  const base = (typeof API_BASE !== 'undefined' && API_BASE) ? API_BASE : '';
  const token = typeof armadaApiToken === 'function' ? armadaApiToken() : '';
  if (!base || !token) throw new Error('Нет связи с сервером — войдите заново');
  // 16.12: без тела (DELETE) Content-Type не ставим — иначе Fastify отвечает «Body cannot be empty when content-type is set…»
  const headers = { Accept: 'application/json', Authorization: 'Bearer ' + token };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.message || data.error || ('Ошибка сервера (' + res.status + ')'));
  return data;
}
function custCpApplyServerList(list) {
  const co = custCpCompany();
  if (co && Array.isArray(list)) co.counterparties = list;
  if (typeof custPartyRefreshList === 'function') { custPartyRefreshList('shipper'); custPartyRefreshList('consignee'); }
}
async function custCpSave() {
  const data = custCpFormData();
  const check = custCpValidate(data);
  if (!check.ok) { custCpSetStatus(check.errors.join('; '), 'err'); renderCustomerCounterpartiesTab(); return; }
  const payload = custCpPayload(data, custCpState.editingId || undefined);
  try {
    custCpSetStatus('Сохраняю…', '');
    renderCustomerCounterpartiesTab();
    const res = await custCpRequest('POST', '/customer/counterparties', { counterparty: payload });
    if (res.counterparties) custCpApplyServerList(res.counterparties);
    custCpState.formOpen = false; custCpState.editingId = ''; custCpState._draft = null; custCpState.verify = { at: '', status: '', source: '' };
    custCpSetStatus('Контрагент сохранён в справочнике.', 'ok');
  } catch (e) {
    custCpSetStatus('Не сохранилось: ' + (e.message || e), 'err');
  }
  renderCustomerCounterpartiesTab();
}
async function custCpDelete(id) {
  const item = custCpList().find((x) => String(x.id) === String(id));
  if (!item) return;
  const ok = typeof armadaConfirm === 'function'
    ? await armadaConfirm({ title: 'Удалить контрагента?', message: `Удалить «${item.name || item.inn}» из справочника? В уже поданных заявках данные останутся.`, okLabel: 'Удалить', cancelLabel: 'Отмена' })
    : (typeof confirm === 'function' ? confirm('Удалить контрагента «' + (item.name || item.inn) + '»?') : false);
  if (!ok) return;
  try {
    custCpSetStatus('Удаляю…', '');
    renderCustomerCounterpartiesTab();
    const res = await custCpRequest('DELETE', '/customer/counterparties/' + encodeURIComponent(id));
    if (res.counterparties) custCpApplyServerList(res.counterparties);
    else {
      const co = custCpCompany();
      if (co && Array.isArray(co.counterparties)) co.counterparties = co.counterparties.filter((x) => String(x && x.id) !== String(id));
      if (typeof custPartyRefreshList === 'function') { custPartyRefreshList('shipper'); custPartyRefreshList('consignee'); }
    }
    if (custCpState.editingId === String(id)) { custCpState.formOpen = false; custCpState.editingId = ''; }
    custCpSetStatus('Контрагент удалён из справочника.', 'ok');
  } catch (e) {
    custCpSetStatus('Не удалилось: ' + (e.message || e), 'err');
  }
  renderCustomerCounterpartiesTab();
}
function custCpUse(id) {
  const item = custCpList().find((x) => String(x.id) === String(id));
  if (!item || !CUST_CP_ROLES[item.role]) return;
  const role = item.role;
  const sameEl = custCpByDom(role === 'shipper' ? 'cust-shipper-same' : 'cust-consignee-same');
  if (sameEl && sameEl.checked) {
    sameEl.checked = false;
    if (typeof sameEl.onchange === 'function') { try { sameEl.onchange(); } catch (_) {} }
  }
  if (typeof custPartyApplySaved === 'function') custPartyApplySaved(role, item);
  if (role === 'shipper') {
    const ph = custCpByDom('cust-shipper-phone');
    if (ph && !ph.value && item.contactPhone) ph.value = item.contactPhone;
  }
  custCpState.formOpen = false; custCpState.editingId = ''; custCpState._draft = null;
  if (typeof setCustomerPortalTab === 'function') setCustomerPortalTab('new');
  setTimeout(() => {
    const el = document.querySelector(role === 'shipper' ? '[data-cust-step="route"]' : '[data-cust-step="consignee"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
}
function custCpOpenForm(id) {
  const item = id ? custCpList().find((x) => String(x.id) === String(id)) : null;
  custCpState.formOpen = true;
  custCpState.editingId = item ? String(item.id) : '';
  custCpState.verify = item && item.verifiedAt ? { at: item.verifiedAt, status: item.verifyStatus || 'ok', source: item.verifySource || 'egrul' } : { at: '', status: '', source: '' };
  custCpSetStatus('', '');
  const role = custCpState.filter === 'shipper' ? 'shipper' : (custCpState.filter === 'consignee' ? 'consignee' : 'consignee');
  custCpState._draft = item ? {
    role: item.role || 'consignee', name: item.name || '', inn: item.inn || '', kpp: item.kpp || '', ogrn: item.ogrn || '',
    address: item.address || '', director: item.director || '', email: item.email || '', contactName: item.contactName || '', contactPhone: item.contactPhone || '',
  } : { role };
  renderCustomerCounterpartiesTab();
  const nameEl = custCpByDom(CUST_CP_FIELDS.name);
  if (nameEl && nameEl.focus) nameEl.focus();
}
async function custCpLookup(overwrite) {
  const data = custCpFormData();
  const inn = custCpDigits((custCpByDom(CUST_CP_FIELDS.inn) || {}).value, 12);
  if (!inn || (inn.length !== 10 && inn.length !== 12)) { custCpSetStatus('Введите ИНН (10 или 12 цифр) и нажмите «Найти по ИНН».', 'err'); renderCustomerCounterpartiesTab(); return; }
  if (typeof lookupPartyByInn !== 'function') { custCpSetStatus('Поиск по ИНН недоступен.', 'err'); renderCustomerCounterpartiesTab(); return; }
  try {
    custCpSetStatus('Ищу в ЕГРЮЛ…', '');
    renderCustomerCounterpartiesTab();
    const party = await lookupPartyByInn(inn);
    const merged = custCpLookupFill(data, party, { overwrite: !!overwrite });
    custCpFillForm(merged);
    if (party) {
      custCpState.verify = { at: new Date().toISOString(), status: 'ok', source: 'egrul' };
      const emptyLeft = custCpMissing(Object.assign({}, custCpFormData(), { role: data.role || 'consignee' }));
      const addrNow = custCpClean(merged.address);
      const addrRegionOnly = !!(addrNow && addrNow.length <= 40 && !/[0-9]/.test(addrNow));
      const addrHint = addrRegionOnly ? ' Адрес из ЕГРЮЛ неполный (только регион) — впишите улицу и дом.' : '';
      custCpSetStatus((overwrite
        ? 'Данные сверены с ФНС и обновлены — проверьте контактное лицо и телефон, затем «Сохранить».'
        : (emptyLeft.length ? 'Найдено в ЕГРЮЛ; осталось заполнить: ' + custCpMissingText(Object.assign({}, custCpFormData(), { role: data.role || 'consignee' })) + '.'
          : 'Найдено в ЕГРЮЛ — все данные заполнены, проверьте и нажмите «Сохранить».')) + addrHint, 'ok');
      renderCustomerCounterpartiesTab();
      return;
    }
  } catch (e) {
    custCpSetStatus('ЕГРЮЛ: ' + (e.message || e), 'err');
  }
  renderCustomerCounterpartiesTab();
}
function renderCustomerCounterpartiesTab() {
  const host = custCpByDom('cust-counterparties-host');
  if (!host) return;
  // при перерисовке открытой формы — сохранить введённое, чтобы не потерять при ошибке/поиске
  if (custCpState.formOpen && custCpByDom('cpdir-name')) {
    custCpState._draft = Object.assign({}, custCpState._draft || {}, custCpFormData());
  }
  const co = custCpCompany();
  if (!co) { host.innerHTML = '<p class="hint">Кабинет заказчика не найден — обновите страницу или войдите заново.</p>'; return; }
  const all = custCpList();
  const q = String(custCpState.query || '').trim().toLowerCase();
  const shown = all.filter((x) => {
    if (custCpState.filter !== 'all' && x.role !== custCpState.filter) return false;
    if (!q) return true;
    return [x.name, x.inn, x.kpp, x.ogrn, x.address, x.director, x.contactName, x.contactPhone, x.email].some((v) => String(v || '').toLowerCase().includes(q));
  });
  const roleOpts = Object.keys(CUST_CP_ROLES).map((r) => `<option value="${r}"${(custCpState.filter === r ? ' selected' : '')}>${custCpEsc(CUST_CP_ROLES[r])}</option>`).join('');
  const formRoleOpts = Object.keys(CUST_CP_ROLES).map((r) => `<option value="${r}">${custCpEsc(CUST_CP_ROLES[r])}</option>`).join('');
  const cards = shown.length ? shown.map((it) => {
    const miss = custCpMissing(it);
    const roleLabel = CUST_CP_ROLES[it.role] || it.role || '—';
    const badge = miss.length
      ? `<span class="cpdir-badge warn" title="Не заполнено: ${custCpEsc(custCpMissingText(it))}">⚠ не всё заполнено: ${custCpEsc(custCpMissingText(it))}</span>`
      : '<span class="cpdir-badge ok">✓ все данные заполнены</span>';
    const verified = it.verifiedAt ? `<span class="cpdir-badge ok">✓ сверено с ФНС ${custCpEsc(custCpDateLabel(it.verifiedAt))}</span>` : '';
    const row = (label, val) => (val ? `<div class="cpdir-row"><span class="cpdir-lbl">${custCpEsc(label)}</span><span>${custCpEsc(val)}</span></div>` : '');
    return `<section class="card cpdir-card" data-cpdir-card="${custCpEsc(it.id || '')}">
      <div class="cpdir-head">
        <div><span class="chip">${custCpEsc(roleLabel)}</span> <strong>${custCpEsc(it.name || 'Без названия')}</strong></div>
        <div class="cpdir-badges">${badge} ${verified}</div>
      </div>
      ${row('ИНН', it.inn)}${row('КПП', it.kpp)}${row('ОГРН', it.ogrn)}${row('Адрес', it.address)}${row('Руководитель', it.director)}${row('Контакт', it.contactName)}${row('Телефон', it.contactPhone)}${row('Email', it.email)}
      <div class="cpdir-actions">
        <button type="button" class="primary" data-cpdir-use="${custCpEsc(it.id || '')}">В заявку</button>
        <button type="button" class="secondary" data-cpdir-edit="${custCpEsc(it.id || '')}">Изменить</button>
        <button type="button" class="secondary" data-cpdir-del="${custCpEsc(it.id || '')}">Удалить</button>
      </div>
    </section>`;
  }).join('') : `<p class="hint">${all.length ? 'Никого не найдено по фильтру.' : 'Справочник пока пуст. Добавьте грузоотправителя и грузополучателя — они будут подставляться в заявки, ЭТрН и ТН.'}</p>`;
  const statusHtml = custCpState.status ? `<p class="cpdir-status ${custCpState.statusKind === 'err' ? 'err' : (custCpState.statusKind === 'ok' ? 'ok' : '')}">${custCpEsc(custCpState.status)}</p>` : '';
  const formHtml = custCpState.formOpen ? `<section class="form-section cpdir-form" id="cpdir-form">
      <h2 class="form-section-title">${custCpState.editingId ? 'Изменить контрагента' : 'Новый контрагент'}</h2>
      <p class="hint">Заполните все поля — они уходят в заявку, ЭТрН и ТН. КПП можно не заполнять только для ИП (ИНН из 12 цифр).</p>
      <div class="form-fields">
        <label for="cpdir-role">Роль</label>
        <select id="cpdir-role">${formRoleOpts}</select>
        <div class="form-pair">
          <div><label for="cpdir-inn">ИНН</label><input id="cpdir-inn" inputmode="numeric" placeholder="10 или 12 цифр" /></div>
          <div><label for="cpdir-name">Название</label><input id="cpdir-name" placeholder="ООО «…» / ИП …" /></div>
        </div>
        <div class="form-pair">
          <div><label for="cpdir-kpp">КПП</label><input id="cpdir-kpp" inputmode="numeric" placeholder="9 цифр" /></div>
          <div><label for="cpdir-ogrn">ОГРН / ОГРНИП</label><input id="cpdir-ogrn" inputmode="numeric" placeholder="13 или 15 цифр" /></div>
        </div>
        <label for="cpdir-address">Адрес</label>
        <input id="cpdir-address" placeholder="Индекс, город, улица, дом" autocomplete="off" />
        <div class="form-pair">
          <div><label for="cpdir-director">Руководитель</label><input id="cpdir-director" placeholder="ФИО руководителя" /></div>
          <div><label for="cpdir-email">Email</label><input id="cpdir-email" inputmode="email" placeholder="для документов (если есть)" /></div>
        </div>
        <div class="form-pair">
          <div><label for="cpdir-contact-name">Контактное лицо</label><input id="cpdir-contact-name" placeholder="ФИО" /></div>
          <div><label for="cpdir-contact-phone">Телефон</label><input id="cpdir-contact-phone" inputmode="tel" placeholder="+7…" /></div>
        </div>
        <div class="cpdir-actions">
          <button type="button" class="secondary" id="cpdir-find">Найти по ИНН (ЕГРЮЛ)</button>
          <button type="button" class="secondary" id="cpdir-verify">Сверить с ФНС</button>
          <button type="button" class="primary" id="cpdir-save">Сохранить</button>
          <button type="button" class="secondary" id="cpdir-cancel">Отмена</button>
        </div>
      </div>
    </section>` : '';
  host.innerHTML = `<div class="cpdir-wrap">
    <div class="cpdir-top">
      <div>
        <h2 class="form-section-title" style="margin:0">Контрагенты</h2>
        <p class="hint" style="margin:4px 0 0">Справочник грузоотправителей и грузополучателей. В заявке выбираются из этого списка; данные подставляются в заявку, ЭТрН и ТН.</p>
      </div>
      <button type="button" class="primary" id="cpdir-add">+ Добавить контрагента</button>
    </div>
    <div class="cpdir-toolbar">
      <select id="cpdir-filter" aria-label="Фильтр по роли"><option value="all"${custCpState.filter === 'all' ? ' selected' : ''}>Все роли</option>${roleOpts}</select>
      <input id="cpdir-search" placeholder="Поиск: название, ИНН, адрес, контакт…" value="${custCpEsc(custCpState.query || '')}" />
    </div>
    ${statusHtml}
    ${formHtml}
    <div class="cpdir-list">${cards}</div>
  </div>`;
  const wire = (id, fn) => { const el = custCpByDom(id); if (el) el.onclick = fn; };
  wire('cpdir-add', () => custCpOpenForm(''));
  wire('cpdir-save', () => { void custCpSave(); });
  wire('cpdir-cancel', () => { custCpState.formOpen = false; custCpState.editingId = ''; custCpState._draft = null; custCpSetStatus('', ''); renderCustomerCounterpartiesTab(); });
  wire('cpdir-find', () => { void custCpLookup(false); });
  wire('cpdir-verify', () => { void custCpLookup(true); });
  const flt = custCpByDom('cpdir-filter');
  if (flt) flt.onchange = () => { custCpState.filter = flt.value || 'all'; renderCustomerCounterpartiesTab(); };
  const srch = custCpByDom('cpdir-search');
  if (srch) srch.oninput = () => {
    custCpState.query = srch.value || '';
    const pos = srch.selectionStart;
    renderCustomerCounterpartiesTab();
    const s2 = custCpByDom('cpdir-search');
    if (s2 && s2.focus) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (_) {} }
  };
  host.querySelectorAll('[data-cpdir-use]').forEach((b) => { b.onclick = () => custCpUse(b.getAttribute('data-cpdir-use')); });
  host.querySelectorAll('[data-cpdir-edit]').forEach((b) => { b.onclick = () => custCpOpenForm(b.getAttribute('data-cpdir-edit')); });
  host.querySelectorAll('[data-cpdir-del]').forEach((b) => { b.onclick = () => { void custCpDelete(b.getAttribute('data-cpdir-del')); }; });
  // при открытой форме — подставить значения (черновик/запись)
  if (custCpState.formOpen) custCpFillForm(custCpState._draft || {});
}
