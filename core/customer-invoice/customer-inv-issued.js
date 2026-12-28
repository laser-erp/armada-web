/* Признак реально выставленного счёта (Точка), а не внутреннего авто-черновика. */
function invoiceIsIssued(inv){
  if(!inv) return false;
  const kind=String(inv.invoiceKind||inv.kind||'');
  if(kind==='tochka') return true;
  if(String(inv.tochkaBillId||'').trim()) return true;
  if(String(inv.tochkaInvoiceId||'').trim()) return true;
  if(String(inv.billId||'').trim()) return true;
  if(String(inv.tochkaBillNumber||'').trim()) return true;
  if(String(inv.issuedAt||'').trim()) return true;
  if(String(inv.tochkaBillStatus||'')==='issued') return true;
  return false;
}
/** Псевдо-счёт для наличных: настоящий счёт не нужен, но шаг «Выставить счёт» не показываем. */
function invoiceIsCashPseudo(inv){
  const kind=String((inv&&(inv.invoiceKind||inv.kind))||'');
  return kind==='cash-no-invoice'||kind==='cash';
}
/** Для заказчика: основной счёт — только выставленный; «Доплата» — только при выставленном основном. */
function invoiceIsIssuedForCustomer(inv){
  if(!inv) return false;
  const sup=inv.invoiceKind==='supplement'||inv.kind==='supplement';
  if(!sup) return invoiceIsIssued(inv);
  const list=typeof ensureInvoicesRoot==='function'?ensureInvoicesRoot():[];
  const main=list.find(m=>m&&!m.deletedAt&&m.orderId===inv.orderId&&m.invoiceKind!=='supplement'&&m.kind!=='supplement');
  return !!(main&&invoiceIsIssued(main));
}
