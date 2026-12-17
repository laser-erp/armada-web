/* «Модули кабинетов» компактно (Евгений 18.11: «бесконечный скролл, очень много всего создано, я даже до конца не долистал»).
 * Вкладки сверху: Кабинеты · Создать · Тарифы · Оплата частников. Кабинеты — короткие строки с поиском; полная карточка
 * (тариф, модули, функции «Документов», оплата) — только у раскрытого. Тестовые кабинеты прогонов — в свёрнутой группе внизу.
 * Кнопки и data-атрибуты карточки прежние (aent-open-admin-entitlements.js, wireAdminEntitlementsForm), раннер раскрывает
 * нужный кабинет через entOpenSpace(id).
 * Вариант 1 (task-34): единый стиль супер-админа — KPI, вкладки-карточка, строки-карточки с чипами; «частный» вместо «ТК». */
let entTab = 'spaces';
let entOpenSid = null;
let entQuery = '';
let entTestOpen = false;

/** Кабинеты, которые заводят прогоны и симуляции (QA, тест, смок, снимок, BW-…, RP…). */
function entIsTestSpace(sp) {
  const s = `${(sp && sp.name) || ''} ${(sp && sp.id) || ''}`;
  return /(^|[^a-zа-я])(qa|bw-\d|rp\d+)|тест|test|смок|снимок|staging-|roleplay|qa-/i.test(s);
}

/** Тип кабинета: частный перевозчик (владелец-водитель) или ТК. */
function entSpaceKindLabel(sp) {
  return sp && sp.cabinetKind === 'owner_driver' ? 'частный' : 'ТК';
}

function entCompactStyles() {
  if (document.getElementById('ent-compact-style')) return;
  const st = document.createElement('style');
  st.id = 'ent-compact-style';
  st.textContent = '.ent-tabs{display:flex;align-items:stretch;gap:6px;overflow-x:auto;flex:0 0 auto;min-height:46px;margin:4px 0 12px;padding:0 6px;background:var(--card,#fff);border:1px solid var(--line,#E2E2DE);border-radius:14px}' +
    '.ent-tabs button{width:auto;flex:0 0 auto;min-height:40px;padding:0 14px;border-radius:999px}' +
    '.ent-tabs button.on{background:var(--accent,#E01F26);color:#fff;border-color:transparent}' +
    '.ent-row{display:flex;align-items:center;gap:8px;width:100%;text-align:left;min-height:48px;padding:8px 12px;margin:0 0 6px;border:1px solid var(--line,#E4E2DD);border-radius:12px;background:var(--card,#fff);color:inherit}' +
    '.ent-row b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.ent-row span{font-size:12px;color:var(--muted,#555F70);white-space:nowrap}' +
    '.ent-open label,.ent-tariff label{display:flex!important;align-items:center;gap:10px;min-height:40px;margin:0!important;font-size:14px!important}.ent-open input[type=checkbox],.ent-tariff input[type=checkbox]{width:22px;height:22px;min-height:0;margin:0;flex:0 0 auto}' +
    '.ent-open{margin:-2px 0 10px}.ent-search{width:100%;min-height:44px;margin:0 0 8px}.ent-test{margin-top:10px}.ent-test>summary{cursor:pointer;padding:10px 4px;color:var(--muted,#555F70)}';
  document.head.appendChild(st);
}

function entRowIconSvg(owner) {
  if (owner) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h11v8H3z"/><path d="M14 10h3l3 3v3h-6v-6z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V6l8-3 8 3v15"/><path d="M9 21v-6h6v6"/><path d="M8 9h.01M12 9h.01M16 9h.01M8 13h.01M12 13h.01M16 13h.01"/></svg>';
}

function entSpaceRowMeta(sp, tariffs) {
  const tid = typeof spaceProductTariffIdFromSpace === 'function' ? spaceProductTariffIdFromSpace(sp) : '';
  const t = (tariffs || []).find((x) => x && x.id === tid);
  const kind = entSpaceKindLabel(sp);
  const ov = sp.moduleOverrides ? Object.keys(sp.moduleOverrides).length : 0;
  return [kind, t ? `тариф ${t.labelRu || t.id}` : 'тариф не задан', ov ? `изменено модулей: ${ov}` : ''].filter(Boolean).join(' · ');
}

/** Чипы строки кабинета: тип (ТК / частный), тариф, изменённые модули. */
function entSpaceChipsHtml(sp, tariffs) {
  const tid = typeof spaceProductTariffIdFromSpace === 'function' ? spaceProductTariffIdFromSpace(sp) : '';
  const t = (tariffs || []).find((x) => x && x.id === tid);
  const owner = sp.cabinetKind === 'owner_driver';
  const ov = sp.moduleOverrides ? Object.keys(sp.moduleOverrides).length : 0;
  return [
    `<span class="chip sup-kind ${owner ? 'is-owner' : 'is-tk'}">${esc(entSpaceKindLabel(sp))}</span>`,
    t ? `<span class="chip blue">${esc(t.labelRu || t.id)}</span>` : '',
    ov ? `<span class="chip amber">изменено: ${ov}</span>` : '',
  ].filter(Boolean).join('');
}

function entSpaceListHtml(list, tariffs) {
  return list.map((sp) => {
    const open = entOpenSid === sp.id;
    const owner = sp.cabinetKind === 'owner_driver';
    const isTest = entIsTestSpace(sp);
    const meta = entSpaceRowMeta(sp, tariffs);
    return `<div class="ent-row${open ? ' open' : ''}${isTest ? ' test' : ''}">
      <button type="button" class="ent-row-main" data-ent-open="${esc(sp.id)}" aria-expanded="${open}">
        <span class="ent-row-icon${owner ? ' is-owner' : ''}" aria-hidden="true">${entRowIconSvg(owner)}</span>
        <span class="ent-row-body">
          <span class="ent-row-name">${esc(sp.name || sp.id)}</span>
          <span class="ent-row-meta">${esc(meta)}</span>
        </span>
      </button>
      <span class="ent-row-chips">${entSpaceChipsHtml(sp, tariffs)}</span>
      <button type="button" class="ent-row-enter" data-sup-enter="${esc(sp.id)}">${owner ? 'Войти в /o/' : 'Войти в кабинет'}</button>
      <button type="button" class="ent-row-chev" data-ent-open="${esc(sp.id)}" aria-label="${open ? 'Свернуть' : 'Раскрыть'} кабинет" aria-expanded="${open}">${open ? '▴' : '▾'}</button>
    </div>
    ${open ? `<div class="ent-open">${entSpaceRowsHtml([sp], tariffs)}</div>` : ''}`;
  }).join('');
}

function entSpacesTabHtml(spaces, tariffs) {
  const q = entQuery.trim().toLowerCase();
  const hit = (sp) => !q || sp.id === entOpenSid || `${sp.name || ''} ${sp.id || ''}`.toLowerCase().includes(q);
  const found = spaces.filter(hit);
  const real = found.filter((sp) => !entIsTestSpace(sp) || sp.id === entOpenSid);
  const test = found.filter((sp) => entIsTestSpace(sp) && sp.id !== entOpenSid);
  return `<div class="ent-search-row">
      <input type="search" class="ent-search" id="ent-search" placeholder="Поиск кабинета по названию или ИНН" value="${esc(entQuery)}" aria-label="Поиск кабинета" />
      <span class="ent-search-meta">Кабинетов: ${spaces.filter((sp) => !entIsTestSpace(sp)).length}${spaces.some(entIsTestSpace) ? ` · тестовых: ${spaces.filter(entIsTestSpace).length}` : ''}${q ? ` · найдено ${found.length}` : ''}</span>
    </div>
    <div class="ent-list">
      ${entSpaceListHtml(real, tariffs) || '<div class="empty-box"><b>Ничего не найдено</b><span>Проверьте название или ИНН кабинета.</span></div>'}
      ${test.length ? `<details class="ent-test" id="ent-test"${entTestOpen || q ? ' open' : ''}><summary><span class="ent-test-chev" aria-hidden="true">▸</span> Тестовые кабинеты прогонов <span class="chip">${test.length}</span><span class="ent-test-hint">QA, смок, снимок, roleplay — не входят в счётчик «Кабинеты»</span></summary>${entSpaceListHtml(test, tariffs)}</details>` : ''}
    </div>`;
}

function entCompactHtml(tariffEditor, ownerTable, spaces, tariffs) {
  entCompactStyles();
  const real = spaces.filter((sp) => !entIsTestSpace(sp));
  const test = spaces.filter((sp) => entIsTestSpace(sp));
  const tkCount = real.filter((sp) => sp.cabinetKind !== 'owner_driver').length;
  const ownerCount = real.filter((sp) => sp.cabinetKind === 'owner_driver').length;
  const tabs = [['spaces', 'Кабинеты', real.length], ['create', 'Создать', null], ['tariffs', 'Тарифы', null], ['pay', 'Оплата частников', null]];
  const tabbar = `<div class="ent-tabs" role="tablist" aria-label="Модули кабинетов">${tabs.map(([id, lab, cnt]) => `<button type="button" role="tab" class="ent-tab${entTab === id ? ' on' : ''}" data-ent-tab="${id}" aria-selected="${entTab === id}">${esc(lab)}${cnt != null ? ` <span class="ent-tab-cnt">${cnt}</span>` : ''}</button>`).join('')}</div>`;
  let lead = '';
  if (entTab === 'spaces') {
    lead = typeof supKpiHtml === 'function' ? supKpiHtml([
      { v: real.length, u: 'кабинета', l: `Всего: ${tkCount} ТК + ${ownerCount} частных`, tone: 'blue' },
      { v: tkCount, u: 'ТК', l: 'Кабинеты перевозчиков', tone: 'green' },
      { v: ownerCount, u: 'частных', l: 'Частные перевозчики · вход /o/', tone: 'red' },
      { v: test.length, u: 'тестовых', l: 'QA, смок и прогоны', tone: '' },
    ]) : '';
  }
  const body = entTab === 'create'
    ? `<div class="ent-create-grid">${typeof superNewOrgFormHtml === 'function' ? superNewOrgFormHtml() : ''}${entOwnerCreateHtml()}</div>`
    : entTab === 'tariffs'
      ? `<p class="cat-panel-hint ent-tariff-hint">Шаблоны тарифов частного перевозчика: какие модули входят. Это не тарифы раздела «Тарифы и оплата».</p><div class="ent-tariff">${tariffEditor || '<p class="empty">Нет тарифов в каталоге</p>'}</div>`
      : entTab === 'pay' ? `<div class="ent-pay">${ownerTable}</div>` : entSpacesTabHtml(spaces, tariffs);
  return `${tabbar}${lead}${body}`;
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
  const f = (id, label, attrs = '') => `<label class="fld"><span>${esc(label)}</span><input id="${id}" ${attrs} /></label>`;
  return `<section class="card ent-create-card" id="ent-owner-create">
      <div class="ent-create-head">
        <h2 class="ent-create-title">Создать частного перевозчика</h2>
        <span class="chip sup-kind is-owner">частный · /o/</span>
      </div>
      <p class="ent-create-sub">Одним действием: фирма (тариф Базовый, 1 машина) + учётка + ТС. Вход только через <a href="/o/" target="_blank" rel="noopener">/o/</a>.</p>
      ${f('ent-new-owner-name', 'ФИО', 'autocomplete="name" placeholder="Петров Пётр Петрович"')}
      ${f('ent-new-owner-phone', 'Телефон', 'inputmode="tel" autocomplete="tel" placeholder="+7 900 000-00-00"')}
      ${f('ent-new-owner-pin', 'PIN (от 4 цифр)', 'inputmode="numeric" maxlength="8" autocomplete="off" placeholder="••••"')}
      ${f('ent-new-owner-firm', 'Название фирмы (ИП или «…»)', 'placeholder="ИП Петров П.П."')}
      ${f('ent-new-owner-inn', 'ИНН (необязательно)', 'inputmode="numeric" placeholder="10 или 12 цифр"')}
      ${f('ent-new-owner-plate', 'Госномер машины', 'placeholder="А123ВС 77"')}
      <div class="ent-form-note">Тариф «Базовый»: 1 машина, модули частного перевозчика. Учётка, фирма и ТС создаются вместе; лимиты и модули проверяются на API.</div>
      <button type="button" class="primary ent-create-submit" id="ent-new-owner-submit">Создать кабинет</button>
      <p class="error" id="ent-new-owner-error" role="status"></p>
    </section>`;
}
