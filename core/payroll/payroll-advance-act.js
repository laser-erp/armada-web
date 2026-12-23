/* Акт сверки с клиентом — печать/PDF из карточки «Бухгалтерия → Авансы» и «Отчёты». */
function payrollAdvanceActRows(c){
  const rows=[];
  for(const o of (typeof payrollAdvOrders==='function'?payrollAdvOrders(c,true):[])){
    if(!(o.closedAt||o.status==='closed')) continue;
    const amt=Number(o.priceForClient)||0; if(!amt) continue;
    rows.push({date:String(o.closedAt||'').slice(0,10), title:'Заказ №'+(o.sequentialNumber||'—'), kind:'rendered', amount:amt});
  }
  for(const r of (c.records||[])){
    const amt=(Number(r.amountKop)||0)/100; if(!amt) continue;
    rows.push({date:String(r.date||'').slice(0,10), title:(r.purpose||'Аванс'), kind:'paid', amount:amt});
  }
  if(typeof payrollAdvInvoicePosts==='function'){
    for(const p of payrollAdvInvoicePosts(c)){ if(!p.amount) continue; rows.push({date:p.date, title:p.title, kind:'paid', amount:p.amount}); }
  }
  rows.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  return rows;
}
function payrollAdvanceActHtml(c){
  const rows=payrollAdvanceActRows(c);
  const now=new Date();
  const today=now.toLocaleDateString('ru-RU');
  const fmt=(d)=>String(d||'').split('-').reverse().join('.')||'—';
  const money=(v)=>Number(v||0).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
  let paid=0, rendered=0, bal=0;
  const tr=rows.map(r=>{ if(r.kind==='paid'){ paid+=r.amount; bal+=r.amount; } else { rendered+=r.amount; bal-=r.amount; } return `<tr><td>${fmt(r.date)}</td><td>${esc(r.title)}</td><td class="num">${r.kind==='rendered'?money(r.amount):''}</td><td class="num">${r.kind==='paid'?money(r.amount):''}</td><td class="num">${money(bal)}</td></tr>`; }).join('');
  let orgName='ООО «Армада»';
  try{ const sp=(typeof findSpaceById==='function')?findSpaceById(payrollAcctSpaceId()):null; if(sp&&sp.name) orgName=sp.name; }catch(_){}
  const css='body{margin:0;padding:28px 34px;font-family:Inter,-apple-system,"Segoe UI",Arial,sans-serif;color:#1b1f1d}'+
    '.head{display:flex;justify-content:space-between;align-items:flex-start;font-size:12px;line-height:1.5}'+
    'h1{text-align:center;font-size:20px;letter-spacing:.06em;margin:26px 0 4px}'+
    '.sub{text-align:center;font-size:12px;color:#444;margin-bottom:16px}'+
    '.part{font-size:12px;line-height:1.5;margin:0 0 14px}'+
    'table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #c4c4bf;padding:7px 8px;vertical-align:middle}'+
    'th{background:#f4f3ef;font-weight:700;font-size:9px;text-transform:uppercase;letter-spacing:.03em;text-align:center}'+
    'td.num{text-align:right;white-space:nowrap}tr.tot td{font-weight:800;background:#faf9f6}'+
    '.note{font-size:10px;color:#555;line-height:1.5;margin-top:12px}'+
    '.sign{display:flex;justify-content:space-between;gap:50px;margin-top:40px;font-size:11px}'+
    '.line{width:220px;border-bottom:1px solid #333;height:26px;margin:6px 0}'+
    '.toolbar{position:sticky;top:0;background:#f4f3ef;padding:8px 0 14px;margin-bottom:10px;display:flex;gap:8px}'+
    '.toolbar button{min-height:38px;padding:0 14px;border-radius:9px;border:1px solid #d7d4cc;background:#fff;font:inherit;font-size:13px;cursor:pointer}'+
    '.toolbar button#armada-print-btn{background:#b3261e;border-color:#b3261e;color:#fff;font-weight:700}'+
    '@media print{.toolbar{display:none}body{padding:0}}';
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Акт сверки — ${esc(c.name)}</title><style>${css}</style></head><body>
    ${typeof printWindowToolbarHtml==='function'?printWindowToolbarHtml('Печать / PDF'):''}
    <div class="head"><div><b>${esc(orgName)}</b></div><div style="text-align:right">Акт составлен ${today}</div></div>
    <h1>АКТ СВЕРКИ ВЗАИМНЫХ РАСЧЁТОВ</h1>
    <div class="sub">по состоянию на ${today}</div>
    <p class="part">между <b>${esc(orgName)}</b> (Исполнитель) и <b>${esc(c.name)}</b> (Заказчик).</p>
    <table><tr><th>Дата</th><th>Документ, операция</th><th>Оказано, ₽</th><th>Оплачено, ₽</th><th>Сальдо, ₽</th></tr>
    ${tr||'<tr><td colspan="5">Операций нет</td></tr>'}
    <tr class="tot"><td>${today}</td><td>Сальдо</td><td class="num">${money(rendered)}</td><td class="num">${money(paid)}</td><td class="num">${money(bal)}</td></tr></table>
    <p class="note">Отрицательное сальдо — аванс клиента (предоплата, ещё не зачтённая за рейсы). Остаток аванса по данным Армады: ${money((Number(c.balanceKop)||0)/100)} ₽. Данные — из закрытых заказов, авансов и оплат по счетам.</p>
    <div class="sign"><div>От ${esc(orgName)}<div class="line"></div>М.П.</div><div>От ${esc(c.name)}<div class="line"></div>М.П.</div></div>
  </body></html>`;
}
function payrollAdvanceOpenAct(c){
  if(!c) return;
  const html=payrollAdvanceActHtml(c);
  if(typeof openPrintDocumentHtml==='function') openPrintDocumentHtml(html);
  else { const w=window.open('','_blank'); if(w){ w.document.open(); w.document.write(html); w.document.close(); } }
}
