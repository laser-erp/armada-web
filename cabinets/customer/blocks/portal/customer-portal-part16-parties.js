/* АРМАДА customer-portal — блок 16: грузоотправитель / грузополучатель для заявки, ЭЗЗ и ЭТрН (16.12).
 * Требования Евгения (16.12):
 *  - ГО по умолчанию = заказчик; если другой — поиск по ИНН (официальный ЕГРЮЛ через серверный /inn-lookup),
 *    выбор из сохранённого списка, КПП/ОГРН/адрес;
 *  - ГП — новый блок: название, ИНН, КПП, ОГРН, адрес (по умолчанию адрес выгрузки), контакт; «получатель — я»,
 *    поиск по ИНН, выбор из сохранённого списка; при ГО = ГП (один ИНН) — предупреждение: только бумажная ТН;
 *  - кнопка «Сверить с ФНС» (источник не показываем): сравнивает поля, показывает «было → стало», даёт
 *    «Заменить на актуальные» / «Оставить мои»; пустые поля просто подставляются; дата сверки сохраняется;
 *  - ГО/ГП сохраняются в справочник заказчика (список на его компании, POST /customer/counterparties),
 *    чтобы в следующих заявках выбирать из списка.
 * Тонкость: ЕГРЮЛ без ключа API-ФНС отдаёт только регион/город (не полный адрес) и без статуса, поэтому
 * адрес-«регион» не считается расхождением с полным адресом выгрузки; полный адрес/статус появятся после ключа.
 */
var custPartyMeta = {
  shipper: { verifiedAt: '', verifyStatus: '', verifySource: '', companyId: '', director: '', fresh: null, autoAddress: false, autoPhone: false, prev: null },
  consignee: { verifiedAt: '', verifyStatus: '', verifySource: '', companyId: '', director: '', fresh: null, autoAddress: false, autoContact: false, prev: null }
};
var CUST_PARTY_FIELDS = {
  shipper: { name: 'cust-shipper-name', inn: 'cust-shipper-inn', kpp: 'cust-shipper-kpp', ogrn: 'cust-shipper-ogrn', address: 'cust-shipper-address' },
  consignee: { name: 'cust-consignee-name', inn: 'cust-consignee-inn', kpp: 'cust-consignee-kpp', ogrn: 'cust-consignee-ogrn', address: 'cust-consignee-address' }
};
var CUST_PARTY_ROLE_TITLES = { shipper: 'Грузоотправитель', consignee: 'Грузополучатель' };

function custPartyEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function custPartyDigits(v, max) {
  return String(v == null ? '' : v).replace(/\D/g, '').slice(0, max || 15);
}
function custPartyClean(v, max) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 300);
}
function custPartyNormName(v) {
  return custPartyClean(v).toLowerCase().replace(/[«»"'`]/g, '').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}
/** Сравнение названий: «ООО "Ромашка"» = «ООО «Ромашка»» = «Ромашка» (без орг.-правовой формы). */
function custPartyNameEq(a, b) {
  const na = custPartyNormName(a), nb = custPartyNormName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const strip = (x) => x
    .replace(/^общество\s+с\s+ограниченной\s+ответственностью\s*/, '')
    .replace(/^индивидуальный\s+предприниматель\s*/, '')
    .replace(/^(ооо|оао|зао|пао|ао|ип|нко|фгуп|муп|гуп)\s+/, '')
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sa = strip(na), sb = strip(nb);
  return !!(sa && sb && sa === sb);
}
function custPartyNormAddress(v) {
  return custPartyClean(v).toLowerCase().replace(/ё/g, 'е').replace(/[.,;]/g, ' ').replace(/\s+/g, ' ').trim();
}
/**
 * Изменился ли адрес. ЕГРЮЛ без ключа ФНС отдаёт только регион/город («Г.Санкт-Петербург»), а у нас —
 * адрес выгрузки/полный адрес: такой «регион» не считаем расхождением. Полный адрес (с улицей/домом) сравниваем.
 */
function custPartyAddressChanged(cur, fresh, opts) {
  opts = opts || {};
  const a = custPartyNormAddress(cur), b = custPartyNormAddress(fresh);
  if (!b || !a || a === b) return false;
  if (a.includes(b) || b.includes(a)) return false;
  const regionOnly = (x) => x.length <= 30 && !/[0-9,.]/.test(x);
  if (regionOnly(b)) return false;
  const unload = custPartyNormAddress(opts.unloadAddress || '');
  if (unload && a === unload) {
    // текущий адрес — адрес выгрузки; меняем только если ФНС дал полный адрес (улица/дом)
    return !regionOnly(b);
  }
  return true;
}
/**
 * Сравнение текущих полей ГО/ГП с данными ФНС.
 * → {changes:[{key,label,was,now}], fills:{key:value}} — changes только там, где было непустое и отличается;
 *   fills — пустые поля, которые надо просто подставить (без «было → стало»).
 */
function custPartyDiff(current, fresh, opts) {
  opts = opts || {};
  const cur = current || {}, fr = fresh || {};
  const changes = [], fills = {};
  const labels = { name: 'Название', inn: 'ИНН', kpp: 'КПП', ogrn: 'ОГРН', address: 'Адрес', director: 'Руководитель' };
  const dig = (v, m) => custPartyDigits(v, m);
  // Название
  if (custPartyClean(fr.name)) {
    if (!custPartyClean(cur.name)) fills.name = custPartyClean(fr.name);
    else if (!custPartyNameEq(cur.name, fr.name)) changes.push({ key: 'name', label: labels.name, was: custPartyClean(cur.name), now: custPartyClean(fr.name) });
  }
  // ИНН (обычно тот же; если в поле пусто — подставляем)
  if (dig(fr.inn, 12)) {
    if (!dig(cur.inn, 12)) fills.inn = dig(fr.inn, 12);
    else if (dig(cur.inn, 12) !== dig(fr.inn, 12)) changes.push({ key: 'inn', label: labels.inn, was: dig(cur.inn, 12), now: dig(fr.inn, 12) });
  }
  // КПП / ОГРН
  for (const [k, m] of [['kpp', 9], ['ogrn', 15]]) {
    if (!dig(fr[k], m)) continue;
    if (!dig(cur[k], m)) fills[k] = dig(fr[k], m);
    else if (dig(cur[k], m) !== dig(fr[k], m)) changes.push({ key: k, label: labels[k], was: dig(cur[k], m), now: dig(fr[k], m) });
  }
  // Адрес
  if (custPartyClean(fr.address)) {
    if (!custPartyClean(cur.address)) fills.address = custPartyClean(fr.address);
    else if (custPartyAddressChanged(cur.address, fr.address, { unloadAddress: opts.unloadAddress })) {
      changes.push({ key: 'address', label: labels.address, was: custPartyClean(cur.address), now: custPartyClean(fr.address) });
    }
  }
  // Руководитель (в форме не поле, храним в справочнике/заказе)
  if (custPartyClean(fr.director)) {
    if (!custPartyClean(cur.director)) fills.director = custPartyClean(fr.director);
    else if (custPartyNormName(cur.director) !== custPartyNormName(fr.director)) {
      changes.push({ key: 'director', label: labels.director, was: custPartyClean(cur.director), now: custPartyClean(fr.director) });
    }
  }
  return { changes, fills };
}
function custPartyDateLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
function custPartyCheckedText(iso) {
  const day = custPartyDateLabel(iso);
  return day ? `✓ Сверено с ФНС ${day}` : '✓ Сверено с ФНС';
}
function custPartyListFromCompany(role) {
  try {
    const co = (typeof resolveCustomerPortalCompany === 'function' ? resolveCustomerPortalCompany() : null)
      || (typeof currentCustomer !== 'undefined' && currentCustomer && typeof findCompanyById === 'function' ? findCompanyById(currentCustomer.companyId) : null);
    const list = co && Array.isArray(co.counterparties) ? co.counterparties : [];
    return list.filter((x) => x && x.role === role).slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  } catch (_) { return []; }
}
function custPartyCurrentInn(role) {
  const ids = CUST_PARTY_FIELDS[role];
  return custPartyDigits((($(ids.inn) || {}).value || ''), 12);
}

/* ─────────── чтение / запись полей формы ─────────── */
function custPartyReadRaw(role) {
  const ids = CUST_PARTY_FIELDS[role];
  const val = (id) => (($(id) || {}).value || '').trim();
  return {
    name: val(ids.name),
    inn: custPartyDigits(val(ids.inn), 12),
    kpp: custPartyDigits(val(ids.kpp), 9),
    ogrn: custPartyDigits(val(ids.ogrn), 15),
    address: val(ids.address),
  };
}
function custPartyWriteRaw(role, data, only) {
  const ids = CUST_PARTY_FIELDS[role];
  const keys = only && only.length ? only : ['name', 'inn', 'kpp', 'ogrn', 'address'];
  keys.forEach((k) => {
    const el = $(ids[k]);
    if (!el) return;
    let v = data[k] == null ? '' : String(data[k]);
    if (k === 'inn') v = custPartyDigits(v, 12);
    if (k === 'kpp') v = custPartyDigits(v, 9);
    if (k === 'ogrn') v = custPartyDigits(v, 15);
    el.value = v;
  });
}
function customerConsigneeUnloadAddress() {
  return (($('cust-unload') || {}).value || '').trim();
}
function readCustomerConsigneeFields() {
  const sameEl = $('cust-consignee-same');
  const same = !!(sameEl && sameEl.checked);
  const raw = custPartyReadRaw('consignee');
  const meta = (custPartyMeta && custPartyMeta.consignee) || {};
  const unloadName = (($('cust-unloading-contact-name') || {}).value || '').trim();
  const unloadPhone = (($('cust-unloading-contact-phone') || {}).value || '').trim();
  const contactName = (($('cust-consignee-contact-name') || {}).value || '').trim() || unloadName;
  const contactPhone = (($('cust-consignee-contact-phone') || {}).value || '').trim() || unloadPhone;
  return {
    consigneeSameAsCustomer: same,
    consigneeName: raw.name,
    consigneeInn: raw.inn,
    consigneeKpp: raw.kpp,
    consigneeOgrn: raw.ogrn,
    consigneeAddress: raw.address || customerConsigneeUnloadAddress(),
    consigneeContactName: contactName,
    consigneePhone: typeof formatPhone === 'function' ? formatPhone(contactPhone) : contactPhone,
    consigneeDirector: meta.director || '',
    consigneeVerifiedAt: meta.verifiedAt || '',
    consigneeVerifyStatus: meta.verifyStatus || '',
    consigneeVerifySource: meta.verifySource || '',
    consigneeCompanyId: meta.companyId || '',
  };
}

/* ─────────── подсказки/статусы ─────────── */
function custPartyStatusEl(role) {
  return $(role === 'shipper' ? 'cust-shipper-party-status' : 'cust-consignee-party-status');
}
function custPartyDiffEl(role) {
  return $(role === 'shipper' ? 'cust-shipper-party-diff' : 'cust-consignee-party-diff');
}
function custPartySetStatus(role, kind, text) {
  const el = custPartyStatusEl(role);
  if (!el) return;
  if (!text) { el.hidden = true; el.textContent = ''; el.className = 'hint cust-party-status'; return; }
  el.hidden = false;
  el.textContent = text;
  el.className = 'hint cust-party-status cust-party-status-' + (kind || 'muted');
}
function updateCustomerPartiesWarning() {
  const el = $('cust-parties-warning');
  if (!el) return;
  const shipSameEl = $('cust-shipper-same');
  const shipSame = !shipSameEl || shipSameEl.checked;
  const shipInn = shipSame ? custPartyDigits(((resolveCustomerPortalCompany() || {}).inn || ''), 12) : custPartyCurrentInn('shipper');
  const c = readCustomerConsigneeFields();
  const warn = [];
  if (c.consigneeInn && shipInn && c.consigneeInn === shipInn) {
    warn.push('Грузоотправитель и грузополучатель — одно и то же лицо (ИНН совпадает): по правилам оформляется только бумажная ТН, ЭТрН не создаётся.');
  } else if (!c.consigneeInn && !c.consigneeName) {
    warn.push('Грузополучатель не указан — ЭТрН не оформить (заявка уйдёт, но понадобится только бумажная ТН).');
  } else if (!c.consigneeInn) {
    warn.push('У грузополучателя не указан ИНН — ЭТрН не оформить (только бумажная ТН).');
  }
  if (!shipSame && !shipInn) warn.push('У грузоотправителя не указан ИНН — ЭТрН не оформить.');
  if (c.consigneeVerifyStatus === 'kept') warn.push('Данные грузополучателя расходятся с ФНС — вы оставили свои значения.');
  if (!shipSame && custPartyMeta.shipper.verifyStatus === 'kept') warn.push('Данные грузоотправителя расходятся с ФНС — вы оставили свои значения.');
  el.hidden = !warn.length;
  el.textContent = warn.join(' ');
}

/* ─────────── справочник: список и сохранение ─────────── */
function custPartyRefreshList(role) {
  const sel = $(role === 'shipper' ? 'cust-shipper-list' : 'cust-consignee-list');
  if (!sel) return;
  const list = custPartyListFromCompany(role);
  const curInn = custPartyCurrentInn(role);
  const first = sel.options && sel.options[0] ? sel.options[0].textContent : '— выбрать из списка —';
  sel.innerHTML = `<option value="">${custPartyEsc(first)}</option>` + list.map((x) => {
    const nm = custPartyClean(x.name) || ('ИНН ' + (x.inn || '—'));
    const extra = [x.inn ? 'ИНН ' + x.inn : '', custPartyDateLabel(x.verifiedAt)].filter(Boolean).join(' · ');
    return `<option value="${custPartyEsc(x.id)}">${custPartyEsc(nm + (extra ? ' — ' + extra : ''))}</option>`;
  }).join('');
  const hit = list.find((x) => x.inn && x.inn === curInn);
  sel.value = hit ? hit.id : '';
  sel.onchange = () => {
    const item = list.find((x) => x.id === sel.value);
    if (!item) return;
    custPartyApplySaved(role, item);
  };
}
function custPartyApplySaved(role, item) {
  if (!item) return;
  const meta = custPartyMeta[role];
  custPartyWriteRaw(role, {
    name: item.name, inn: item.inn, kpp: item.kpp, ogrn: item.ogrn,
    address: item.address || (role === 'consignee' ? (item.address || customerConsigneeUnloadAddress()) : ''),
  });
  if (role === 'consignee') {
    if (item.contactName) { const el = $('cust-consignee-contact-name'); if (el) el.value = item.contactName; }
    if (item.contactPhone) { const el = $('cust-consignee-contact-phone'); if (el) el.value = item.contactPhone; }
  }
  meta.companyId = item.id || '';
  meta.director = item.director || '';
  meta.verifiedAt = item.verifiedAt || '';
  meta.verifyStatus = item.verifyStatus || '';
  meta.verifySource = item.verifySource || '';
  meta.fresh = null;
  custPartyHideDiff(role);
  if (meta.verifiedAt) {
    const txt = meta.verifyStatus === 'kept' ? `Данные из списка (расходятся с ФНС), сверено ${custPartyDateLabel(meta.verifiedAt)}` : `Из списка · ${custPartyCheckedText(meta.verifiedAt)}`;
    custPartySetStatus(role, meta.verifyStatus === 'kept' ? 'warn' : 'ok', txt);
  } else {
    custPartySetStatus(role, 'muted', 'Выбрано из сохранённых. Нажмите «Сверить с ФНС», чтобы проверить.');
  }
  updateCustomerPartiesWarning();
  if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
}
function custPartyApplyServerList(list) {
  try {
    const co = typeof resolveCustomerPortalCompany === 'function' ? resolveCustomerPortalCompany() : null;
    if (co && Array.isArray(list)) co.counterparties = list;
  } catch (_) {}
  custPartyRefreshList('shipper');
  custPartyRefreshList('consignee');
}
async function custPartySaveToServer(role, opts) {
  opts = opts || {};
  const meta = custPartyMeta[role];
  const raw = custPartyReadRaw(role);
  if (!raw.name && !raw.inn) return null;
  if (raw.inn && typeof isValidInn === 'function' && !isValidInn(raw.inn)) return null;
  const c = role === 'consignee' ? readCustomerConsigneeFields() : null;
  const payload = {
    counterparty: {
      id: meta.companyId || undefined,
      role,
      name: raw.name,
      inn: raw.inn,
      kpp: raw.kpp,
      ogrn: raw.ogrn,
      address: raw.address || (role === 'consignee' ? customerConsigneeUnloadAddress() : ''),
      director: meta.director || '',
      contactName: c ? (c.consigneeContactName || '') : '',
      contactPhone: c ? (c.consigneePhone || '') : '',
      verifiedAt: meta.verifiedAt || '',
      verifyStatus: meta.verifyStatus || '',
      verifySource: meta.verifySource || '',
    },
  };
  try {
    if (typeof ensureCustomerPortalApiToken === 'function') await ensureCustomerPortalApiToken();
    const base = (typeof API_BASE !== 'undefined' && API_BASE) ? API_BASE : '';
    const token = typeof armadaApiToken === 'function' ? armadaApiToken() : '';
    if (!base || !token) return null;
    const res = await fetchWithTimeout(`${base}/customer/counterparties`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload),
    }, 20000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return null;
    if (data.counterparty && data.counterparty.id) meta.companyId = data.counterparty.id;
    if (Array.isArray(data.counterparties)) custPartyApplyServerList(data.counterparties);
    return data;
  } catch (_) {
    return null;
  }
}
/** После отправки заявки: сохранить ГО/ГП в справочник (не блокирует отправку). */
async function customerPartiesSaveAfterSubmit() {
  try {
    const shipSameEl = $('cust-shipper-same');
    if (shipSameEl && !shipSameEl.checked) await custPartySaveToServer('shipper');
    const c = readCustomerConsigneeFields();
    if (c.consigneeName || c.consigneeInn) await custPartySaveToServer('consignee');
  } catch (_) {}
}

/* ─────────── поиск по ИНН и «Сверить с ФНС» ─────────── */
function custPartyFreshFromServer(party) {
  const p = party || {};
  return {
    name: custPartyClean(p.name || p.fullName || ''),
    fullName: custPartyClean(p.fullName || ''),
    inn: custPartyDigits(p.inn || '', 12),
    kpp: custPartyDigits(p.kpp || '', 9),
    ogrn: custPartyDigits(p.ogrn || '', 15),
    address: custPartyClean(p.address || ''),
    director: custPartyClean(p.director || ''),
    kind: p.kind || '',
    regDate: p.regDate || '',
    source: p.source || '',
  };
}
function custPartyMergeFreshIntoFields(role, fresh, opts) {
  opts = opts || {};
  const unload = role === 'consignee' ? customerConsigneeUnloadAddress() : '';
  const cur = custPartyReadRaw(role);
  const toWrite = {};
  if (fresh.name) toWrite.name = fresh.name;
  if (fresh.inn) toWrite.inn = fresh.inn;
  if (fresh.kpp) toWrite.kpp = fresh.kpp;
  if (fresh.ogrn) toWrite.ogrn = fresh.ogrn;
  if (fresh.address) {
    // адрес из ЕГРЮЛ без ключа ФНС — только регион/город: не затираем им адрес выгрузки/полный адрес
    const regionOnly = fresh.address.length <= 30 && !/[0-9,.]/.test(fresh.address);
    if (!cur.address) toWrite.address = role === 'consignee' && unload ? unload : fresh.address;
    else if (!regionOnly && custPartyAddressChanged(cur.address, fresh.address, { unloadAddress: unload })) toWrite.address = fresh.address;
  }
  custPartyWriteRaw(role, toWrite, Object.keys(toWrite));
}
async function custPartyLookupByInn(role, opts) {
  opts = opts || {};
  const inn = custPartyCurrentInn(role);
  const title = CUST_PARTY_ROLE_TITLES[role] || 'Контрагент';
  if (!inn) {
    custPartySetStatus(role, 'err', `Укажите ИНН ${role === 'shipper' ? 'грузоотправителя' : 'грузополучателя'}, чтобы найти по ИНН.`);
    return null;
  }
  if (typeof isValidInn === 'function' && !isValidInn(inn)) {
    custPartySetStatus(role, 'err', `Проверьте ИНН ${role === 'shipper' ? 'грузоотправителя' : 'грузополучателя'}: ${inn}`);
    return null;
  }
  const btn = $(role === 'shipper' ? 'cust-shipper-inn-lookup' : 'cust-consignee-inn-lookup');
  const oldText = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Ищу…'; }
  custPartySetStatus(role, 'muted', 'Ищу по ИНН…');
  try {
    const party = await lookupPartyByInn(inn);
    const fresh = custPartyFreshFromServer(party);
    if (!fresh.name && !fresh.inn) throw new Error('По ИНН ничего не найдено');
    custPartyMergeFreshIntoFields(role, fresh);
    custPartyMeta[role].fresh = fresh;
    custPartyMeta[role].director = fresh.director || custPartyMeta[role].director || '';
    custPartySetStatus(role, 'ok', `Найдено по ИНН: ${fresh.name || 'ИНН ' + inn}. Реквизиты подставлены — нажмите «Сверить с ФНС», чтобы проверить и сохранить в справочник.`);
    updateCustomerPartiesWarning();
    if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
    return fresh;
  } catch (e) {
    const msg = String((e && e.message) || e || 'Не удалось найти по ИНН');
    custPartySetStatus(role, 'err', msg.includes('ИНН') || msg.includes('найдено') ? msg : ('Не удалось найти по ИНН: ' + msg));
    return null;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = oldText || 'Найти по ИНН'; }
  }
}
function custPartyHideDiff(role) {
  const box = custPartyDiffEl(role);
  if (box) { box.hidden = true; box.innerHTML = ''; }
}
function custPartyRenderDiff(role, changes, fresh) {
  const box = custPartyDiffEl(role);
  if (!box) return;
  if (!changes.length) { custPartyHideDiff(role); return; }
  const rows = changes.map((c) => `<div class="cust-party-diff-row"><span class="cust-party-diff-label">${custPartyEsc(c.label)}:</span> `
    + `<span class="cust-party-diff-was">${custPartyEsc(c.was || '—')}</span> → <span class="cust-party-diff-now">${custPartyEsc(c.now || '—')}</span></div>`).join('');
  box.innerHTML = `<div class="cust-party-diff-title">Есть изменения — что заменить на актуальные?</div>${rows}`
    + `<div class="cust-party-actions"><button type="button" class="primary" data-cp-apply="1">Заменить на актуальные</button>`
    + `<button type="button" class="secondary" data-cp-keep="1">Оставить мои</button></div>`;
  box.hidden = false;
  const applyBtn = box.querySelector('[data-cp-apply]');
  const keepBtn = box.querySelector('[data-cp-keep]');
  if (applyBtn) applyBtn.onclick = () => custPartyApplyFresh(role, fresh);
  if (keepBtn) keepBtn.onclick = () => custPartyKeepMine(role);
}
function custPartyApplyFresh(role, fresh) {
  const meta = custPartyMeta[role];
  const f = fresh || meta.fresh || {};
  // Адрес: если ФНС дал только регион — не затираем им адрес выгрузки/полный адрес
  const regionOnly = custPartyClean(f.address).length <= 30 && !/[0-9,.]/.test(custPartyClean(f.address));
  const cur = custPartyReadRaw(role);
  const toWrite = { name: f.name || cur.name, inn: f.inn || cur.inn, kpp: f.kpp || cur.kpp, ogrn: f.ogrn || cur.ogrn };
  if (f.address && !(regionOnly && cur.address && !(role === 'consignee' && custPartyNormAddress(cur.address) === custPartyNormAddress(customerConsigneeUnloadAddress())))) {
    if (f.address && !regionOnly) toWrite.address = f.address;
    else if (!cur.address) toWrite.address = f.address;
  }
  custPartyWriteRaw(role, toWrite, Object.keys(toWrite));
  meta.verifiedAt = new Date().toISOString();
  meta.verifyStatus = 'ok';
  meta.verifySource = f.source || '';
  meta.director = f.director || meta.director || '';
  meta.fresh = null;
  custPartyHideDiff(role);
  custPartySetStatus(role, 'ok', `${custPartyCheckedText(meta.verifiedAt)} — заменено на актуальные, изменений больше нет.`);
  updateCustomerPartiesWarning();
  if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
  custPartySaveToServer(role);
}
function custPartyKeepMine(role) {
  const meta = custPartyMeta[role];
  meta.verifiedAt = new Date().toISOString();
  meta.verifyStatus = 'kept';
  meta.fresh = null;
  custPartyHideDiff(role);
  const d = custPartyDateLabel(meta.verifiedAt);
  custPartySetStatus(role, 'warn', `Оставлены ваши данные — расходится с ФНС${d ? ' (сверено ' + d + ')' : ''}.`);
  updateCustomerPartiesWarning();
  if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
  custPartySaveToServer(role);
}
async function custPartyVerify(role) {
  const inn = custPartyCurrentInn(role);
  if (!inn) {
    custPartySetStatus(role, 'err', `Укажите ИНН ${role === 'shipper' ? 'грузоотправителя' : 'грузополучателя'}, чтобы сверить с ФНС.`);
    return null;
  }
  if (typeof isValidInn === 'function' && !isValidInn(inn)) {
    custPartySetStatus(role, 'err', 'Проверьте ИНН: он некорректный.');
    return null;
  }
  const btn = $(role === 'shipper' ? 'cust-shipper-verify' : 'cust-consignee-verify');
  const oldText = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Сверяю…'; }
  custPartySetStatus(role, 'muted', 'Сверяю с ФНС…');
  custPartyHideDiff(role);
  try {
    const party = await lookupPartyByInn(inn);
    const fresh = custPartyFreshFromServer(party);
    if (!fresh.name && !fresh.inn) throw new Error('По ИНН ничего не найдено');
    const meta = custPartyMeta[role];
    const cur = custPartyReadRaw(role);
    const opts = role === 'consignee' ? { unloadAddress: customerConsigneeUnloadAddress() } : {};
    const diff = custPartyDiff({ ...cur, director: meta.director || '' }, fresh, opts);
    // пустые поля подставляем сразу (без «было → стало»)
    const fillKeys = Object.keys(diff.fills).filter((k) => k !== 'director');
    if (fillKeys.length) {
      const toWrite = {};
      fillKeys.forEach((k) => { toWrite[k] = diff.fills[k]; });
      if (diff.fills.address && role === 'consignee' && !cur.address && customerConsigneeUnloadAddress()) toWrite.address = customerConsigneeUnloadAddress();
      custPartyWriteRaw(role, toWrite, Object.keys(toWrite));
    }
    if (diff.fills.director) meta.director = diff.fills.director;
    meta.fresh = fresh;
    meta.verifySource = fresh.source || '';
    meta.verifiedAt = new Date().toISOString();
    if (!diff.changes.length) {
      meta.verifyStatus = 'ok';
      meta.verifiedAt = new Date().toISOString();
      custPartyHideDiff(role);
      custPartySetStatus(role, 'ok', `${custPartyCheckedText(meta.verifiedAt)}, изменений нет.`);
      updateCustomerPartiesWarning();
      if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
      custPartySaveToServer(role);
      return { ok: true, changes: [] };
    }
    meta.verifyStatus = 'changed';
    custPartySetStatus(role, 'warn', 'Найдены расхождения с ФНС — выберите, что оставить.');
    custPartyRenderDiff(role, diff.changes, fresh);
    updateCustomerPartiesWarning();
    if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
    return { ok: true, changes: diff.changes, fills: diff.fills };
  } catch (e) {
    const msg = String((e && e.message) || e || 'Не удалось сверить с ФНС');
    custPartySetStatus(role, 'err', msg.includes('ИНН') || msg.includes('найдено') ? msg : ('Не удалось сверить с ФНС: ' + msg));
    return null;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = oldText || 'Сверить с ФНС'; }
  }
}

/* ─────────── автозаполнение ГП из выгрузки и «получатель — я» ─────────── */
function syncCustomerConsigneeUi() {
  const sameEl = $('cust-consignee-same');
  const box = $('cust-consignee-fields');
  const meta = custPartyMeta.consignee;
  if (!sameEl || !box) { updateCustomerPartiesWarning(); return; }
  const unload = customerConsigneeUnloadAddress();
  // адрес ГП по умолчанию = адрес выгрузки (пока пользователь не поправил вручную)
  const addrEl = $('cust-consignee-address');
  if (addrEl && !meta.autoAddress && !addrEl.value) meta.autoAddress = true;
  if (addrEl && meta.autoAddress) addrEl.value = unload || '';
  // контакт ГП по умолчанию = контакт на выгрузке
  const uname = (($('cust-unloading-contact-name') || {}).value || '').trim();
  const uphone = (($('cust-unloading-contact-phone') || {}).value || '').trim();
  const cname = $('cust-consignee-contact-name');
  const cphone = $('cust-consignee-contact-phone');
  if (cname) {
    if (!meta.autoContact && !cname.value) meta.autoContact = true;
    if (meta.autoContact) cname.value = uname || '';
  }
  if (cphone) {
    if (!meta.autoContact && !cphone.value) meta.autoContact = true;
    if (meta.autoContact) cphone.value = uphone || '';
  }
  if (sameEl.checked) {
    // «получатель — я (заказчик)»: подставляем реквизиты заказчика, поля только для чтения
    if (!meta.prev) meta.prev = { name: (($('cust-consignee-name') || {}).value || ''), inn: (($('cust-consignee-inn') || {}).value || ''), kpp: (($('cust-consignee-kpp') || {}).value || ''), ogrn: (($('cust-consignee-ogrn') || {}).value || ''), address: (($('cust-consignee-address') || {}).value || '') };
    const co = resolveCustomerPortalCompany() || {};
    const unloadAddr = unload || '';
    custPartyWriteRaw('consignee', { name: co.name || '', inn: co.inn || '', kpp: co.kpp || '', ogrn: co.ogrn || '', address: co.address || unloadAddr });
    meta.companyId = co.id || '';
    meta.director = co.director || '';
    meta.verifiedAt = '';
    meta.verifyStatus = '';
    meta.fresh = null;
    custPartyHideDiff('consignee');
    custPartySetStatus('consignee', 'muted', 'Получатель — заказчик. Реквизиты взяты из вашей карточки.');
    ['name', 'inn', 'kpp', 'ogrn', 'address'].forEach((k) => {
      const el = $(CUST_PARTY_FIELDS.consignee[k]);
      if (el) el.readOnly = true;
    });
    const b1 = $('cust-consignee-inn-lookup'), b2 = $('cust-consignee-verify'), l = $('cust-consignee-list');
    if (b1) b1.disabled = true;
    if (b2) b2.disabled = true;
    if (l) l.disabled = true;
  } else {
    ['name', 'inn', 'kpp', 'ogrn', 'address'].forEach((k) => {
      const el = $(CUST_PARTY_FIELDS.consignee[k]);
      if (el) el.readOnly = false;
    });
    const b1 = $('cust-consignee-inn-lookup'), b2 = $('cust-consignee-verify'), l = $('cust-consignee-list');
    if (b1) b1.disabled = false;
    if (b2) b2.disabled = false;
    if (l) l.disabled = false;
    if (meta.prev) {
      custPartyWriteRaw('consignee', meta.prev);
      meta.prev = null;
      meta.companyId = '';
      meta.director = '';
      meta.verifiedAt = '';
      meta.verifyStatus = '';
      custPartySetStatus('consignee', '', '');
    }
  }
  updateCustomerPartiesWarning();
}
function resetCustomerPartyState() {
  custPartyMeta = {
    shipper: { verifiedAt: '', verifyStatus: '', verifySource: '', companyId: '', director: '', fresh: null, autoAddress: false, autoPhone: false, prev: null },
    consignee: { verifiedAt: '', verifyStatus: '', verifySource: '', companyId: '', director: '', fresh: null, autoAddress: false, autoContact: false, prev: null }
  };
  ['shipper', 'consignee'].forEach((role) => { custPartyHideDiff(role); custPartySetStatus(role, '', ''); });
  const warn = $('cust-parties-warning');
  if (warn) warn.hidden = true;
}
function custPartyClearVerifyOnEdit(role) {
  const meta = custPartyMeta[role];
  if (meta && meta.verifiedAt) {
    meta.verifiedAt = '';
    meta.verifyStatus = '';
    meta.verifySource = '';
    custPartyHideDiff(role);
    custPartySetStatus(role, 'muted', 'Данные изменены — нажмите «Сверить с ФНС», чтобы проверить снова.');
  }
  updateCustomerPartiesWarning();
  if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave();
}
function wireCustomerParties() {
  const shipSameEl = $('cust-shipper-same');
  if (shipSameEl && !shipSameEl.dataset.cpWired) {
    shipSameEl.dataset.cpWired = '1';
    const prevOnchange = shipSameEl.onchange;
    shipSameEl.onchange = () => {
      if (typeof prevOnchange === 'function') prevOnchange();
      else if (typeof syncCustomerShipperFields === 'function') syncCustomerShipperFields();
      if (typeof custPartyMeta !== 'undefined') {
        custPartyMeta.shipper.verifiedAt = ''; custPartyMeta.shipper.verifyStatus = ''; custPartyMeta.shipper.companyId = ''; custPartyMeta.shipper.director = '';
        custPartyHideDiff('shipper'); custPartySetStatus('shipper', '', '');
      }
      updateCustomerPartiesWarning();
    };
  }
  const conSameEl = $('cust-consignee-same');
  if (conSameEl && !conSameEl.dataset.cpWired) {
    conSameEl.dataset.cpWired = '1';
    conSameEl.onchange = () => { syncCustomerConsigneeUi(); if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave(); };
  }
  const bind = (id, fn) => {
    const el = $(id);
    if (el && !el.dataset.cpWired) { el.dataset.cpWired = '1'; el.onclick = fn; }
  };
  bind('cust-shipper-inn-lookup', () => custPartyLookupByInn('shipper'));
  bind('cust-shipper-verify', () => custPartyVerify('shipper'));
  bind('cust-consignee-inn-lookup', () => custPartyLookupByInn('consignee'));
  bind('cust-consignee-verify', () => custPartyVerify('consignee'));
  // ручная правка полей: помечаем, что адрес/контакт уже не «авто», и сбрасываем устаревшую сверку
  const editIds = ['cust-shipper-name', 'cust-shipper-inn', 'cust-shipper-kpp', 'cust-shipper-ogrn', 'cust-shipper-address', 'cust-shipper-phone'];
  editIds.forEach((id) => {
    const el = $(id);
    if (el && !el.dataset.cpEdit) {
      el.dataset.cpEdit = '1';
      el.addEventListener('input', () => custPartyClearVerifyOnEdit('shipper'));
    }
  });
  ['cust-consignee-name', 'cust-consignee-inn', 'cust-consignee-kpp', 'cust-consignee-ogrn', 'cust-consignee-address', 'cust-consignee-contact-name', 'cust-consignee-contact-phone'].forEach((id) => {
    const el = $(id);
    if (el && !el.dataset.cpEdit) {
      el.dataset.cpEdit = '1';
      el.addEventListener('input', () => {
        if (id === 'cust-consignee-address') { custPartyMeta.consignee.autoAddress = false; }
        if (id === 'cust-consignee-contact-name' || id === 'cust-consignee-contact-phone') { custPartyMeta.consignee.autoContact = false; }
        custPartyClearVerifyOnEdit('consignee');
      });
    }
  });
  // адрес выгрузки / контакты изменились → обновляем «авто»-поля ГП
  ['cust-unload', 'cust-unloading-contact-name', 'cust-unloading-contact-phone'].forEach((id) => {
    const el = $(id);
    if (el && !el.dataset.cpUnloadWired) {
      el.dataset.cpUnloadWired = '1';
      el.addEventListener('input', () => { syncCustomerConsigneeUi(); });
    }
  });
  custPartyRefreshList('shipper');
  custPartyRefreshList('consignee');
  syncCustomerConsigneeUi();
  updateCustomerPartiesWarning();
}

/* Запуск после загрузки всех блоков /z (part15 уже отработал, DOM формы на месте). */
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireCustomerParties);
  else wireCustomerParties();
}
