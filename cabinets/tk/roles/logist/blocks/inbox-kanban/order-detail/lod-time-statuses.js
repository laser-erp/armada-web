/* Вкладка «Время по статусам» в карточке заказа (вариант A, макет 21.12; 24.12 — сегменты и плитки на телефоне):
   слева/сверху «Хронология рейса», справа/снизу «Итоги по времени». Данные — orderTimeChronology/orderTimeTotals. */
function logistOrderTimeStatusesNode(o){
  const wrap=document.createElement('div');
  const chron=(typeof orderTimeChronology==='function'?orderTimeChronology(o):[]);
  const totals=(typeof orderTimeTotals==='function'?orderTimeTotals(o):[]);
  const dot=s=>s==='done'?'#1B6B3F':(s==='next'?'#E01F26':'#b9bcb9');
  const place=r=>{
    if(!r.address) return '';
    try{ if(typeof adminKanbanPlaceCompact==='function') return adminKanbanPlaceCompact(r.address); }catch(_){}
    return r.address;
  };
  const rowsHtml=chron.map(r=>{
    const addr=r.point?place(r):'';
    const badge=r.state==='next'?' <span class="ota-time-next">следующий шаг</span>':'';
    const sub=[addr,r.sub,r.cancelled?'':''].filter(Boolean).join(' · ');
    return `<div class="ota-time-row">
      <span class="ota-time-dot" style="color:${dot(r.state)}">●</span>
      <div class="ota-time-main">
        <div class="ota-time-label">${esc(r.label)}${badge}</div>
        ${sub?`<div class="ota-time-sub">${esc(sub)}</div>`:''}
      </div>
      <div class="ota-time-clock">${r.ts!=null?otsClock(r.ts):'—'}</div>
    </div>`;
  }).join('');
  const totHtml=totals.map(t=>`<div class="ota-time-tile"><span>${esc(t.label)}</span><b>${otsDur(t.minutes)}</b></div>`).join('');
  wrap.innerHTML=`<div class="ota-time-grid">
    <div class="ota-time-card">
      <div class="ota-time-head"><b>Хронология рейса</b><span class="ota-time-legend">● пройдено · ● следующий шаг · ● впереди</span></div>
      ${rowsHtml||'<div class="ota-time-sub">По заказу ещё нет отметок времени.</div>'}
    </div>
    <div class="ota-time-card">
      <b>Итоги по времени</b>
      <div class="ota-time-sub">По фактическим отметкам</div>
      <div class="ota-time-tiles">${totHtml||'<div class="ota-time-sub">Нет данных.</div>'}</div>
    </div>
  </div>`;
  return wrap;
}
