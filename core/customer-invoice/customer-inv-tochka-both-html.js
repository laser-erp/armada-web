/* «Счёт и акт» в «Счёте заказчику» (28.12.2026): один вызов Точки kind:'both',
   состояния кнопки по уже выставленным документам. Суммы/расчёты не меняются. */
function customerInvoiceTochkaDocsState(inv){
  const hasBill=!!(inv&&String(inv.tochkaBillId||'').trim());
  const hasAct=!!(inv&&String(inv.tochkaActId||'').trim());
  return {hasBill,hasAct,none:!hasBill&&!hasAct,both:hasBill&&hasAct};
}
function customerInvoiceTochkaDocNumber(inv,kind){
  if(!inv) return '—';
  const num=kind==='act'?(inv.tochkaActNumber||inv.number):(inv.tochkaBillNumber||inv.number);
  return String(num||'—');
}
function customerInvoiceTochkaChipText(inv){
  const s=customerInvoiceTochkaDocsState(inv);
  if(s.both) return 'Счёт №'+customerInvoiceTochkaDocNumber(inv,'bill')+' · Акт №'+customerInvoiceTochkaDocNumber(inv,'act');
  if(s.hasBill) return 'счёт выставлен';
  if(s.hasAct) return 'акт выставлен';
  return 'не выставлены';
}
function customerInvoiceTochkaButtonHtml(orderId,kind,label,cls){
  return `<button type="button" class="${cls}" data-order-id="${esc(orderId)}" data-tochka-kind="${kind}">${esc(label)}</button>`;
}
/** Большая кнопка «Счёт и акт» для закрытого заказа: both → act → bill по состоянию документов. */
function customerInvoiceTochkaMainButtonHtml(o,inv,canIssue,closed){
  if(!closed||!o) return '';
  const s=customerInvoiceTochkaDocsState(inv);
  if(s.none){
    if(!canIssue&&!inv) return '';
    return customerInvoiceTochkaButtonHtml(o.id,'both','Выставить счёт и акт (Точка)','primary admin-invoice-tochka-both admin-invoice-main');
  }
  if(s.hasBill&&!s.hasAct){
    return customerInvoiceTochkaButtonHtml(o.id,'act','Выставить акт','primary admin-invoice-issue-act admin-invoice-main');
  }
  if(!s.hasBill&&s.hasAct){
    if(!canIssue) return '';
    return customerInvoiceTochkaButtonHtml(o.id,'bill','Выставить счёт','primary admin-invoice-tochka-bill admin-invoice-main');
  }
  return '';
}
function customerInvoiceTochkaDocsLabelHtml(inv){
  if(!customerInvoiceTochkaDocsState(inv).both) return '';
  return `<span class="admin-invoice-docs-label">Счёт №${esc(customerInvoiceTochkaDocNumber(inv,'bill'))} · Акт №${esc(customerInvoiceTochkaDocNumber(inv,'act'))}</span>`;
}
