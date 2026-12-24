/* Вкладка «Время по статусам» в карточке заказа (вариант A, макет 21.12):
   слева «Хронология рейса», справа «Итоги по времени». Данные — orderTimeChronology/orderTimeTotals. */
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
    const badge=r.state==='next'?' <span style="font-size:10px;font-weight:700;color:#b3261e;background:#fdeceb;border-radius:6px;padding:1px 6px">следующий шаг</span>':'';
    const sub=[addr,r.sub,r.cancelled?'':''].filter(Boolean).join(' · ');
    return `<div style="display:flex;gap:8px;padding:4px 0;align-items:flex-start;border-top:1px solid #f0efeb">
      <span style="color:${dot(r.state)};font-size:11px;line-height:18px">●</span>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;font-size:13px;line-height:1.25">${esc(r.label)}${badge}</div>
        ${sub?`<div style="font-size:11.5px;color:#6b726d;line-height:1.3">${esc(sub)}</div>`:''}
      </div>
      <div style="font-size:13px;font-weight:700;white-space:nowrap">${r.ts!=null?otsClock(r.ts):'—'}</div>
    </div>`;
  }).join('');
  const totHtml=totals.map(t=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid #f0efeb;font-size:13px">
      <span style="color:#4f5753">${esc(t.label)}</span><b style="white-space:nowrap">${otsDur(t.minutes)}</b></div>`).join('');
  wrap.innerHTML=`<div style="display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:12px;align-items:start">
    <div style="border:1px solid var(--border,#e6e5e0);border-radius:12px;padding:10px 14px;background:#fff">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
        <b style="font-size:14px">Хронология рейса</b>
        <span style="font-size:11px;color:#6b726d">● пройдено · ● следующий шаг · ● впереди</span>
      </div>
      ${rowsHtml||'<div style="color:#6b726d;font-size:12px">По заказу ещё нет отметок времени.</div>'}
    </div>
    <div style="border:1px solid var(--border,#e6e5e0);border-radius:12px;padding:10px 14px;background:#fff">
      <b style="font-size:14px">Итоги по времени</b>
      <div style="font-size:11.5px;color:#6b726d;margin:2px 0 4px">По фактическим отметкам</div>
      ${totHtml||'<div style="color:#6b726d;font-size:12px">Нет данных.</div>'}
    </div>
  </div>`;
  return wrap;
}
