/* «Модули кабинетов» компактно (Евгений 18.11: «бесконечный скролл, очень много всего создано, я даже до конца не долистал»).
 * Вкладки сверху: Кабинеты · Создать · Тарифы · Оплата частников. Кабинеты — короткие строки с поиском; полная карточка
 * (тариф, модули, функции «Документов», оплата) — только у раскрытого. Тестовые кабинеты прогонов — в свёрнутой группе внизу.
 * Кнопки и data-атрибуты карточки прежние (aent-open-admin-entitlements.js, wireAdminEntitlementsForm), раннер раскрывает
 * нужный кабинет через entOpenSpace(id). */
let entTab = 'spaces';
let entOpenSid = null;
let entQuery = '';
let entTestOpen = false;

/** Кабинеты, которые заводят прогоны и симуляции (QA, тест, смок, снимок, BW-…, RP…). */
function entIsTestSpace(sp) {
  const s = `${(sp && sp.name) || ''} ${(sp && sp.id) || ''}`;
  return /(^|[^a-zа-я])(qa|bw-\d|rp\d+)|тест|test|смок|снимок|staging-|roleplay|qa-/i.test(s);
}

function entCompactStyles() {
  if (document.getElementById('ent-compact-style')) return;
  const st = document.createElement('style');
  st.id = 'ent-compact-style';
  st.textContent = '.ent-tabs{display:flex;gap:6px;overflow-x:auto;margin:4px 0 10px;padding-bottom:2px}.ent-tabs button{width:auto;flex:0 0 auto;min-height:40px;padding:0 14px;border-radius:999px}' +
    '.ent-tabs button.on{background:var(--accent,#0E7C86);color:#fff;border-color:transparent}' +
    '.ent-row{display:flex;align-items:center;gap:8px;width:100%;text-align:left;min-height:48px;padding:8px 12px;margin:0 0 6px;border:1px solid var(--line,#E4E2DD);border-radius:12px;background:var(--card,#fff);color:inherit}' +
    '.ent-row b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.ent-row span{font-size:12px;color:var(--muted,#555F70);white-space:nowrap}' +
    '.ent-open label,.ent-tariff label{display:flex!important;align-items:center;gap:10px;min-height:40px;margin:0!important;font-size:14px!important}.ent-open input[type=checkbox],.ent-tariff input[type=checkbox]{width:22px;height:22px;min-height:0;margin:0;flex:0 0 auto}' +
    '.ent-open{margin:-2px 0 10px}.ent-search{width:100%;min-height:44px;margin:0 0 8px}.ent-test{margin-top:10px}.ent-test>summary{cursor:pointer;padding:10px 4px;color:var(--muted,#555F70)}';
  document.head.appendChild(st);
}

function entSpaceRowMeta(sp, tariffs) {
  const tid = typeof spaceProductTariffIdFromSpace === 'function' ? spaceProductTariffIdFromSpace(sp) : '';
  const t = (tariffs || []).find((x) => x && x.id === tid);
  const kind = sp.cabinetKind === 'owner_driver' ? 'частник' : 'ТК';
  const ov = sp.moduleOverrides ? Object.keys(sp.moduleOverrides).length : 0;
  return [kind, t ? t.labelRu || t.id : '', ov ? `изменено модулей: ${ov}` : ''].filter(Boolean).join(' · ');
}

function entSpaceListHtml(list, tariffs) {
  return list.map((sp) => {
    const open = entOpenSid === sp.id;
    return `<button type="button" class="ent-row secondary" data-ent-open="${esc(sp.id)}" aria-expanded="${open}">
      <b>${esc(sp.name || sp.id)}</b><span>${esc(entSpaceRowMeta(sp, tariffs))}</span><span aria-hidden="true">${open ? '▴' : '▾'}</span></button>
      ${open ? `<div class="ent-open">${entSpaceRowsHtml([sp], tariffs)}</div>` : ''}`;
  }).join('');
}

function entSpacesTabHtml(spaces, tariffs) {
  const q = entQuery.trim().toLowerCase();
  const hit = (sp) => !q || sp.id === entOpenSid || `${sp.name || ''} ${sp.id || ''}`.toLowerCase().includes(q);
  const found = spaces.filter(hit);
  const real = found.filter((sp) => !entIsTestSpace(sp) || sp.id === entOpenSid);
  const test = found.filter((sp) => entIsTestSpace(sp) && sp.id !== entOpenSid);
  return `<input type="search" class="ent-search" id="ent-search" placeholder="Поиск кабинета по названию" value="${esc(entQuery)}" />
    <p class="meta" style="margin:0 0 8px">Кабинетов: ${spaces.length}${q ? ` · найдено ${found.length}` : ''}. Нажмите на кабинет — откроются тариф и модули.</p>
    ${entSpaceListHtml(real, tariffs) || '<p class="empty">Ничего не найдено</p>'}
    ${test.length ? `<details class="ent-test" id="ent-test"${entTestOpen || q ? ' open' : ''}><summary>Тестовые кабинеты прогонов — ${test.length}</summary>${entSpaceListHtml(test, tariffs)}</details>` : ''}`;
}

function entCompactHtml(tariffEditor, ownerTable, spaces, tariffs) {
  entCompactStyles();
  const tabs = [['spaces', `Кабинеты · ${spaces.length}`], ['create', 'Создать'], ['tariffs', 'Тарифы'], ['pay', 'Оплата частников']];
  const body = entTab === 'create'
    ? `${typeof superNewOrgFormHtml === 'function' ? superNewOrgFormHtml() : ''}${entOwnerCreateHtml()}`
    : entTab === 'tariffs'
      ? `<p class="cat-panel-hint">Шаблоны тарифов частного перевозчика: какие модули входят. Это не тарифы раздела «Тарифы и оплата».</p><div class="ent-tariff">${tariffEditor || '<p class="empty">Нет тарифов в каталоге</p>'}</div>`
      : entTab === 'pay' ? ownerTable : entSpacesTabHtml(spaces, tariffs);
  return `<div class="ent-tabs" role="tablist">${tabs.map(([id, lab]) => `<button type="button" role="tab" class="secondary${entTab === id ? ' on' : ''}" data-ent-tab="${id}" aria-selected="${entTab === id}">${esc(lab)}</button>`).join('')}</div>${body}`;
}

/** Раскрыть кабинет (и для раннера lc-s5-staff). */
function entOpenSpace(sid) {
  entTab = 'spaces';
  entOpenSid = sid || null;
  if (typeof renderAdminEntitlements === 'function') renderAdminEntitlements();
}

function wireEntCompact(form) {
  form.querySelectorAll('[data-ent-tab]').forEach((b) => { b.onclick = () => { entTab = b.dataset.entTab; renderAdminEntitlements(); }; });
  form.querySelectorAll('[data-ent-open]').forEach((b) => {
    b.onclick = () => entOpenSpace(entOpenSid === b.dataset.entOpen ? null : b.dataset.entOpen);
  });
  const t = form.querySelector('#ent-test');
  if (t) t.ontoggle = () => { entTestOpen = t.open; };
  const s = form.querySelector('#ent-search');
  if (s) {
    s.oninput = () => {
      entQuery = s.value;
      const pos = s.selectionStart;
      renderAdminEntitlements();
      const n = document.getElementById('ent-search');
      if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} }
    };
  }
}

function entOwnerCreateHtml() {
  return `    <section class="card" style="margin-bottom:14px;border:1px solid rgba(59,130,246,.35)">
      <h2 class="owner-driver-h2">Создать частного перевозчика</h2>
      <p class="meta">Одним действием: фирма (тариф Базовый, 1 машина) + учётка + ТС. Вход только через <a href="/o/" target="_blank" rel="noopener">/o/</a>.</p>
      <label>ФИО</label><input id="ent-new-owner-name" autocomplete="name" />
      <label>Телефон</label><input id="ent-new-owner-phone" inputmode="tel" autocomplete="tel" />
      <label>PIN (от 4 цифр)</label><input id="ent-new-owner-pin" inputmode="numeric" maxlength="8" autocomplete="off" />
      <label>Название фирмы</label><input id="ent-new-owner-firm" />
      <label>ИНН (необязательно)</label><input id="ent-new-owner-inn" inputmode="numeric" />
      <label>Госномер машины</label><input id="ent-new-owner-plate" />
      <button type="button" class="primary" id="ent-new-owner-submit" style="margin-top:10px">Создать кабинет</button>
      <p class="error" id="ent-new-owner-error" role="status"></p>
    </section>`;
}
