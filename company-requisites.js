/* АРМАДА — реквизиты фирмы, которые заказчик правит сам (Евгений 28.10, «Делай по списку»).
 * Заказчик: КПП, ОГРН, юр./почтовый адрес, банк, контакты, e‑mail для документов. ИНН и название — только логист.
 * Логист: плашка «Заказчик изменил реквизиты» и журнал изменений в карточке фирмы. */

const COMPANY_REQ_LABELS = {
  kpp: 'КПП', ogrn: 'ОГРН', address: 'юр. адрес', postalAddress: 'почтовый адрес',
  bank: 'банк', contacts: 'контакты', docEmail: 'e‑mail для документов',
};

function companyReqShort(v) {
  if (v == null || v === '') return '—';
  if (Array.isArray(v)) return v.map((c) => c && c.name).filter(Boolean).join(', ') || '—';
  if (typeof v === 'object') return [v.bankName, v.bankBik && `БИК ${v.bankBik}`, v.bankAccount && `р/с ${v.bankAccount}`].filter(Boolean).join(', ') || '—';
  return String(v).slice(0, 80);
}

/** Для карточки у логиста: что и когда поменял заказчик. */
function companyRequisitesChangeHtml(c) {
  if (!c || !c.requisitesChangedByCustomerAt) return '';
  const audit = Array.isArray(c.requisitesAudit) ? c.requisitesAudit.slice(-10).reverse() : [];
  const fresh = !c.requisitesSeenAt || String(c.requisitesSeenAt) < String(c.requisitesChangedByCustomerAt);
  const when = (iso) => (typeof dateTime === 'function' ? dateTime(iso) : String(iso || '').replace('T', ' ').slice(0, 16));
  const last = audit[0];
  const head = fresh && last
    ? `<div class="hint" style="color:#b45309;font-weight:600">Заказчик изменил реквизиты ${esc(when(last.at))}: ${esc((last.changes || []).map((x) => COMPANY_REQ_LABELS[x.field] || x.field).join(', '))}. Проверьте перед новыми документами (сохранение карточки — «просмотрено»).</div>`
    : '';
  const rows = audit.map((a) => `<li>${esc(when(a.at))} — ${a.by === 'customer' ? 'заказчик' : esc(a.by || '')}${a.who ? ` (${esc(a.who)})` : ''}: ${(a.changes || [])
    .map((x) => `${esc(COMPANY_REQ_LABELS[x.field] || x.field)}: «${esc(companyReqShort(x.from))}» → «${esc(companyReqShort(x.to))}»`).join('; ')}</li>`).join('');
  return `${head}<details style="margin:6px 0"><summary style="cursor:pointer;font-size:.85rem">Журнал изменений реквизитов (${audit.length})</summary><ul style="font-size:.8rem;margin:6px 0 0 16px">${rows}</ul></details>`;
}

/** Кабинет заказчика: форма «Мои реквизиты». */
function renderCustomerRequisites() {
  const box = typeof $ === 'function' ? $('cust-requisites') : null;
  if (!box || typeof currentCustomer === 'undefined' || !currentCustomer) return;
  const co = typeof findCompanyById === 'function' ? findCompanyById(currentCustomer.companyId) : null;
  if (!co) { box.innerHTML = '<p class="hint">Карточка фирмы не найдена — обратитесь к перевозчику.</p>'; return; }
  const b = co.bank || {};
  const ct = (co.contacts || [])[0] || {};
  const ph = ct.phones && ct.phones[0] ? ct.phones[0].number : '';
  const inp = (id, label, val, attrs = '', cls = '') => `<div class="cust-field${cls ? ' ' + cls : ''}"><label for="${id}">${esc(label)}</label><input id="${id}" value="${esc(val || '')}" ${attrs} /><div class="error" data-req-err="${id}" hidden></div></div>`;
  box.innerHTML = `
    <p class="cust-req-note">ИНН ${esc(co.inn || '—')} · ${esc(co.name || '')} — меняет перевозчик. Остальное заполните сами.</p>
    <div class="cust-fgrid">
      ${inp('cust-req-kpp', 'КПП', co.kpp, 'inputmode="numeric" maxlength="9"')}
      ${inp('cust-req-ogrn', 'ОГРН / ОГРНИП', co.ogrn, 'inputmode="numeric" maxlength="15"')}
      ${inp('cust-req-address', 'Юридический адрес', co.address, '', 'cust-field-full')}
      ${inp('cust-req-postal', 'Почтовый адрес (если другой)', co.postalAddress, '', 'cust-field-full')}
      ${inp('cust-req-bank-name', 'Банк', b.bankName, '', 'cust-field-full')}
      ${inp('cust-req-bik', 'БИК', b.bankBik, 'inputmode="numeric" maxlength="9"')}
      ${inp('cust-req-account', 'Расчётный счёт', b.bankAccount, 'inputmode="numeric" maxlength="20"')}
      ${inp('cust-req-corr', 'Корр. счёт', b.bankCorrAccount, 'inputmode="numeric" maxlength="20"')}
      ${inp('cust-req-doc-email', 'E‑mail для счетов и актов', co.docEmail, 'type="email"')}
      ${inp('cust-req-contact-name', 'Контактное лицо (ФИО)', ct.name)}
      ${inp('cust-req-contact-phone', 'Телефон контакта', ph, 'inputmode="tel"')}
      ${inp('cust-req-contact-email', 'E‑mail контакта', ct.email, 'type="email"')}
    </div>
    <div class="error" id="cust-req-err" hidden></div>
    <p class="hint" id="cust-req-ok" hidden>Сохранено. Перевозчик увидит изменения в карточке.</p>
    <div class="cust-req-actions"><button type="button" class="primary" id="cust-req-save">Сохранить реквизиты</button></div>`;
  const btn = $('cust-req-save');
  if (btn) btn.onclick = () => saveCustomerRequisites(co);
}

const CUST_REQ_FIELD_INPUT = {
  kpp: 'cust-req-kpp', ogrn: 'cust-req-ogrn', bankBik: 'cust-req-bik', bankAccount: 'cust-req-account',
  bankCorrAccount: 'cust-req-corr', docEmail: 'cust-req-doc-email', 'contacts.0.email': 'cust-req-contact-email',
};

async function saveCustomerRequisites(co) {
  const val = (id) => (($(id) || {}).value || '').trim();
  document.querySelectorAll('[data-req-err]').forEach((x) => { x.hidden = true; x.textContent = ''; });
  const err = $('cust-req-err');
  const okMsg = $('cust-req-ok');
  if (err) err.hidden = true;
  if (okMsg) okMsg.hidden = true;
  const prevContacts = Array.isArray(co.contacts) ? co.contacts : [];
  const first = { id: prevContacts[0] && prevContacts[0].id, name: val('cust-req-contact-name'), phone: val('cust-req-contact-phone'), email: val('cust-req-contact-email') };
  const body = {
    kpp: val('cust-req-kpp'), ogrn: val('cust-req-ogrn'), address: val('cust-req-address'), postalAddress: val('cust-req-postal'),
    docEmail: val('cust-req-doc-email'),
    bank: { bankName: val('cust-req-bank-name'), bankBik: val('cust-req-bik'), bankAccount: val('cust-req-account'), bankCorrAccount: val('cust-req-corr') },
    contacts: [first, ...prevContacts.slice(1).map((c) => ({ id: c.id, name: c.name, title: c.title, phone: c.phones && c.phones[0] ? c.phones[0].number : '', email: c.email || '' }))],
  };
  const btn = $('cust-req-save');
  if (btn) { btn.disabled = true; btn.textContent = 'Сохранение…'; }
  try {
    if (typeof ensureArmadaApiToken === 'function') await ensureArmadaApiToken({});
    const res = await fetchArmadaApi('/customer/requisites', { method: 'POST', headers: armadaApiJsonHeaders(), body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const fields = data.fields || {};
      Object.entries(fields).forEach(([k, msg]) => {
        const box = document.querySelector(`[data-req-err="${CUST_REQ_FIELD_INPUT[k] || ''}"]`);
        if (box) { box.textContent = msg; box.hidden = false; }
      });
      if (err) { err.textContent = data.message || (Object.keys(fields).length ? 'Проверьте отмеченные поля.' : 'Не удалось сохранить. Попробуйте позже.'); err.hidden = false; }
      return;
    }
    if (data.company && typeof upsertCompany === 'function') upsertCompany({ ...data.company, roles: data.company.roles });
    if (typeof persistLocalOnly === 'function') persistLocalOnly();
    if (okMsg) okMsg.hidden = false;
  } catch (e) {
    if (err) { err.textContent = 'Нет связи с сервером. Попробуйте позже.'; err.hidden = false; }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Сохранить реквизиты'; }
  }
}
