/* АРМАДА customer-portal — блок 18: вкладка «Контрагенты» — справочник ГО/ГП (Вариант A «как в Точке», 16.12).
 * Евгений 16.12: «Вариант А нравится», «Банковские реквизиты по желанию, можно и не заполнять»,
 * «А где заполнение по ИНН?» → в форме «Найти по ИНН» (ЕГРЮЛ) + «Сверить с ФНС».
 *  - список слева: поиск, фильтр по роли, строки с аватарами-инициалами, ИНН/КПП, бейдж «сверено», «⋮» (В заявку/Изменить/Удалить);
 *  - карточка справа: полные реквизиты + «Банковские реквизиты» (Банк, БИК, Р/с, К/с — по желанию) + действия;
 *  - форма (модальное окно): основные данные + банковские реквизиты + «Найти по ИНН» / «Сверить с ФНС»;
 *  - «В заявку» подставляет реквизиты в форму заявки; при переходе на вкладку тур («окно сверху») закрывается;
 *  - хранение: company.counterparties (POST/DELETE /customer/counterparties), bank — как у компании: {bankName, bankBik, bankAccount, bankCorrAccount}.
 * Зависимости из других модулей: $, resolveCustomerPortalCompany, findCompanyById, currentCustomer, isValidInn,
 * formatPhone, lookupPartyByInn, custPartyApplySaved, setCustomerPortalTab, armadaConfirm, API_BASE, armadaApiToken.
 */
var CUST_CP_ROLES = { shipper: 'Грузоотправитель', consignee: 'Грузополучатель' };
var CUST_CP_FIELD_LABELS = {
  role: 'роль', name: 'название', inn: 'ИНН', kpp: 'КПП', ogrn: 'ОГРН', address: 'адрес',
  director: 'руководитель', contactName: 'контактное лицо', contactPhone: 'телефон', email: 'email',
};
var CUST_CP_FIELDS = {
  role: 'cpdir-role', inn: 'cpdir-inn', name: 'cpdir-name', kpp: 'cpdir-kpp', ogrn: 'cpdir-ogrn',
  email: 'cpdir-email', address: 'cpdir-address', director: 'cpdir-director',
  contactName: 'cpdir-contact-name', contactPhone: 'cpdir-contact-phone',
};
var CUST_CP_BANK_FIELDS = {
  bankName: 'cpdir-bank-name', bankBik: 'cpdir-bank-bik', bankAccount: 'cpdir-bank-acc', bankCorrAccount: 'cpdir-bank-corr',
};
var CUST_CP_BANK_LABELS = { bankName: 'Банк', bankBik: 'БИК', bankAccount: 'Р/с', bankCorrAccount: 'К/с' };
var custCpState = {
  selectedId: '', filter: 'all', query: '', status: '', statusKind: '',
  formOpen: false, editingId: '', draft: null, formStatus: '', formStatusKind: '', found: false,
  verify: { at: '', status: '', source: '' }, menuId: '', _docBound: false, _justOpened: false,
};

function custCpByDom(id) { return (typeof $ === 'function' ? $(id) : null) || document.getElementById(id); }
/** Совместимость: имя из первой версии блока (проверка «функции не пропадают», scripts/check-functions-moved.py). */
function custCpEl(id) { return custCpByDom(id); }
function custCpEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function custCpDigits(v, max) { return String(v == null ? '' : v).replace(/\D/g, '').slice(0, max || 20); }
/** Все цифры без усечения — для валидации длин (10-значный БИК/21-значный счёт должны отклоняться, а не обрезаться). */
function custCpRawDigits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
function custCpClean(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 400); }
/** Адрес — только регион/город (без улицы/дома)? Нужно, чтобы «Сверить с ФНС» не затирала полный адрес регионом. */
function custCpRegionOnlyAddress(addr) {
  const s = custCpClean(addr, 400);
  if (!s) return true;
  if (/\d/.test(s)) return false;
  if (/(ул\.|улиц|пр-?кт|проспект|переул|шоссе|проезд|набер|бульвар|площад|д\.\s|дом|корп|литер|офис|помещ|кварт|стр\.|владени)/i.test(s)) return false;
  return s.length < 60;
}
function custCpDateLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
function custCpInitials(name) {
  let s = custCpClean(name, 200);
  s = s.replace(/^(ООО|ОАО|ЗАО|ПАО|АО|ИП|ФГУП|МУП|ГУП)\s+/i, '').replace(/^[«"']+/, '');
  const m = s.match(/[A-Za-zА-Яа-яЁё]/);
  return m ? m[0].toUpperCase() : '—';
}
function custCpAvatarColor(role) { return role === 'shipper' ? '#d81f2a' : (role === 'consignee' ? '#2f6fed' : '#6b7280'); }
function custCpBank(item) {
  const it = item || {};
  const b = (it.bank && typeof it.bank === 'object') ? it.bank : it;
  return {
    bankName: custCpClean(b.bankName, 200),
    bankBik: custCpDigits(b.bankBik, 9),
    bankAccount: custCpDigits(b.bankAccount, 20),
    bankCorrAccount: custCpDigits(b.bankCorrAccount, 20),
  };
}
function custCpBankAny(b) { return !!(b && (b.bankName || b.bankBik || b.bankAccount || b.bankCorrAccount)); }
/** Банк «как введено» (без усечения) — только для валидации длин. */
function custCpBankRaw(item) {
  const it = item || {};
  const b = (it.bank && typeof it.bank === 'object') ? it.bank : it;
  return {
    bankName: custCpClean(b.bankName, 200),
    bankBik: custCpRawDigits(b.bankBik),
    bankAccount: custCpRawDigits(b.bankAccount),
    bankCorrAccount: custCpRawDigits(b.bankCorrAccount),
  };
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
/** Чего не хватает для полноценной карточки (КПП не нужен для ИП с 12-значным ИНН; email и банк — по желанию). */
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
/** Проверка формы: обязательные поля + форматы; банк — по желанию (если заполняется, то банк+БИК+р/с обязательны). */
function custCpValidate(data) {
  const d = data || {};
  const errors = [];
  if (!CUST_CP_ROLES[d.role]) errors.push('Выберите роль: грузоотправитель или грузополучатель');
  if (!custCpClean(d.name)) errors.push('Укажите название организации (или ФИО)');
  const inn = custCpRawDigits(d.inn);
  if (!inn) errors.push('Укажите ИНН');
  else if (inn.length !== 10 && inn.length !== 12) errors.push('ИНН — 10 цифр (юрлицо) или 12 (ИП/физлицо)');
  else if (typeof isValidInn === 'function' && !isValidInn(inn)) errors.push('ИНН не проходит проверку контрольной суммы');
  const kpp = custCpRawDigits(d.kpp);
  if (inn.length === 10) {
    if (!kpp) errors.push('Укажите КПП (9 цифр)');
    else if (kpp.length !== 9) errors.push('КПП — 9 цифр');
  } else if (kpp && kpp.length !== 9) errors.push('КПП — 9 цифр (или оставьте пустым для ИП)');
  const ogrn = custCpRawDigits(d.ogrn);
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
  // Банковские реквизиты — по желанию; если заполняются, то банк + БИК (9) + р/с (20); к/с — если указан, 20 цифр.
  // Длины проверяем по «сырым» цифрам: 10-значный БИК / 21-значный счёт — ошибка, а не молчаливое усечение.
  const bank = custCpBankRaw(d);
  if (custCpBankAny(bank)) {
    if (!bank.bankName) errors.push('Банковские реквизиты: укажите название банка (или очистите блок)');
    if (!bank.bankBik || bank.bankBik.length !== 9) errors.push('Банковские реквизиты: БИК — 9 цифр');
    if (!bank.bankAccount || bank.bankAccount.length !== 20) errors.push('Банковские реквизиты: расчётный счёт — 20 цифр');
    if (bank.bankCorrAccount && bank.bankCorrAccount.length !== 20) errors.push('Банковские реквизиты: корр. счёт — 20 цифр');
  }
  return { ok: errors.length === 0, errors };
}
/** Данные формы → объект контрагента. */
function custCpFormData() {
  const val = (id) => { const el = custCpByDom(id); return el ? String(el.value || '').trim() : ''; };
  const bank = {
    bankName: custCpClean(val(CUST_CP_BANK_FIELDS.bankName), 200),
    bankBik: custCpRawDigits(val(CUST_CP_BANK_FIELDS.bankBik)),
    bankAccount: custCpRawDigits(val(CUST_CP_BANK_FIELDS.bankAccount)),
    bankCorrAccount: custCpRawDigits(val(CUST_CP_BANK_FIELDS.bankCorrAccount)),
  };
  return {
    role: val(CUST_CP_FIELDS.role) || 'consignee',
    name: custCpClean(val(CUST_CP_FIELDS.name), 300),
    inn: custCpRawDigits(val(CUST_CP_FIELDS.inn)),
    kpp: custCpRawDigits(val(CUST_CP_FIELDS.kpp)),
    ogrn: custCpRawDigits(val(CUST_CP_FIELDS.ogrn)),
    address: custCpClean(val(CUST_CP_FIELDS.address), 400),
    director: custCpClean(val(CUST_CP_FIELDS.director), 200),
    email: custCpClean(val(CUST_CP_FIELDS.email), 120),
    contactName: custCpClean(val(CUST_CP_FIELDS.contactName), 120),
    contactPhone: (() => { const p = val(CUST_CP_FIELDS.contactPhone); return typeof formatPhone === 'function' ? formatPhone(p) : p; })(),
    bank,
  };
}
function custCpFillForm(data) {
  const d = data || {};
  Object.keys(CUST_CP_FIELDS).forEach((k) => {
    const el = custCpByDom(CUST_CP_FIELDS[k]);
    if (el) el.value = d[k] == null ? '' : String(d[k]);
  });
  const b = custCpBankRaw(d);
  Object.keys(CUST_CP_BANK_FIELDS).forEach((k) => {
    const el = custCpByDom(CUST_CP_BANK_FIELDS[k]);
    if (el) el.value = b[k] || '';
  });
}
/** Если банковские реквизиты пусты, а ИНН совпадает с нашей компанией — подставить банк из карточки компании. */
function custCpApplyCompanyBank(data) {
  const d = Object.assign({}, data || {});
  const b = custCpBankRaw(d);
  if (custCpBankAny(b)) return d;
  const co = custCpCompany();
  if (co && co.bank && d.inn && custCpRawDigits(co.inn) === custCpRawDigits(d.inn)) {
    d.bank = custCpBank(co);
  }
  return d;
}
/** Подстановка данных ЕГРЮЛ: пустые поля — всегда; overwrite=true — заменить реквизиты (контакты и банк не трогаем). */
function custCpLookupFill(data, fresh, opts) {
  const d = Object.assign({}, data || {});
  const f = fresh || {};
  const ow = !!(opts && opts.overwrite);
  const map = [['name', 'name'], ['inn', 'inn'], ['kpp', 'kpp'], ['ogrn', 'ogrn'], ['address', 'address'], ['director', 'director']];
  map.forEach(([k, fk]) => {
    const fv = custCpClean(f[fk], k === 'inn' || k === 'kpp' || k === 'ogrn' ? 15 : 400);
    if (!fv) return;
    // K2: при «Сверить с ФНС» не затираем уже заполненный полный адрес регионом —
    // ЕГРЮЛ отдаёт только регион, а checko мог быть недоступен (капча/таймаут/403).
    if (k === 'address' && ow && custCpClean(d.address) && custCpRegionOnlyAddress(fv) && !custCpRegionOnlyAddress(d.address)) return;
    if (ow || !custCpClean(d[k])) d[k] = fv;
  });
  return d;
}
function custCpPayload(data, id) {
  const p = {
    role: data.role, name: data.name, inn: data.inn, kpp: data.kpp, ogrn: data.ogrn,
    address: data.address, director: data.director, email: data.email || '',
    contactName: data.contactName, contactPhone: data.contactPhone,
    bank: custCpBankRaw(data),
  };
  if (id) p.id = id;
  // K2/S3: передаём verify-поля всегда; пустые = «сверка сброшена» (сервер очистит старую отметку).
  const v = custCpState.verify || {};
  p.verifiedAt = v.at || '';
  p.verifyStatus = v.at ? (v.status || 'ok') : '';
  p.verifySource = v.at ? (v.source || 'egrul') : '';
  return p;
}
/** S3: пользователь изменил реквизиты после сверки — старая отметка «сверено с ФНС» больше не действительна. */
function custCpResetVerifyOnEdit() {
  if (!custCpState.verify.at && !custCpState.found) return;
  custCpState.verify = { at: '', status: '', source: '' };
  custCpState.found = false;
  custCpRenderFoundChip();
  custCpSetFormStatus('Реквизиты изменены — нажмите «Сверить с ФНС», чтобы подтвердить.', '');
}
/** S4: ищем в справочнике другую запись той же роли с тем же ИНН (или названием, если ИНН нет) — дубль не создаём. */
function custCpFindDuplicate(data, excludeId) {
  const d = data || {};
  const role = d.role;
  const inn = custCpRawDigits(d.inn);
  const normName = (v) => custCpClean(v, 300).toLowerCase().replace(/[«»"'`]/g, '').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  const nameKey = normName(d.name);
  return custCpList().find((x) => {
    if (!x || String(x.id) === String(excludeId || '')) return false;
    if (x.role !== role) return false;
    if (inn) return custCpRawDigits(x.inn) === inn;
    return !!(nameKey && normName(x.name) === nameKey);
  }) || null;
}
/** K1: перед перерисовкой открытой формы сохраняем введённое в draft (иначе sync/SSE затирает поля). */
function custCpSnapshotFormDraft() {
  if (!custCpState.formOpen || !custCpByDom(CUST_CP_FIELDS.inn)) return;
  const src = custCpFormData();
  const cur = Object.assign({}, custCpState.draft || {});
  Object.keys(CUST_CP_FIELDS).forEach((k) => {
    if (custCpByDom(CUST_CP_FIELDS[k])) cur[k] = src[k];
  });
  if (Object.keys(CUST_CP_BANK_FIELDS).some((k) => custCpByDom(CUST_CP_BANK_FIELDS[k]))) cur.bank = src.bank;
  custCpState.draft = cur;
}
/** Закрыть обучающий тур («окно сверху»), когда уходим с вкладки «Новая заявка» (16.12, скрин Евгения). */
function custCpDismissOnboarding() {
  try {
    if (typeof endTour === 'function') endTour(true);
    else if (typeof destroyTour === 'function') destroyTour();
  } catch (_) {}
  try {
    document.body.classList.remove('onboard-active');
    document.querySelectorAll('.onboard-tooltip, .onboard-overlay, .onboard-welcome').forEach((e) => e.remove());
  } catch (_) {}
}
async function custCpRequest(method, path, body) {
  if (typeof ensureCustomerPortalApiToken === 'function') await ensureCustomerPortalApiToken();
  const base = (typeof API_BASE !== 'undefined' && API_BASE) ? API_BASE : '';
  const token = typeof armadaApiToken === 'function' ? armadaApiToken() : '';
  if (!base || !token) throw new Error('Нет связи с сервером — войдите заново');
  // без тела (DELETE) Content-Type не ставим — иначе Fastify отвечает «Body cannot be empty…»
  const headers = { Accept: 'application/json', Authorization: 'Bearer ' + token };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.message || data.error || ('Ошибка сервера (' + res.status + ')'));
  return data;
}
function custCpApplyServerList(list) {
  const co = custCpCompany();
  if (co && Array.isArray(list)) co.counterparties = list;
  if (typeof custPartyRefreshList === 'function') { custPartyRefreshList('shipper'); custPartyRefreshList('consignee'); }
}
function custCpSetStatus(text, kind) { custCpState.status = text || ''; custCpState.statusKind = kind || ''; }
function custCpSetFormStatus(text, kind) {
  custCpState.formStatus = text || '';
  custCpState.formStatusKind = kind || '';
  const el = custCpByDom('cpdir-form-status');
  if (el) { el.textContent = custCpState.formStatus; el.className = 'cpd-form-status' + (kind ? ' ' + kind : ''); el.hidden = !custCpState.formStatus; }
}
function custCpRenderFoundChip() {
  const el = custCpByDom('cpdir-found');
  if (el) el.hidden = !custCpState.found;
}
function custCpOpenForm(id) {
  const item = id ? custCpList().find((x) => String(x.id) === String(id)) : null;
  custCpState.formOpen = true;
  custCpState.editingId = item ? String(item.id) : '';
  custCpState.verify = item && item.verifiedAt ? { at: item.verifiedAt, status: item.verifyStatus || 'ok', source: item.verifySource || 'egrul' } : { at: '', status: '', source: '' };
  custCpState.found = !!(item && item.verifiedAt);
  custCpState.formStatus = ''; custCpState.formStatusKind = '';
  custCpState.menuId = '';
  const role = custCpState.filter === 'shipper' ? 'shipper' : 'consignee';
  custCpState.draft = item ? {
    role: item.role || 'consignee', name: item.name || '', inn: item.inn || '', kpp: item.kpp || '', ogrn: item.ogrn || '',
    address: item.address || '', director: item.director || '', email: item.email || '', contactName: item.contactName || '', contactPhone: item.contactPhone || '',
    bank: custCpBankRaw(item),
  } : { role, bank: { bankName: '', bankBik: '', bankAccount: '', bankCorrAccount: '' } };
  custCpState._justOpened = true; // K1: только что открыли форму — не подхватывать старые поля из DOM
  renderCustomerCounterpartiesTab();
  const focusEl = custCpByDom(CUST_CP_FIELDS.inn);
  if (focusEl && focusEl.focus) focusEl.focus();
}
function custCpCloseForm() {
  custCpState.formOpen = false; custCpState.editingId = ''; custCpState.draft = null;
  custCpState.formStatus = ''; custCpState.formStatusKind = ''; custCpState.found = false;
  custCpState.verify = { at: '', status: '', source: '' };
  renderCustomerCounterpartiesTab();
}
async function custCpSave() {
  const data = custCpApplyCompanyBank(custCpFormData());
  const check = custCpValidate(data);
  if (!check.ok) {
    custCpSetFormStatus(check.errors.join('; '), 'err');
    return;
  }
  // S4: не создаём дубль в выбранной роли (при смене роли / ИНН на уже существующего контрагента)
  const dup = custCpFindDuplicate(data, custCpState.editingId);
  if (dup) {
    const dupRole = CUST_CP_ROLES[dup.role] || 'контрагент';
    custCpSetFormStatus(`В роли «${dupRole}» уже есть ${custCpRawDigits(data.inn) ? 'контрагент с таким ИНН' : 'контрагент с таким названием'}: ${dup.name || dup.inn}. Откройте его для редактирования.`, 'err');
    return;
  }
  const wasEdit = !!custCpState.editingId;
  const payload = custCpPayload(data, custCpState.editingId || undefined);
  try {
    custCpSetFormStatus('Сохраняю…', '');
    const btn = custCpByDom('cpdir-save'); if (btn) btn.disabled = true;
    const res = await custCpRequest('POST', '/customer/counterparties', { counterparty: payload });
    if (res.counterparties) custCpApplyServerList(res.counterparties);
    const savedId = (res.counterparty && res.counterparty.id) || custCpState.editingId || '';
    custCpState.formOpen = false; custCpState.editingId = ''; custCpState.draft = null; custCpState.found = false;
    custCpState.verify = { at: '', status: '', source: '' };
    if (savedId) custCpState.selectedId = String(savedId);
    custCpSetStatus(wasEdit ? 'Контрагент сохранён.' : 'Контрагент добавлен в справочник.', 'ok');
    renderCustomerCounterpartiesTab();
  } catch (e) {
    custCpSetFormStatus('Не сохранилось: ' + (e.message || e), 'err');
    const btn = custCpByDom('cpdir-save'); if (btn) btn.disabled = false;
  }
}
async function custCpDelete(id) {
  const item = custCpList().find((x) => String(x.id) === String(id));
  if (!item) return;
  custCpState.menuId = '';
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
    if (custCpState.selectedId === String(id)) custCpState.selectedId = '';
    if (custCpState.editingId === String(id)) { custCpState.formOpen = false; custCpState.editingId = ''; custCpState.draft = null; }
    custCpSetStatus('Контрагент удалён из справочника.', 'ok');
  } catch (e) {
    custCpSetStatus('Не удалилось: ' + (e.message || e), 'err');
  }
  renderCustomerCounterpartiesTab();
}
function custCpUse(id) {
  const item = custCpList().find((x) => String(x.id) === String(id));
  if (!item || !CUST_CP_ROLES[item.role]) return;
  custCpState.menuId = '';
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
  if (typeof setCustomerPortalTab === 'function') setCustomerPortalTab('new');
  setTimeout(() => {
    const el = document.querySelector(role === 'shipper' ? '[data-cust-step="route"]' : '[data-cust-step="consignee"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
}
function custCpSelect(id) {
  if (custCpState.selectedId === String(id)) return;
  custCpState.selectedId = String(id);
  custCpState.menuId = '';
  renderCustomerCounterpartiesTab();
  try {
    if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
      const card = document.querySelector('.cpd-detail');
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (_) {}
}
async function custCpLookup(overwrite) {
  const innEl = custCpByDom(CUST_CP_FIELDS.inn);
  const inn = custCpRawDigits(innEl ? innEl.value : '');
  if (!inn || (inn.length !== 10 && inn.length !== 12)) { custCpSetFormStatus('Введите ИНН (10 или 12 цифр) и нажмите «Найти по ИНН».', 'err'); return; }
  if (typeof lookupPartyByInn !== 'function') { custCpSetFormStatus('Поиск по ИНН недоступен.', 'err'); return; }
  try {
    custCpSetFormStatus('Ищу в ЕГРЮЛ…', '');
    const party = await lookupPartyByInn(inn);
    const data = custCpFormData();
    const freshRegionOnly = custCpRegionOnlyAddress(party && party.address);
    const hadFullAddress = !!custCpClean(data.address) && !custCpRegionOnlyAddress(data.address);
    // K2: «Сверить с ФНС» не затирает полный адрес регионом (checko недоступен → ЕГРЮЛ отдал только регион)
    const keptFullAddress = !!(overwrite && hadFullAddress && freshRegionOnly);
    const merged = custCpLookupFill(data, party, { overwrite: !!overwrite });
    custCpFillForm(merged);
    custCpState.draft = Object.assign({}, custCpState.draft || {}, merged);
    if (party) {
      custCpState.verify = {
        at: new Date().toISOString(),
        // если полный адрес оставлен вручную, а из ФНС пришёл только регион — помечаем «kept» (данные расходятся с ФНС)
        status: keptFullAddress ? 'kept' : 'ok',
        source: party.source || 'egrul',
      };
      custCpState.found = true;
      custCpRenderFoundChip();
      const left = custCpMissing(Object.assign({}, merged, { role: data.role || 'consignee' }));
      const addr = custCpClean(merged.address);
      const regionOnly = custCpRegionOnlyAddress(addr);
      const extra = (keptFullAddress
          ? ' Адрес оставлен ваш: из ЕГРЮЛ пришёл только регион.'
          : (regionOnly ? ' Адрес из ЕГРЮЛ неполный (только регион) — впишите улицу и дом.' : ''))
        + ' Контакт, телефон, email и банковские реквизиты — вручную (в ЕГРЮЛ их нет).';
      custCpSetFormStatus((overwrite ? 'Реквизиты сверены с ФНС и обновлены.' : 'Реквизиты подставлены из ЕГРЮЛ.')
        + (left.length ? ' Осталось заполнить: ' + custCpMissingText(Object.assign({}, merged, { role: data.role || 'consignee' })) + '.' : '')
        + extra, 'ok');
    }
  } catch (e) {
    custCpState.found = false; custCpRenderFoundChip();
    custCpSetFormStatus('ЕГРЮЛ: ' + (e.message || e), 'err');
  }
}
function custCpAutoLookup() {
  if (custCpState.found) return;
  const innEl = custCpByDom(CUST_CP_FIELDS.inn);
  const nameEl = custCpByDom(CUST_CP_FIELDS.name);
  const inn = custCpRawDigits(innEl ? innEl.value : '');
  if ((inn.length !== 10 && inn.length !== 12) || (nameEl && custCpClean(nameEl.value))) return;
  if (typeof isValidInn === 'function' && !isValidInn(inn)) return;
  void custCpLookup(false);
}
function custCpRowHtml(it) {
  const miss = custCpMissing(it);
  const roleLabel = CUST_CP_ROLES[it.role] || it.role || '—';
  const verified = it.verifiedAt
    ? (it.verifyStatus === 'kept'
        ? `<span class="cpd-chip green" title="Реквизиты сверены с ФНС; адрес оставлен ваш">✓ сверено (адрес оставлен)</span>`
        : `<span class="cpd-chip green">✓ сверено с ФНС</span>`)
    : `<span class="cpd-chip grey">не сверено</span>`;
  const warn = miss.length ? `<span class="cpd-chip amber" title="Не заполнено: ${custCpEsc(custCpMissingText(it))}">⚠ не всё заполнено</span>` : '';
  const menuOpen = custCpState.menuId === String(it.id);
  const menu = menuOpen ? `<div class="cpd-menu" data-cpdir-menu="${custCpEsc(it.id || '')}">
      <button type="button" data-cpdir-menu-use="${custCpEsc(it.id || '')}">В заявку</button>
      <button type="button" data-cpdir-menu-edit="${custCpEsc(it.id || '')}">Изменить</button>
      <button type="button" class="danger" data-cpdir-menu-del="${custCpEsc(it.id || '')}">Удалить</button>
    </div>` : '';
  const on = custCpState.selectedId === String(it.id);
  return `<div class="cpd-row${on ? ' on' : ''}" data-cpdir-row="${custCpEsc(it.id || '')}">
    <div class="cpd-ava" style="background:${custCpAvatarColor(it.role)}">${custCpEsc(custCpInitials(it.name))}</div>
    <div class="cpd-row-main">
      <div class="cpd-row-name">${custCpEsc(it.name || 'Без названия')}</div>
      <div class="cpd-row-sub">${custCpEsc(roleLabel)} · ИНН ${custCpEsc(it.inn || '—')} · КПП ${custCpEsc(it.kpp || '—')}</div>
    </div>
    <div class="cpd-row-right">${warn}${verified}<button type="button" class="cpd-dots" data-cpdir-dots="${custCpEsc(it.id || '')}" aria-label="Действия">⋯</button></div>
    ${menu}
  </div>`;
}
function custCpCardHtml(it) {
  if (!it) return `<div class="cpd-detail-empty"><p>Выберите контрагента в списке слева или добавьте нового.</p><button type="button" class="cpd-btn primary" data-cpdir-add>+ Добавить контрагента</button></div>`;
  const miss = custCpMissing(it);
  const roleLabel = CUST_CP_ROLES[it.role] || it.role || '—';
  const badges = (miss.length
    ? `<span class="cpd-chip amber">⚠ не всё заполнено: ${custCpEsc(custCpMissingText(it))}</span>`
    : `<span class="cpd-chip green">✓ все данные заполнены</span>`)
    + (it.verifiedAt
        ? (it.verifyStatus === 'kept'
            ? `<span class="cpd-chip green" title="Реквизиты сверены с ФНС; адрес оставлен ваш">✓ сверено с ФНС ${custCpEsc(custCpDateLabel(it.verifiedAt))} (адрес оставлен)</span>`
            : `<span class="cpd-chip green">✓ сверено с ФНС ${custCpEsc(custCpDateLabel(it.verifiedAt))}</span>`)
        : `<span class="cpd-chip grey">не сверено с ФНС</span>`);
  const b = custCpBank(it);
  const bankHtml = custCpBankAny(b)
    ? `<div class="cpd-bank"><div class="cpd-k">${custCpEsc(CUST_CP_BANK_LABELS.bankName)}</div><div class="cpd-v">${custCpEsc(b.bankName || '—')}</div>
       <div class="cpd-k">${custCpEsc(CUST_CP_BANK_LABELS.bankBik)}</div><div class="cpd-v">${custCpEsc(b.bankBik || '—')}</div>
       <div class="cpd-k">${custCpEsc(CUST_CP_BANK_LABELS.bankAccount)}</div><div class="cpd-v">${custCpEsc(b.bankAccount || '—')}</div>
       <div class="cpd-k">${custCpEsc(CUST_CP_BANK_LABELS.bankCorrAccount)}</div><div class="cpd-v">${custCpEsc(b.bankCorrAccount || '—')}</div></div>`
    : `<p class="cpd-bank-empty">не указаны — можно вписать в «Изменить» (необязательно)</p>`;
  return `<div class="cpd-detail-head"><div class="cpd-detail-title">Карточка контрагента</div></div>
    <div class="cpd-person">
      <div class="cpd-ava big" style="background:${custCpAvatarColor(it.role)}">${custCpEsc(custCpInitials(it.name))}</div>
      <div><div class="cpd-person-name">${custCpEsc(it.name || 'Без названия')}</div><div class="cpd-person-role">${custCpEsc(roleLabel)}</div></div>
    </div>
    <div class="cpd-badges">${badges}</div>
    <div class="cpd-kv">
      <div class="cpd-k">ИНН</div><div class="cpd-v">${custCpEsc(it.inn || '—')}</div>
      <div class="cpd-k">КПП</div><div class="cpd-v">${custCpEsc(it.kpp || '—')}</div>
      <div class="cpd-k">ОГРН</div><div class="cpd-v">${custCpEsc(it.ogrn || '—')}</div>
      <div class="cpd-k">Адрес</div><div class="cpd-v">${custCpEsc(it.address || '—')}</div>
      <div class="cpd-k">Руководитель</div><div class="cpd-v">${custCpEsc(it.director || '—')}</div>
      <div class="cpd-k">Контакт</div><div class="cpd-v">${custCpEsc(it.contactName || '—')}</div>
      <div class="cpd-k">Телефон</div><div class="cpd-v">${custCpEsc(it.contactPhone || '—')}</div>
      <div class="cpd-k">Email</div><div class="cpd-v${it.email ? '' : ' muted'}">${custCpEsc(it.email || 'не указан')}</div>
    </div>
    <div class="cpd-hr"></div>
    <div class="cpd-section">Банковские реквизиты</div>
    ${bankHtml}
    <div class="cpd-hr"></div>
    <div class="cpd-actions">
      <button type="button" class="cpd-btn primary" data-cpdir-use="${custCpEsc(it.id || '')}">В заявку</button>
      <button type="button" class="cpd-btn outline" data-cpdir-edit="${custCpEsc(it.id || '')}">Изменить</button>
      <button type="button" class="cpd-btn danger" data-cpdir-del="${custCpEsc(it.id || '')}">Удалить</button>
    </div>
    <div class="cpd-note">При выборе «В заявку» реквизиты подставятся в форму заявки, ЭТрН и ТН. Банковские реквизиты — для счетов, актов и договоров (необязательно).</div>`;
}
function custCpModalHtml() {
  if (!custCpState.formOpen) return '';
  const d = custCpState.draft || {};
  const roleOpts = Object.keys(CUST_CP_ROLES).map((r) => `<option value="${r}"${(d.role === r ? ' selected' : '')}>${custCpEsc(CUST_CP_ROLES[r])}</option>`).join('');
  const v = (k) => custCpEsc(d[k] == null ? '' : d[k]);
  const b = custCpBankRaw(d);
  return `<div class="cpd-overlay" data-cpdir-overlay>
    <div class="cpd-modal" role="dialog" aria-modal="true" aria-label="Контрагент">
      <div class="cpd-modal-head"><h2>${custCpState.editingId ? 'Изменить контрагента' : 'Новый контрагент'}</h2><button type="button" class="cpd-x" id="cpdir-close" aria-label="Закрыть">×</button></div>
      <div class="cpd-modal-body">
        <p class="cpd-hint">Быстрое заполнение: впишите <b>ИНН</b> и нажмите <b>«Найти по ИНН»</b> — название, КПП, ОГРН, адрес и руководитель подтянутся из ЕГРЮЛ. Контакт, телефон, email и банковские реквизиты — вручную (в ЕГРЮЛ их нет).</p>
        <div class="cpd-section">Основные данные</div>
        <div class="cpd-fgrid">
          <div class="cpd-f full"><label for="${CUST_CP_FIELDS.inn}">ИНН <span class="cpd-muted">— введите ИНН и нажмите «Найти по ИНН»</span></label>
            <div class="cpd-innrow">
              <input id="${CUST_CP_FIELDS.inn}" inputmode="numeric" placeholder="10 или 12 цифр" value="${v('inn')}" />
              <button type="button" class="cpd-btn primary sm" id="cpdir-find">Найти по ИНН</button>
              <button type="button" class="cpd-btn outline sm" id="cpdir-verify">Сверить с ФНС</button>
              <span class="cpd-chip green" id="cpdir-found"${custCpState.found ? '' : ' hidden'}>✓ найдено в ЕГРЮЛ</span>
            </div>
          </div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.role}">Роль</label><select id="${CUST_CP_FIELDS.role}">${roleOpts}</select></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.name}">Название</label><input id="${CUST_CP_FIELDS.name}" value="${v('name')}" placeholder="ООО «…» / ИП …" /></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.kpp}">КПП</label><input id="${CUST_CP_FIELDS.kpp}" inputmode="numeric" placeholder="9 цифр" value="${v('kpp')}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.ogrn}">ОГРН / ОГРНИП</label><input id="${CUST_CP_FIELDS.ogrn}" inputmode="numeric" placeholder="13 или 15 цифр" value="${v('ogrn')}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.email}">Email <span class="cpd-muted">(если есть)</span></label><input id="${CUST_CP_FIELDS.email}" inputmode="email" placeholder="для документов" value="${v('email')}" /></div>
          <div class="cpd-f full"><label for="${CUST_CP_FIELDS.address}">Адрес</label><input id="${CUST_CP_FIELDS.address}" placeholder="Индекс, город, улица, дом" value="${v('address')}" autocomplete="off" /></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.director}">Руководитель</label><input id="${CUST_CP_FIELDS.director}" placeholder="ФИО руководителя" value="${v('director')}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.contactName}">Контактное лицо</label><input id="${CUST_CP_FIELDS.contactName}" placeholder="ФИО" value="${v('contactName')}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_FIELDS.contactPhone}">Телефон</label><input id="${CUST_CP_FIELDS.contactPhone}" inputmode="tel" placeholder="+7…" value="${v('contactPhone')}" /></div>
        </div>
        <div class="cpd-section">Банковские реквизиты <span class="cpd-muted" style="text-transform:none;letter-spacing:0;font-weight:500">— для счетов, актов и договоров; можно не заполнять</span></div>
        <div class="cpd-fgrid">
          <div class="cpd-f full"><label for="${CUST_CP_BANK_FIELDS.bankName}">Банк</label><input id="${CUST_CP_BANK_FIELDS.bankName}" placeholder="Название банка" value="${custCpEsc(b.bankName)}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_BANK_FIELDS.bankBik}">БИК</label><input id="${CUST_CP_BANK_FIELDS.bankBik}" inputmode="numeric" placeholder="9 цифр" value="${custCpEsc(b.bankBik)}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_BANK_FIELDS.bankCorrAccount}">Корр. счёт</label><input id="${CUST_CP_BANK_FIELDS.bankCorrAccount}" inputmode="numeric" placeholder="20 цифр" value="${custCpEsc(b.bankCorrAccount)}" /></div>
          <div class="cpd-f"><label for="${CUST_CP_BANK_FIELDS.bankAccount}">Расчётный счёт</label><input id="${CUST_CP_BANK_FIELDS.bankAccount}" inputmode="numeric" placeholder="20 цифр" value="${custCpEsc(b.bankAccount)}" /></div>
        </div>
        <p class="cpd-form-status${custCpState.formStatusKind ? ' ' + custCpState.formStatusKind : ''}" id="cpdir-form-status"${custCpState.formStatus ? '' : ' hidden'}>${custCpEsc(custCpState.formStatus)}</p>
      </div>
      <div class="cpd-modal-foot">
        <span class="cpd-muted" style="font-size:12px">Проверка: БИК — 9 цифр, счета — 20 цифр</span>
        <div class="cpd-modal-btns"><button type="button" class="cpd-btn outline" id="cpdir-cancel">Отмена</button><button type="button" class="cpd-btn primary" id="cpdir-save">Сохранить</button></div>
      </div>
    </div>
  </div>`;
}
function renderCustomerCounterpartiesTab() {
  const host = custCpByDom('cust-counterparties-host');
  if (!host) return;
  // K1: при перерисовке открытой формы сохраняем введённое в draft (sync/SSE/другая вкладка не должны терять поля).
  // _justOpened — форма только что открыта (custCpOpenForm), старый DOM к ней не относится.
  if (custCpState.formOpen && !custCpState._justOpened) custCpSnapshotFormDraft();
  custCpState._justOpened = false;
  const co = custCpCompany();
  if (!co) { host.innerHTML = '<p class="hint">Кабинет заказчика не найден — обновите страницу или войдите заново.</p>'; return; }
  const all = custCpList();
  if (all.length && !all.some((x) => String(x.id) === String(custCpState.selectedId))) custCpState.selectedId = String(all[0].id || '');
  if (!all.length) custCpState.selectedId = '';
  const q = String(custCpState.query || '').trim().toLowerCase();
  const shown = all.filter((x) => {
    if (custCpState.filter !== 'all' && x.role !== custCpState.filter) return false;
    if (!q) return true;
    const b = custCpBank(x);
    return [x.name, x.inn, x.kpp, x.ogrn, x.address, x.director, x.contactName, x.contactPhone, x.email, b.bankName, b.bankBik, b.bankAccount]
      .some((v) => String(v || '').toLowerCase().includes(q));
  });
  const sel = all.find((x) => String(x.id) === String(custCpState.selectedId)) || null;
  const statusHtml = custCpState.status ? `<p class="cpd-status ${custCpState.statusKind === 'err' ? 'err' : (custCpState.statusKind === 'ok' ? 'ok' : '')}">${custCpEsc(custCpState.status)}</p>` : '';
  const chips = [['all', 'Все'], ['shipper', 'Грузоотправители'], ['consignee', 'Грузополучатели']]
    .map(([k, l]) => `<button type="button" class="cpd-chipbtn${custCpState.filter === k ? ' on' : ''}" data-cpdir-filter="${k}">${l}</button>`).join('');
  const listHtml = all.length
    ? `<div class="cpd-toolbar">
         <div class="cpd-search"><span aria-hidden="true">🔍</span><input id="cpdir-search" placeholder="Поиск: название, ИНН, адрес, контакт…" value="${custCpEsc(custCpState.query || '')}" /></div>
         <div class="cpd-chips">${chips}</div>
       </div>
       <div class="cpd-rows">${shown.length ? shown.map(custCpRowHtml).join('') : '<p class="cpd-empty">По фильтру ничего не найдено.</p>'}</div>`
    : `<div class="cpd-empty-wrap"><div class="cpd-empty-ava">＋</div><p><b>Справочник пока пуст.</b><br>Добавьте грузоотправителя и грузополучателя — они будут подставляться в заявки, ЭТрН и ТН.</p><button type="button" class="cpd-btn primary" data-cpdir-add>+ Добавить контрагента</button></div>`;
  const cpWord = all.length === 1 ? 'контрагент' : (all.length >= 2 && all.length <= 4 ? 'контрагента' : 'контрагентов');
  const coName = (co && co.name) || 'Заказчик';
  const howHtml = `<div class="cust-card cust-cp-how">
    <div class="cust-card-head"><div><h2 class="cust-card-title">Как пополняется справочник</h2></div></div>
    <div class="cust-card-body">
      <div class="cust-steps">
        <div class="cust-step"><span class="cust-step-n">1</span><span>Впишите ИНН и нажмите «Найти по ИНН» — название, КПП, ОГРН, адрес и руководитель подтянутся из ЕГРЮЛ.</span></div>
        <div class="cust-step"><span class="cust-step-n">2</span><span>Банковские реквизиты заполняются вручную — в ЕГРЮЛ их нет.</span></div>
        <div class="cust-step"><span class="cust-step-n">3</span><span>Роль «Грузоотправитель» или «Грузополучатель» выбирается в карточке.</span></div>
      </div>
    </div>
  </div>`;
  host.innerHTML = `<div class="cpd-wrap cust-cp-tab">
    <div class="cust-page-head">
      <div class="cust-page-head-l">
        <div class="cust-eyebrow"><span class="cust-eyebrow-dot"></span>Кабинет заказчика · <span class="cust-eyebrow-org">${custCpEsc(coName)}</span></div>
        <h1 class="cust-h1">Контрагенты</h1>
        <p class="cust-sub">Справочник грузоотправителей и грузополучателей. Выбираются в заявке — данные подставляются в заявку, ЭТрН и ТН.</p>
      </div>
      <div class="cust-page-actions"><button type="button" class="cpd-btn primary" data-cpdir-add>+ Добавить контрагента</button></div>
    </div>
    ${statusHtml}
    ${all.length ? `<div class="cpd-grid"><div class="cpd-col"><div class="cpd-card cpd-listcard"><div class="cust-card-head cpd-card-head"><div><h2 class="cust-card-title">Справочник</h2><p class="cust-card-sub">${all.length} ${cpWord} · сверены с ФНС. Выберите строку — реквизиты откроются справа.</p></div></div>${listHtml}</div>${howHtml}</div><div class="cpd-card cpd-detail">${custCpCardHtml(sel)}</div></div>` : `<div class="cpd-card cpd-listcard">${listHtml}</div>`}
    ${custCpModalHtml()}
  </div>`;
  const wire = (id, fn) => { const el = custCpByDom(id); if (el) el.onclick = fn; };
  host.querySelectorAll('[data-cpdir-add]').forEach((b) => { b.onclick = () => custCpOpenForm(''); });
  host.querySelectorAll('[data-cpdir-row]').forEach((r) => { r.onclick = () => custCpSelect(r.getAttribute('data-cpdir-row')); });
  host.querySelectorAll('[data-cpdir-dots]').forEach((b) => {
    b.onclick = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); const id = b.getAttribute('data-cpdir-dots'); custCpState.menuId = custCpState.menuId === String(id) ? '' : String(id); renderCustomerCounterpartiesTab(); };
  });
  host.querySelectorAll('[data-cpdir-menu-use]').forEach((b) => { b.onclick = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); custCpUse(b.getAttribute('data-cpdir-menu-use')); }; });
  host.querySelectorAll('[data-cpdir-menu-edit]').forEach((b) => { b.onclick = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); custCpState.menuId = ''; custCpOpenForm(b.getAttribute('data-cpdir-menu-edit')); }; });
  host.querySelectorAll('[data-cpdir-menu-del]').forEach((b) => { b.onclick = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); void custCpDelete(b.getAttribute('data-cpdir-menu-del')); }; });
  host.querySelectorAll('[data-cpdir-use]').forEach((b) => { b.onclick = () => custCpUse(b.getAttribute('data-cpdir-use')); });
  host.querySelectorAll('[data-cpdir-edit]').forEach((b) => { b.onclick = () => custCpOpenForm(b.getAttribute('data-cpdir-edit')); });
  host.querySelectorAll('[data-cpdir-del]').forEach((b) => { b.onclick = () => { void custCpDelete(b.getAttribute('data-cpdir-del')); }; });
  host.querySelectorAll('[data-cpdir-filter]').forEach((b) => { b.onclick = () => { custCpState.filter = b.getAttribute('data-cpdir-filter') || 'all'; custCpState.menuId = ''; renderCustomerCounterpartiesTab(); }; });
  const srch = custCpByDom('cpdir-search');
  if (srch) srch.oninput = () => {
    custCpState.query = srch.value || '';
    const pos = srch.selectionStart;
    const active = document.activeElement === srch;
    renderCustomerCounterpartiesTab();
    if (active) { const s2 = custCpByDom('cpdir-search'); if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (_) {} } }
  };
  wire('cpdir-find', () => { void custCpLookup(false); });
  wire('cpdir-verify', () => { void custCpLookup(true); });
  wire('cpdir-save', () => { void custCpSave(); });
  wire('cpdir-cancel', () => custCpCloseForm());
  wire('cpdir-close', () => custCpCloseForm());
  // S3: ручная правка реквизитов сбрасывает «сверено с ФНС» (иначе после смены ИНН/названия/адреса отметка ложная)
  [CUST_CP_FIELDS.inn, CUST_CP_FIELDS.name, CUST_CP_FIELDS.kpp, CUST_CP_FIELDS.ogrn, CUST_CP_FIELDS.address, CUST_CP_FIELDS.director].forEach((id) => {
    const el = custCpByDom(id);
    if (el) el.oninput = () => custCpResetVerifyOnEdit();
  });
  const innEl = custCpByDom(CUST_CP_FIELDS.inn);
  if (innEl) innEl.onblur = () => { setTimeout(() => { try { custCpAutoLookup(); } catch (_) {} }, 120); };
  const ov = host.querySelector('[data-cpdir-overlay]');
  if (ov) ov.onclick = (ev) => { if (ev && ev.target === ov) custCpCloseForm(); };
  if (!custCpState._docBound) {
    custCpState._docBound = true;
    document.addEventListener('click', (ev) => {
      if (!custCpState.menuId) return;
      const t = ev && ev.target;
      if (t && typeof t.closest === 'function' && (t.closest('.cpd-menu') || t.closest('[data-cpdir-dots]'))) return;
      custCpState.menuId = '';
      renderCustomerCounterpartiesTab();
    });
  }
}
