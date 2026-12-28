/** 28.12.2026: телефон — обзор заказа /a: секции одной строкой, тап раскрывает плитки + «Открыть раздел →». */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULE = readFileSync(path.join(WP, 'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-overview-compact.js'), 'utf8');
const CSS = readFileSync(path.join(WP, 'styles.part-24-order-overview-compact.css'), 'utf8');

/* ---------- мини-DOM под селекторы модуля ---------- */
function makeClassList(initial = '') {
  const set = new Set(String(initial).split(/\s+/).filter(Boolean));
  return { add: (...c) => c.forEach((x) => set.add(x)), remove: (...c) => c.forEach((x) => set.delete(x)), contains: (c) => set.has(c), setFrom(v) { set.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => set.add(x)); } };
}
function matchPart(el, part, scope) {
  if (part === ':scope') return el === scope;
  const m = String(part).match(/^([a-zA-Z][\w-]*)?((?:\.[\w-]+)*)$/);
  if (!m) return false;
  if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
  return m[2].split('.').filter(Boolean).every((c) => el.classList.contains(c));
}
function matches(el, selector, scope) {
  for (const alt of String(selector).split(',')) {
    const tokens = alt.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
    let i = tokens.length - 1, cur = el, ok = true;
    if (!matchPart(cur, tokens[i], scope)) continue;
    while (i > 0) {
      if (tokens[i - 1] === '>') {
        i -= 2; cur = cur.parent;
        if (!cur || !matchPart(cur, tokens[i], scope)) { ok = false; break; }
      } else {
        i -= 1; let p = cur.parent;
        while (p && !matchPart(p, tokens[i], scope)) p = p.parent;
        if (!p) { ok = false; break; }
        cur = p;
      }
    }
    if (ok) return true;
  }
  return false;
}
function makeEl(tag, opts = {}) {
  const el = {
    tagName: String(tag).toUpperCase(), id: opts.id || '', className: opts.className || '',
    classList: makeClassList(opts.className || ''), children: [], parent: null, attrs: {}, style: {},
    listeners: {}, open: false, hidden: false,
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    appendChild(c) {
      if (c.parent) { const at = c.parent.children.indexOf(c); if (at >= 0) c.parent.children.splice(at, 1); }
      c.parent = this; this.children.push(c); return c;
    },
    querySelectorAll(sel) {
      const scope = this, out = [];
      (function walk(n) { for (const c of n.children) { if (matches(c, sel, scope)) out.push(c); walk(c); } })(this);
      return out;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    addEventListener(type, fn) { (this.listeners[type] || (this.listeners[type] = [])).push(fn); },
    click() {
      let stopped = false;
      const ev = { target: this, stopPropagation() { stopped = true; }, preventDefault() {} };
      let n = this;
      while (n && !stopped) { (n.listeners.click || []).forEach((fn) => fn(ev)); n = n.parent; }
      if (this.tagName === 'SUMMARY' && this.parent && this.parent.tagName === 'DETAILS') this.parent.open = !this.parent.open;
    },
  };
  let className = String(opts.className || '');
  Object.defineProperty(el, 'className', { get() { return className; }, set(v) { className = String(v); el.classList.setFrom(className); } });
  Object.defineProperty(el, 'textContent', {
    get() { return this.children.length ? this.children.map((c) => c.textContent).join('') : (this._text || ''); },
    set(v) { this._text = String(v); this.children = []; },
  });
  return el;
}
function makeMetric(label, value) {
  const m = makeEl('div', { className: 'm' });
  const s = makeEl('span'); s.textContent = label;
  const b = makeEl('b'); b.textContent = value;
  m.appendChild(s); m.appendChild(b); return m;
}
function makeCard(group, title, metrics, hint, extra) {
  const card = makeEl('section', { className: 'form-section ota-card' + (extra ? ' ' + extra : '') });
  card.setAttribute('data-ota-group', group);
  const h2 = makeEl('h2', { className: 'form-section-title' }); h2.textContent = title; card.appendChild(h2);
  const strip = makeEl('div', { className: 'metric-strip' }); metrics.forEach(([l, v]) => strip.appendChild(makeMetric(l, v))); card.appendChild(strip);
  const p = makeEl('p', { className: 'form-section-hint' }); p.textContent = hint; card.appendChild(p);
  return card;
}
function defaultCards() {
  return [
    makeCard('route', 'Рейс', [['Подача', '28.12.2026 к 11:00'], ['Освобождение', '—'], ['Водитель', 'Наволоцкий Е.Н.'], ['ТС', 'М277НО 198']], 'Загрузка → Выгрузка Открыть раздел →'),
    makeCard('customer', 'Заказчик', [['Заказчик', "ООО 'Артдекор'"], ['ИНН', '7814717600'], ['Договор', '—'], ['Оплата', 'наличные']], 'Основной договор: — Открыть раздел →'),
    makeCard('cargo', 'Груз и ТС', [['Груз', 'Профиль ПВХ'], ['Мест', '5'], ['Вес', '—'], ['Кузов', '—']], 'Требования к ТС Открыть раздел →'),
    makeCard('money', 'Деньги и документы', [['Клиенту', '10 000 ₽'], ['Расходы', '5 214,66 ₽'], ['Прибыль', '—'], ['Документы', 'неполные']], 'Счёт/акт и документы Открыть раздел →', 'ota-card--money-brief'),
  ];
}
function makeEnv({ mobile = true, withEtrn = true } = {}) {
  const root = makeEl('div', { id: 'detail-form' });
  const head = makeEl('header', { className: 'admin-order-head-bar' });
  const strip = makeEl('div', { className: 'metric-strip ota-rich-facts' });
  ['Заказчик', 'Груз', 'Документы водителя', 'Оплата'].forEach((l) => strip.appendChild(makeMetric(l, '—')));
  if (withEtrn) {
    const e = makeEl('div', { className: 'etrn-checklist etrn-checklist--compact' });
    const step = makeEl('div', { className: 'etrn-check-step' }); step.textContent = 'ЭТрН: Закрыт'; e.appendChild(step); strip.appendChild(e);
  }
  head.appendChild(strip); root.appendChild(head);
  const grid = makeEl('div', { className: 'ota-cards-grid' });
  const cards = defaultCards(); cards.forEach((c) => grid.appendChild(c)); root.appendChild(grid);
  const sb = {
    window: { matchMedia: (q) => ({ matches: mobile && /max-width/.test(String(q)) }) },
    document: { querySelector: (s) => (s === '#detail-form' ? root : null), createElement: (t) => makeEl(t) },
  };
  vm.runInNewContext(MODULE, sb, { filename: 'lod-overview-compact.js' });
  return { sb, root, grid, cards, strip };
}

describe('обзор заказа /a на телефоне: секции строками', () => {
  it('Рейс/Заказчик/Груз свёрнуты, деньги не тронуты, поля и ссылка внутри раскрытия', () => {
    const { sb, root, cards } = makeEnv();
    const opened = cards.map(() => 0);
    cards.forEach((c, i) => c.addEventListener('click', () => { opened[i] += 1; }));
    sb.logistOrderOverviewCompactInit();
    assert.ok(root.classList.contains('ota-overview-compact'));
    const titles = ['Рейс', 'Заказчик', 'Груз и ТС'];
    cards.slice(0, 3).forEach((card, i) => {
      const det = card.children[0];
      assert.equal(det.tagName, 'DETAILS'); assert.equal(det.open, false);
      assert.ok(det.classList.contains('ota-card-fold'));
      assert.ok(!det.classList.contains('ota-acc'), 'не пересекаемся с guard money-compact');
      const sum = det.children[0];
      assert.equal(sum.tagName, 'SUMMARY');
      assert.equal(sum.querySelector('.ota-acc-title').textContent, titles[i]);
      assert.equal(det.querySelectorAll('.metric-strip .m').length, 4, 'плитки остались в DOM');
      assert.ok(/Открыть раздел/.test(det.querySelector('.form-section-hint').textContent), 'ссылка осталась');
      assert.equal(card.children.length, 1);
    });
    assert.equal(cards[0].querySelector('.ota-card-sum').textContent, 'подача 28.12 11:00 · Наволоцкий Е.Н. · М277НО 198');
    assert.equal(cards[1].querySelector('.ota-card-sum').textContent, "ООО 'Артдекор' · наличные");
    assert.equal(cards[2].querySelector('.ota-card-sum').textContent, 'Профиль ПВХ · 5 мест');
    const money = cards[3];
    assert.equal(money.children[0].tagName, 'H2');
    assert.ok(!money.querySelector('details'));
    assert.ok(!money.classList.contains('ota-card--folded'));
    money.children[0].click();
    // summary раскрывает секцию и НЕ открывает карточку (stopPropagation)
    cards[0].querySelector('details.ota-card-fold > summary').click();
    assert.equal(cards[0].children[0].open, true);
    assert.equal(opened[0], 0, 'клик по summary не ушёл в openGroup');
    // ссылка/плитки внутри раскрытия по-прежнему открывают карточку
    cards[0].querySelector('.form-section-hint').click();
    assert.equal(opened[0], 1);
  });
  it('шапка: 4 дублирующие плитки скрыты, ЭТрН остаётся строкой', () => {
    const { sb, root, strip } = makeEnv();
    sb.logistOrderOverviewCompactInit();
    assert.ok(strip.classList.contains('ota-rich-facts--compact'));
    assert.equal(strip.querySelectorAll('.m').length, 4, 'плитки остались в DOM, прячет CSS');
    assert.ok(!strip.classList.contains('ota-rich-facts--only-facts'));
    assert.ok(strip.querySelector('.etrn-checklist'));
    assert.match(CSS, /@media \(max-width:900px\)/);
    assert.ok(CSS.includes('.ota-rich-facts > .m{display:none}'));
    assert.ok(CSS.includes('details.ota-card-fold > summary'));
    assert.ok(CSS.includes('ota-card-fold > summary::-webkit-details-marker'));
    const noEtrn = makeEnv({ withEtrn: false });
    noEtrn.sb.logistOrderOverviewCompactInit();
    assert.ok(noEtrn.strip.classList.contains('ota-rich-facts--only-facts'));
    const multiEnv = makeEnv({ withEtrn: false }), multi = makeEl('div', { className: 'etrn-checklist etrn-checklist--multi' });
    multi.appendChild(makeEl('div', { className: 'etrn-leg-check' })); multi.appendChild(makeEl('div', { className: 'etrn-leg-check' }));
    multiEnv.strip.appendChild(multi); multiEnv.sb.logistOrderOverviewCompactInit();
    assert.equal(multiEnv.strip.querySelector('.ota-etrn-count').textContent, '2 плеча');
  });
  it('десктоп (>900px): ничего не оборачивается и не прячется', () => {
    const { sb, root, cards, strip } = makeEnv({ mobile: false });
    sb.logistOrderOverviewCompactInit();
    assert.ok(!root.classList.contains('ota-overview-compact'));
    assert.equal(cards[0].children[0].tagName, 'H2');
    assert.ok(!cards[0].querySelector('details'));
    assert.ok(!strip.classList.contains('ota-rich-facts--compact'));
  });

  it('повторный init и повторный openDetail (новый DOM) не плодят аккордеоны', () => {
    const { sb, root, grid, cards } = makeEnv();
    sb.logistOrderOverviewCompactInit();
    sb.logistOrderOverviewCompactInit();
    assert.equal(cards[0].children.length, 1);
    const fresh = defaultCards();
    grid.children = []; fresh.forEach((c) => { c.parent = grid; grid.children.push(c); });
    sb.logistOrderOverviewCompactInit();
    fresh.slice(0, 3).forEach((c) => {
      assert.equal(c.children.length, 1);
      assert.equal(c.children[0].tagName, 'DETAILS');
      assert.equal(c.children[0].open, false);
    });
    assert.ok(root.classList.contains('ota-overview-compact'));
  });
});
