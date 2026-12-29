/* Единый «день заказа» (МСК) и выручка заказа для «Итога за день», «Сверки дня», списка/календаря и /o.
   День: подача vehicleAt → факт closedAt → date → createdAt.
   Выручка: сумма расчёта (calcAmount) / фактическая цена клиенту (orderClientPayable) / ставки.
   До расчёта закрытого с 28.12 — 0 (orderCalcRequired). */
function orderServiceDayKey(o){
  if(!o) return '';
  if(o.id&&typeof orderDayEconFor==='function'){ const e=orderDayEconFor(o.id); if(e&&e.dayKey) return e.dayKey; }
  const key=v=>{
    if(!v) return '';
    const s=String(v);
    const ru=s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
    if(ru) return `${ru[3]}-${ru[2]}-${ru[1]}`;
    if(typeof moscowDayKey==='function'){
      const k=moscowDayKey(v);
      if(k) return k;
    }
    const d=v instanceof Date?v:new Date(v);
    if(Number.isNaN(d.getTime())) return '';
    try{
      return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
    }catch(_){ return ''; }
  };
  return key(o.vehicleAt)||key(o.closedAt)||key(o.date)||key(o.createdAt)||'';
}

/** Выручка заказа для итогов: сумма расчёта → цена клиенту со скидкой → ставка (через orderCalcAmount). */
function orderRevenueRub(o){
  if(!o) return 0;
  if(typeof orderCancelled==='function'&&orderCancelled(o)) return 0;
  if(o.id&&typeof orderDayEconFor==='function'){ const e=orderDayEconFor(o.id); if(e&&Number.isFinite(Number(e.revenue))) return Number(e.revenue); }
  if(typeof orderCalcRequired==='function'&&orderCalcRequired(o)) return 0;
  const calc=Number(o.calcAmount);
  if(Number.isFinite(calc)&&calc>0) return calc;
  const base=Number(o.priceForClient!=null?o.priceForClient:o.price);
  if(Number.isFinite(base)&&base>0&&typeof orderClientPayable==='function'){
    const p=Number(orderClientPayable(o));
    if(Number.isFinite(p)) return p>0?p:0;
  }
  if(Number.isFinite(base)&&base>0) return base;
  if(typeof orderCalcAmount==='function'){
    const v=Number(orderCalcAmount(o));
    if(Number.isFinite(v)&&v>0) return v;
  }
  return 0;
}

/** Сумма на стороне перевозчика (/o): партнёр — ставка перевозчику (priceForCarrier/carrierPrice), свой — своя ставка (rateCash/freight). Сервер — orderCarrierAmountRub. */
function orderCarrierAmountRub(o){
  if(!o) return 0;
  if(o.id&&typeof orderDayEconFor==='function'){
    const e=orderDayEconFor(o.id);
    if(e&&Number.isFinite(Number(e.carrierAmount))) return Number(e.carrierAmount);
  }
  const isPartner=String(o.executorType||'')==='partner'||!!(o.carrierCompanyId&&o.partnerSpaceId);
  if(isPartner){
    const pfc=Number(o.priceForCarrier); if(Number.isFinite(pfc)&&pfc>0) return pfc;
    const cp=Number(o.carrierPrice); if(Number.isFinite(cp)&&cp>0) return cp;
    return 0;
  }
  const rc=Number(o.rateCash); if(Number.isFinite(rc)&&rc>0) return rc;
  const f=Number(o.freight); if(Number.isFinite(f)&&f>0) return f;
  return 0;
}

/* Клиентская обёртка: значения считает сервер (GET /days/:date/summary), здесь только кэш.
   Если серверного ответа ещё нет — остаются фолбэки выше (оффлайн/первый кадр). */
let _orderDaySummariesEpoch = null;
let _orderDaySummaries = {};
let _orderDayEconById = {};
let _orderDaySummaryInflight = {};
const _orderDaySummaryFailedAt = {};

function orderDaySummaryValidDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')); }
function orderDaySummaryCache() {
  const ep = (typeof state !== 'undefined' && state) ? state.dataEpoch : null;
  if (ep !== _orderDaySummariesEpoch) {
    _orderDaySummariesEpoch = ep;
    _orderDaySummaries = {};
    _orderDayEconById = {};
  }
  return _orderDaySummaries;
}
function orderDaySummaryFor(date) {
  if (!orderDaySummaryValidDate(date)) return null;
  return orderDaySummaryCache()[date] || null;
}
function orderDayEconFor(orderId) {
  if (!orderId) return null;
  return orderDaySummaryCache() && _orderDayEconById[orderId] || null;
}
function orderDaySummaryApply(data) {
  if (!data || !orderDaySummaryValidDate(data.date)) return null;
  const cache = orderDaySummaryCache();
  cache[data.date] = data;
  (data.orders || []).forEach((o) => { if (o && o.id) _orderDayEconById[o.id] = o; });
  return data;
}
async function orderDaySummaryFetch(date) {
  if (!orderDaySummaryValidDate(date)) return null;
  if (orderDaySummaryFor(date)) return orderDaySummaryFor(date);
  if (_orderDaySummaryInflight[date]) return _orderDaySummaryInflight[date];
  if (typeof fetchArmadaApi !== 'function') return null;
  const failedAt = _orderDaySummaryFailedAt[date] || 0;
  if (failedAt && Date.now() - failedAt < 30000) return null;
  const headers = typeof armadaApiJsonHeaders === 'function' ? armadaApiJsonHeaders() : {};
  _orderDaySummaryInflight[date] = (async () => {
    try {
      let path = `/days/${encodeURIComponent(date)}/summary`;
      try { const sid = typeof currentSpaceId === 'function' ? currentSpaceId() : ''; if (sid) path += `?spaceId=${encodeURIComponent(sid)}`; } catch (_) {}
      const res = await fetchArmadaApi(path, { headers }, 20000);
      if (!res || !res.ok) throw new Error('day_summary_' + (res && res.status));
      const data = await res.json();
      return orderDaySummaryApply(data);
    } catch (_) {
      _orderDaySummaryFailedAt[date] = Date.now();
      return null;
    } finally {
      delete _orderDaySummaryInflight[date];
    }
  })();
  return _orderDaySummaryInflight[date];
}
/** Догрузить серверные итоги за указанные дни; после загрузки — перерисовать экран. */
function orderDaySummaryPrefetch(dates, onDone) {
  if(typeof armadaApiToken==='function'&&!armadaApiToken()) return;
  const list = [...new Set((dates || []).filter(orderDaySummaryValidDate))].filter((d) => !orderDaySummaryFor(d));
  if (!list.length) return;
  Promise.all(list.map((d) => orderDaySummaryFetch(d))).then((rows) => {
    if (rows.some(Boolean) && typeof onDone === 'function') onDone();
  }).catch(() => {});
}

/** Серверные суммы по списку заказов (если итог дня уже загружен с API). */
function orderDayServerTotals(list) {
  const arr = Array.isArray(list) ? list : [];
  if (!arr.length || typeof orderDayEconFor !== 'function') return null;
  const econ = [];
  for (const o of arr) {
    if (!o || !o.id) return null;
    const e = orderDayEconFor(o.id);
    if (!e) return null;
    econ.push(e);
  }
  const r2 = (x) => Math.round(Number(x || 0) * 100) / 100;
  const sum = (k) => r2(econ.reduce((s, e) => s + (Number(e[k]) || 0), 0));
  return {
    revenue: sum('revenue'), pay: sum('pay'), fuel: sum('fuel'), rent: sum('rent'),
    cushion: sum('cushion'), km: sum('km'), expenses: sum('expenses'), profit: sum('profit'),
    uncalculated: econ.filter((e) => e.uncalculated).length,
  };
}
