/* Экран «Задачи» (/a): автозадачи по заказам. Данные — state.orders/state.invoices + платёжный календарь (/payments/calendar). */
let tasksFilter = 'all';
let tasksCalRows = [];
let tasksLoading = false, tasksError = '';

function tasksTodayIso(){ return (typeof paycalTodayIso === 'function') ? paycalTodayIso() : new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); }
function tasksRu(iso){ const s = String(iso || ''); const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; }
function tasksMoscow(iso){
  const d = new Date(String(iso || '')); if (isNaN(d.getTime())) return '';
  try { return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d).replace(',', ''); } catch (_) { return ''; }
}
function tasksMoneyRub(v){ const n = Number(v); return Number.isFinite(n) ? Math.round(n).toLocaleString('ru-RU') + ' ₽' : ''; }
function tasksRubFromKop(k){ const n = Number(k); return Number.isFinite(n) ? tasksMoneyRub(n / 100) : ''; }
function tasksShortDriver(name){
  const p = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (p.length < 2) return p[0] || '';
  return p[0] + ' ' + p.slice(1).map(x => x[0].toUpperCase() + '.').join('');
}
function tasksOrderPrice(o){
  const p = Number(o && o.priceForClient); if (p > 0) return p;
  const map = { withVat: o && o.rateWithVat, withoutVat: o && o.rateWithoutVat, cash: o && o.rateCash };
  const r = Number(map[o && o.paymentForm]); if (r > 0) return r;
  const c = Number(o && o.rateCash); return c > 0 ? c : null;
}
function tasksInvoiceFor(o, invoices, row){
  const list = Array.isArray(invoices) ? invoices : [];
  const strict = typeof invoiceIsIssued === 'function' && (typeof orderCalcNew !== 'function' || orderCalcNew(o));
  const inv = list.find(i => i && !i.deletedAt && i.orderId === o.id && i.invoiceKind !== 'supplement' && i.kind !== 'supplement' && (!strict || invoiceIsIssued(i) || (typeof invoiceIsCashPseudo === 'function' && invoiceIsCashPseudo(i))));
  if (inv) return inv;
  const rowInv = row && row.invoiceId ? list.find(i => i && i.id === row.invoiceId) : null;
  if (rowInv && strict && !invoiceIsIssued(rowInv) && !(typeof invoiceIsCashPseudo === 'function' && invoiceIsCashPseudo(rowInv))) return null;
  return row && row.invoiceId ? { id: row.invoiceId, number: row.externalInvoiceNo || '' } : null;
}
function tasksInvoiceNo(inv, row){ return String((inv && (inv.number || inv.invoiceNo || inv.no)) || (row && row.externalInvoiceNo) || ''); }
function tasksDriverRemarks(o){
  const vals = [o && o.unloadRemarks];
  (Array.isArray(o && o.routePoints) ? o.routePoints : []).forEach(p => { if (p && p.unloadRemarks) vals.push(p.unloadRemarks); });
  return vals.map(v => String(v || '').trim()).filter(v => v && !/^(нет|без)\s+замечан/i.test(v)).join('; ');
}
function tasksActTracked(row){ return !!(row && row.docsRequired !== false && !row.isCash && row.termKind !== 'cash'); }
function tasksTaskTypeRank(t){ return { calc: 1, invoice: 2, act: 3, docs: 4, track: 5, payment: 6, cash: 7, driver: 8 }[t.type] || 9; }
function tasksIsDoc(t){ return t.type === 'invoice' || t.type === 'act' || t.type === 'docs' || t.type === 'track'; }

/** Чистая сборка задач: orders + state.invoices + строки календаря + «сегодня» (ISO). */
function tasksBuild(orders, invoices, calRows, today){
  const rowsByOrder = new Map();
  (calRows || []).forEach(r => {
    if (!r || !r.orderId || r.cancelledAt || r.archivedAt) return;
    if (!rowsByOrder.has(r.orderId)) rowsByOrder.set(r.orderId, []);
    rowsByOrder.get(r.orderId).push(r);
  });
  const out = [];
  (orders || []).forEach(o => {
    if (!o || !o.id || !o.closedAt || o.cancelledAt || o.deletedAt) return;
    const row = (rowsByOrder.get(o.id) || [])[0] || null;
    const price = tasksOrderPrice(o);
    const inv = tasksInvoiceFor(o, invoices, row);
    const seq = Number(o.sequentialNumber) || 0;
    const customer = String(o.customer || (row && row.customerName) || '');
    const base = { orderId: o.id, seq, order: o, row };
    if (!price) {
      out.push({ ...base, key: o.id + ':calc', type: 'calc', tag: 'расчёт', title: 'Рассчитать заказ',
        note: [tasksMoscow(o.closedAt), o.driverName ? 'водитель ' + tasksShortDriver(o.driverName) : '', 'нет ставки клиенту'].filter(Boolean).join(' · ') });
      return;
    }
    if (!inv) {
      out.push({ ...base, key: o.id + ':invoice', type: 'invoice', tag: 'счёт', title: 'Выставить счёт',
        note: ['Рассчитан', customer, tasksMoneyRub(price)].filter(Boolean).join(' · ') });
    }
    const paid = !!(row && row.paymentState === 'paid');
    if (inv && row) {
      const actTracked = tasksActTracked(row);
      if (actTracked && !(typeof tasksClosedHasAct === 'function' ? tasksClosedHasAct(o, inv, row) : (row.actNo || row.externalActId))) {
        out.push({ ...base, key: o.id + ':act', type: 'act', tag: 'документы', title: 'Акт выполненных работ',
          note: [customer, 'счёт ' + (tasksInvoiceNo(inv, row) ? '№' + tasksInvoiceNo(inv, row) : 'выставлен'), 'акт не готов'].filter(Boolean).join(' · ') });
      } else if (!row.isCash && row.termKind !== 'cash' && row.termKind !== 'none' && row.docsRequired !== false && !row.docsSentAt) {
        out.push({ ...base, key: o.id + ':docs', type: 'docs', tag: 'документы', title: 'Отправить документы',
          note: [customer, 'счёт' + (actTracked ? ' и акт' : '') + ' готовы', 'документы не отправлены'].filter(Boolean).join(' · ') });
      } else if (!row.isCash && row.termKind !== 'cash' && row.termKind !== 'none' && row.docsRequired !== false && row.docsSentAt && !row.trackNo) {
        out.push({ ...base, key: o.id + ':track', type: 'track', tag: 'документы', title: 'Вписать трек-номер',
          note: [customer, 'документы отправлены ' + tasksRu(row.docsSentAt), 'нужен трек-номер'].filter(Boolean).join(' · ') });
      }
    }
    if (typeof tasksClosedExtras === 'function') out.push(...tasksClosedExtras(o, inv, row, price, today).map(t => ({ ...base, ...t })));
    if (row && !paid && !row.isCash && Number(row.remainingKop) > 0 && row.dueDate) {
      const due = String(row.dueDate);
      const overdue = due < today;
      out.push({ ...base, key: o.id + ':pay:' + due, type: 'payment', tag: 'оплата',
        title: overdue ? 'Просрочено: получить оплату' : (due === today ? 'Ждём оплату (срок сегодня)' : 'Ждём оплату'),
        note: [customer, tasksRubFromKop(row.remainingKop), 'срок ' + tasksRu(due)].filter(Boolean).join(' · '),
        amountKop: Number(row.remainingKop), dueDate: due, overdue });
    }
    if (row && (o.paymentForm === 'cash' || row.isCash) && row.paymentState !== 'paid' && Number(row.remainingKop) > 0) {
      out.push({ ...base, key: o.id + ':cash', type: 'cash', tag: 'оплата', title: 'Получить оплату',
        note: ['Наличные', customer, tasksRubFromKop(row.remainingKop)].filter(Boolean).join(' · '),
        amountKop: Number(row.remainingKop) });
    }
    const remark = tasksDriverRemarks(o);
    if (remark) {
      out.push({ ...base, key: o.id + ':driver', type: 'driver', tag: 'водитель', title: 'Проверить документы водителя',
        note: 'Замечание водителя: ' + remark });
    }
  });
  return out.sort((a, b) => (b.seq - a.seq) || (tasksTaskTypeRank(a) - tasksTaskTypeRank(b)) || String(a.key).localeCompare(String(b.key)));
}
function tasksMatchFilter(t, key, today){ if (key === 'today') return t.dueDate === today; if (key === 'overdue') return !!t.overdue; if (key === 'docs') return tasksIsDoc(t); return true; }
function tasksCardHtml(t){
  const act = (typeof customerInvoiceTaskActionHtml === 'function' ? customerInvoiceTaskActionHtml(t) : '') + (typeof tasksCalcActionHtml === 'function' ? tasksCalcActionHtml(t) : '');
  const no = t.seq > 0 ? '№' + esc(String(t.seq)) : 'б/н', tagCls = t.type === 'calc' ? 'dc-tag-calc' : (t.type === 'driver' ? 'dc-tag-driver' : ((t.type === 'payment' || t.type === 'cash') ? 'dc-tag-pay' : 'dc-tag-doc'));
  return `<div class="dc-task-item${t.overdue ? ' dc-task-overdue' : ''}" data-task-order="${esc(t.orderId)}" role="button" tabindex="0">
    <div class="dc-task-top"><b>${no}</b><span class="dc-tag ${tagCls}">${esc(t.tag)}</span></div>
    <div class="dc-task-title">${esc(t.title)}</div>
    ${t.note ? `<div class="dc-task-note">${esc(t.note)}</div>` : ''}
    ${act}<div class="dc-task-open">Открыть заказ →</div>
  </div>`;
}
function tasksUpdateBadge(n){
  const val = n > 99 ? '99+' : String(n);
  ['admin-tasks-badge', 'tasks-count-badge'].forEach(id => {
    const b = document.getElementById(id);
    if (b) { b.hidden = !n; b.textContent = val; }
  });
}
function tasksRender(){
  const body = document.getElementById('tasks-body'); if (!body) return;
  const orders = (typeof state !== 'undefined' && Array.isArray(state.orders)) ? state.orders : [];
  const invoices = (typeof tasksScreenInvoices === 'function') ? tasksScreenInvoices() : ((typeof state !== 'undefined' && Array.isArray(state.invoices)) ? state.invoices : []);
  const today = tasksTodayIso();
  const all = (typeof tasksAll === 'function') ? tasksAll(orders, invoices, tasksCalRows, today) : tasksBuild(orders, invoices, tasksCalRows, today);
  const shown = all.filter(t => tasksMatchFilter(t, tasksFilter, today));
  const count = k => all.filter(t => tasksMatchFilter(t, k, today)).length;
  const sum = all.filter(t => t.type === 'payment' || t.type === 'cash').reduce((a, t) => a + (Number(t.amountKop) || 0), 0);
  tasksUpdateBadge(all.length);
  const chips = [['all', 'Все'], ['today', 'Сегодня'], ['overdue', 'Просрочено'], ['docs', 'Документы']]
    .map(([k, label]) => `<button type="button" class="dc-chip${tasksFilter === k ? ' on' : ''}" data-tasks-filter="${k}">${label} ${count(k)}</button>`).join('');
  body.innerHTML = `
    <div class="dc-card"><div class="dc-kpis">
      <div><span>Задач</span><b>${all.length}</b></div>
      <div><span>Просрочено</span><b>${count('overdue')}</b></div>
      <div><span>Сегодня</span><b>${count('today')}</b></div>
      <div><span>Сумма к оплате</span><b>${esc(tasksRubFromKop(sum))}</b></div>
    </div></div>
    <div class="dc-chips">${chips}</div>
    ${tasksLoading ? '<div class="dc-sub" style="padding:0 4px">Загружаю задачи…</div>' : ''}
    ${tasksError ? `<div class="dc-sub" style="padding:0 4px">Задачи недоступны: ${esc(tasksError)}</div>` : ''}
    <div class="dc-card dc-tasks-list">${shown.map(tasksCardHtml).join('') || `<div class="dc-sub">${all.length ? 'Задач по фильтру нет.' : 'Задач нет.'}</div>`}</div>
    <div class="dc-sub" style="padding:0 4px">Задача исчезает сама, когда действие сделано (ставка, счёт, документы, оплата). Клик — открывает заказ.</div>`;
  body.onclick = e => {
    const chip = e.target.closest('[data-tasks-filter]');
    if (chip) { tasksFilter = chip.dataset.tasksFilter; tasksRender(); return; }
    const card = e.target.closest('[data-task-order]');
    if (card && typeof openDetail === 'function') openDetail(card.dataset.taskOrder);
  };
  body.onkeydown = e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.dataset && e.target.dataset.taskOrder) {
      e.preventDefault();
      if (typeof openDetail === 'function') openDetail(e.target.dataset.taskOrder);
    }
  };
}
function tasksScreen(){
  let el = document.getElementById('admin-tasks-screen');
  if (el) return el;
  el = document.createElement('div'); el.id = 'admin-tasks-screen'; el.className = 'screen dc-ui';
  el.innerHTML = `<div class="dc-shell">
    <header class="dc-topbar"><button type="button" class="form-back" id="tasks-back">← Назад</button>
      <div class="dc-topbar-title"><span class="dc-eyebrow">Кабинет · контроль</span><h1>Задачи <span class="dc-badge" id="tasks-count-badge" hidden></span></h1></div></header>
    <main class="dc-body" id="tasks-body"></main>
  </div>`;
  (document.getElementById('shell') || document.body).appendChild(el);
  const back = el.querySelector('#tasks-back');
  if (back) back.onclick = () => { try { if (typeof show === 'function') show('admin'); if (typeof renderAdmin === 'function') renderAdmin(); } catch (_) {} };
  return el;
}
async function tasksLoad(){
  if (tasksLoading) return;
  tasksLoading = true; tasksError = ''; tasksRender();
  try {
    if (typeof tasksServerLoad !== 'function') throw new Error('API задач недоступен');
    await tasksServerLoad();
    if (typeof tasksRefreshInvoices === 'function') try { await tasksRefreshInvoices(); } catch (_) {}
  } catch (e) {
    tasksError = (e && e.message) || 'не удалось загрузить задачи';
    try { const d = await paycalApiJson('/payments/calendar'); tasksCalRows = Array.isArray(d && d.rows) ? d.rows : []; if (typeof tasksRefreshInvoices === 'function') await tasksRefreshInvoices(); } catch (_) {}
  }
  tasksLoading = false; tasksRender();
}
function openAdminTasks(){
  tasksScreen();
  if (typeof show === 'function') show('admin-tasks-screen');
  if (typeof closeAdminSidebar === 'function') closeAdminSidebar();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === 'tasks')); tasksRender();
  tasksLoad();
}
(function(){
  const btn = document.getElementById('admin-tasks');
  if (btn && !btn.__tasksBound) { btn.__tasksBound = true; btn.addEventListener('click', e => { e.stopImmediatePropagation(); openAdminTasks(); }, true); }
})();
