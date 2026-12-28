/* Компактные разделы «Деньги», «Счёт и акт», «Оплаты» в карточке заказа /a на телефоне (28.12.2026).
   Только сворачивание (native <details>), подписи-итоги и чипы; поля, id, обработчики и суммы не меняются. */
function logistOrderMoneyCompactMobile(){
  return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 900px)').matches;
}
function logistOrderMoneyCompactNum(v){
  if(v==null) return null;
  const s=String(v).replace(/\s/g,'').replace(',','.');
  if(s==='') return null;
  const n=Number(s);
  return isFinite(n)?n:null;
}
function logistOrderMoneyCompactFmt(v){
  const n=Number(v);
  if(!isFinite(n)) return '—';
  return typeof adminOrderMoneyText==='function'?adminOrderMoneyText(n):String(Math.round(n));
}
function logistOrderMoneyCompactSectionTitle(section){
  const node=[...section.children].find(ch=>ch.tagName==='H2'||ch.tagName==='SUMMARY');
  return node?String(node.textContent||'').replace(/^\d+\.\s*/,'').trim():'';
}
function logistOrderMoneyCompactPaymentChip(o,root){
  const sel=root.querySelector('#d-pricing-mode');
  const val=sel?String(sel.value||''):String(o&&(o.orderPricingMode||o.pricingMode)||'').trim();
  if(!val){
    const pair=o&&typeof adminOrderLogistPricePair==='function'?adminOrderLogistPricePair(o):null;
    if(pair&&pair.hint&&pair.hint!=='Вид оплаты не задан') return pair.hint;
    return 'вид оплаты не задан';
  }
  return ({trip:'Рейс',hourly:'Почасовая',shift:'Смена'})[val]||val;
}
function logistOrderMoneyCompactMoneyText(o,root){
  const priceEl=root.querySelector('#d-price-client');
  const base=logistOrderMoneyCompactNum(priceEl?priceEl.value:(o?(o.priceForClient??o.price):''))||0;
  const kindSel=root.querySelector('#d-discount-kind');
  const kind=kindSel&&kindSel.value==='pct'?'pct':'rub';
  const pct=logistOrderMoneyCompactNum((root.querySelector('#d-discount-percent')||{}).value)||0;
  const amount=logistOrderMoneyCompactNum((root.querySelector('#d-discount-amount')||{}).value)||0;
  const discount=kind==='pct'?Math.round(base*pct/100):amount;
  const advance=o&&typeof adminOrderAdvancePaidRub==='function'?adminOrderAdvancePaidRub(o):0;
  const due=Math.max(0,Math.round(base-discount-advance));
  return 'Заказчику '+logistOrderMoneyCompactFmt(base)+' ₽ · К оплате '+logistOrderMoneyCompactFmt(due)+' ₽';
}
function logistOrderMoneyCompactPaymentValues(o){
  const inv=o&&typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(o.id):null;
  const sup=o&&typeof findSupplementInvoiceByOrderId==='function'?findSupplementInvoiceByOrderId(o.id):null;
  const base=inv||sup;
  if(!base) return {chip:'не оплачен',label:'',right:'оплат нет'};
  const ik=typeof invoiceKeyForCustomerInvoice==='function'?invoiceKeyForCustomerInvoice(base):'main';
  const view=o&&typeof getInvoicePaymentView==='function'?getInvoicePaymentView(o.id,ik):null;
  const status=(view&&view.status)||(typeof INVOICE_PAYMENT_STATUS!=='undefined'?INVOICE_PAYMENT_STATUS.UNPAID:'не оплачен');
  const pays=(view&&view.payments)||[];
  return {chip:status,label:(inv?'Основной счёт':'Доплата')+' №'+(base.number||'—'),right:pays.length?('оплат: '+pays.length):'оплат нет'};
}
function logistOrderMoneyCompactMakeHead(title,chipText){
  const sum=document.createElement('summary'); sum.className='ota-acc-head';
  const row=document.createElement('span'); row.className='ota-acc-title-row';
  const t=document.createElement('span'); t.className='ota-acc-title'; t.textContent=title; row.appendChild(t);
  const chip=document.createElement('span'); chip.className='ota-acc-chip'; chip.textContent=chipText||'';
  if(!chipText) chip.hidden=true;
  row.appendChild(chip);
  const chev=document.createElement('span'); chev.className='ota-acc-chev'; chev.setAttribute('aria-hidden','true'); chev.textContent='›';
  row.appendChild(chev);
  sum.appendChild(row);
  return {sum,chip};
}
function logistOrderMoneyCompactWrap(section,key,title,chipText,openDefault){
  const details=document.createElement('details');
  const cls=String(section.className||'').replace(/\badmin-order-fold\b/g,'').trim();
  details.className=(cls?cls+' ':'')+'ota-acc ota-acc--'+key;
  if(section.id) details.id=section.id;
  details.open=!!openDefault;
  details.setAttribute('data-ota-acc',key);
  const head=logistOrderMoneyCompactMakeHead(title,chipText);
  const titleNode=[...section.children].find(ch=>ch.tagName==='H2'||ch.tagName==='SUMMARY');
  details.appendChild(head.sum);
  [...section.children].forEach(ch=>{ if(ch!==titleNode) details.appendChild(ch); });
  section.replaceWith(details);
  return {details,chip:head.chip,sum:head.sum};
}
function logistOrderMoneyCompactSubToRow(sum,sub){
  const row=sum&&sum.querySelector('.ota-acc-title-row'), chev=sum&&sum.querySelector('.ota-acc-chev');
  if(row){ row.insertBefore(sub,chev||null); return true; }
  if(sum) sum.appendChild(sub);
  return false;
}
function logistOrderMoneyCompactSetChip(el,text){
  if(!el) return;
  el.textContent=text||'';
  el.hidden=!text;
}
function logistOrderMoneyCompactInit(o){
  if(!logistOrderMoneyCompactMobile()) return;
  const root=document.querySelector('#detail-form');
  if(!root) return;
  const order=o||((typeof state!=='undefined'&&state.orders)?state.orders.find(x=>x.id===state.detailId):null);
  if(!order) return;
  // #detail-form переживает openDetail (меняется только innerHTML), поэтому реестр прошлой отрисовки — не признак «уже свёрнуто».
  const wrapped=[...root.querySelectorAll('details')].some(d=>/ota-acc/.test(String(d.className||'')));
  if(wrapped&&root._otaMoneyCompact) return;
  const all=[...root.querySelectorAll('.form-section')];
  const sections=all.filter(s=>!s.classList.contains('ota-card')&&!(s.tagName==='DETAILS'&&s.classList.contains('ota-acc')));
  const byTitle=title=>sections.find(s=>logistOrderMoneyCompactSectionTitle(s)===title);
  const reg={};
  root._otaMoneyCompact=reg;
  const money=byTitle('Деньги');
  if(money){
    const w=logistOrderMoneyCompactWrap(money,'money','Деньги',logistOrderMoneyCompactPaymentChip(order,root),false);
    const sub=document.createElement('span'); sub.className='ota-acc-sub ota-acc-sub--money';
    logistOrderMoneyCompactSubToRow(w.sum,sub);
    reg.money={details:w.details,chip:w.chip,sub,update:null};
    reg.money.update=()=>{
      logistOrderMoneyCompactSetChip(w.chip,logistOrderMoneyCompactPaymentChip(order,root));
      sub.textContent=logistOrderMoneyCompactMoneyText(order,root);
    };
    reg.money.update();
    w.details.addEventListener('input',reg.money.update);
    w.details.addEventListener('change',reg.money.update);
  }
  const invoice=byTitle('Счёт заказчику')||byTitle('Счёт и акт');
  if(invoice){
    const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(order.id):null;
    const chip=typeof customerInvoiceTochkaChipText==='function'?customerInvoiceTochkaChipText(inv):'';
    const w=logistOrderMoneyCompactWrap(invoice,'invoice','Счёт и акт',chip,false);
    const invHint=w.details.querySelector('.doc-actions > .hint');
    const bothBtn=w.details.querySelector('.admin-invoice-tochka-both.admin-invoice-main');
    if(invHint&&bothBtn&&/Доплата появится/.test(invHint.textContent||'')) invHint.textContent='Как в боте: одна кнопка — «Счёт + Акт». По отдельности — ниже.';
    reg.invoice={details:w.details,chip:w.chip};
  }
  const payments=byTitle('Оплаты по счёту')||byTitle('Оплаты');
  if(payments){
    const pv=logistOrderMoneyCompactPaymentValues(order);
    const w=logistOrderMoneyCompactWrap(payments,'payments','Оплаты',pv.chip,false);
    const sub=document.createElement('span'); sub.className='ota-acc-sub';
    const left=document.createElement('span'); left.className='ota-acc-sub-left'; left.textContent=pv.label;
    const right=document.createElement('span'); right.className='ota-acc-sub-right'; right.textContent=pv.right;
    sub.appendChild(left); sub.appendChild(right);
    logistOrderMoneyCompactSubToRow(w.sum,sub);
    reg.payments={details:w.details,chip:w.chip,left,right};
  }
  if(typeof logistOrderMoneyBriefCardInit==='function') logistOrderMoneyBriefCardInit(order);
  if(typeof logistOrderMoneyDocsCompact==='function') logistOrderMoneyDocsCompact();
}
/** Обновить подписи-итоги после загрузки оплат/счетов (DOM/поля не пересоздаются). */
function logistOrderMoneyCompactRefresh(orderId){
  const root=document.querySelector('#detail-form');
  const reg=root&&root._otaMoneyCompact;
  if(!root||!reg) return;
  const wrapped=[...root.querySelectorAll('details')].some(d=>/ota-acc/.test(String(d.className||'')));
  if(!wrapped) return;
  const order=(typeof state!=='undefined'&&state.orders)?state.orders.find(x=>x.id===orderId):null;
  if(!order) return;
  if(reg.invoice){
    const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(orderId):null;
    logistOrderMoneyCompactSetChip(reg.invoice.chip,typeof customerInvoiceTochkaChipText==='function'?customerInvoiceTochkaChipText(inv):'');
  }
  if(reg.payments){
    const pv=logistOrderMoneyCompactPaymentValues(order);
    logistOrderMoneyCompactSetChip(reg.payments.chip,pv.chip);
    reg.payments.left.textContent=pv.label;
    reg.payments.right.textContent=pv.right;
  }
  if(reg.money&&typeof reg.money.update==='function') reg.money.update();
}
