/* 28.12.2026: телефон — компактные «Деньги и документы» в обзоре и документах.
   Только вид: строки-итоги, чипы, раскрытие документов по тапу; поля, id и обработчики не меняются. */
function logistOrderMoneyMobileNow(){
  return typeof logistOrderMoneyCompactMobile==='function'
    ? logistOrderMoneyCompactMobile()
    : (typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 900px)').matches);
}
function logistOrderMoneyMetricMap(card){
  const out={};
  card.querySelectorAll('.metric-strip .m').forEach(m=>{
    const label=m.querySelector('span'), value=m.querySelector('b');
    if(label&&value) out[String(label.textContent||'').trim()]=String(value.textContent||'').trim();
  });
  return out;
}
function logistOrderMoneyBriefCardInit(order){
  if(!logistOrderMoneyMobileNow()) return;
  const root=document.querySelector('#detail-form'); if(!root) return;
  const card=root.querySelector('.ota-card[data-ota-group="money"]'); if(!card) return;
  if(card.querySelector('.ota-money-brief')) return;
  const vals=logistOrderMoneyMetricMap(card);
  const own=('Расходы' in vals||'Прибыль' in vals);
  const line=own
    ? 'Заказчику '+(vals['Клиенту']||'—')+' · расходы '+(vals['Расходы']||'—')+' · прибыль '+(vals['Прибыль']||'—')
    : 'Заказчику '+(vals['Клиенту']||'—')+' · перевозчику '+(vals['Перевозчику']||'—')+' · наценка '+(vals['Наценка']||'—');
  let pay=order&&typeof paymentFormLabel==='function'?String(paymentFormLabel(order)||''):'';
  if(!pay||pay==='—'){
    const iv=order&&typeof logistOrderMoneyCompactPaymentValues==='function'?logistOrderMoneyCompactPaymentValues(order):null;
    pay=iv&&iv.chip?String(iv.chip):'';
  }
  const docs=vals['Документы']||'—';
  const brief=document.createElement('div'); brief.className='ota-money-brief';
  const lineEl=document.createElement('div'); lineEl.className='ota-money-line'; lineEl.textContent=line;
  brief.appendChild(lineEl);
  const chips=document.createElement('div'); chips.className='ota-money-chips';
  if(pay){
    const p=document.createElement('span'); p.className='ota-money-chip'; p.textContent='оплата: '+pay; chips.appendChild(p);
  }
  const d=document.createElement('span');
  d.className='ota-money-chip'+(docs==='неполные'?' is-warn':''); d.setAttribute('data-money-doc-chip','');
  d.textContent='документы: '+docs; chips.appendChild(d);
  brief.appendChild(chips);
  const hint=card.querySelector('.form-section-hint');
  card.insertBefore(brief,hint||null);
  card.classList.add('ota-card--money-brief');
}
function logistOrderMoneyDocsCompact(){
  if(!logistOrderMoneyMobileNow()) return;
  const root=document.querySelector('#detail-form'); if(!root) return;
  const docs=root.querySelector('#order-docs-section'); if(!docs) return;
  docs.querySelectorAll('.doc-row').forEach(row=>{
    if(row.closest('details.doc-acc')) return;
    const line=row.querySelector('.doc-row-line'); if(!line) return;
    const name=line.querySelector('.doc-name');
    const sel=line.querySelector('.doc-status-select');
    const print=line.querySelector('.doc-row-print');
    const meta=row.querySelector('.doc-meta');
    if(!name||!sel) return;
    const det=document.createElement('details'); det.className='doc-acc doc-row';
    if(row.getAttribute&&row.getAttribute('data-doc-kind')) det.setAttribute('data-doc-kind',row.getAttribute('data-doc-kind'));
    const sum=document.createElement('summary'); sum.className='doc-acc-head';
    sum.appendChild(name); sum.appendChild(sel);
    const chev=document.createElement('span'); chev.className='doc-acc-chev'; chev.setAttribute('aria-hidden','true'); chev.textContent='›';
    sum.appendChild(chev);
    const body=document.createElement('div'); body.className='doc-acc-body';
    if(print&&print.textContent.trim()) body.appendChild(print);
    if(meta) body.appendChild(meta);
    det.appendChild(sum); det.appendChild(body);
    row.replaceWith(det);
    sel.addEventListener('click',e=>e.stopPropagation());
    sel.addEventListener('mousedown',e=>e.stopPropagation());
  });
  [...docs.children].forEach(el=>{
    if(el.classList&&el.classList.contains('form-section-hint')&&/Печать или PDF/.test(el.textContent||'')) el.style.display='none';
  });
}
