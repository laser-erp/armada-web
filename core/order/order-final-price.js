/**
 * Одна цена заказчику (решение Евгения 02.11: «заказчику — итоговая цена со всеми надбавками»).
 * Итог = тот же расчёт, что у логиста (fleetClientTariffForOrder + ночное хранение), с разбивкой по строкам.
 * Закрытые и выставленные в счёт заявки по новому правилу «поздняя» не пересчитываются (старая сумма).
 */

/** Заявка закрыта/отменена или по ней выставлен счёт — сумма зафиксирована. */
function orderPriceLocked(o){
  if(!o) return false;
  const st=String(o.status||'').toLowerCase();
  if(st==='closed'||st==='cancelled'||st==='canceled') return true;
  if(o.closedAt||o.closed) return true;
  try{
    if(typeof findInvoiceByOrderId==='function'&&findInvoiceByOrderId(o.id)) return true;
  }catch(e){}
  return false;
}

/** Момент заявки для «поздней»: placedAt; у сохранённой незакрытой заявки без счёта — createdAt. */
function orderPricingPlacedAt(o){
  if(!o) return null;
  if(o.placedAt) return o.placedAt;
  if(!o.createdAt) return null;
  if(o.priceRule==='placed1'||!orderPriceLocked(o)) return o.createdAt;
  return null;
}

/** Копия заявки с placedAt для расчёта (исходная не меняется). */
function orderPricingView(o){
  const placed=orderPricingPlacedAt(o);
  if(!o||!placed||o.placedAt===placed) return o;
  return Object.assign({}, o, {placedAt:placed});
}

/** Скидка заказчику: 'pct' — discountPercent, иначе рубли (старые заказы — рубли). */
function orderClientDiscountKind(o){
  return String(o&&o.discountKind||'').toLowerCase()==='pct'?'pct':'rub';
}
function orderClientDiscountAmount(o){
  if(!o) return 0;
  const price=Math.max(0, Math.round(+((o.priceForClient!=null?o.priceForClient:o.price)||0)));
  if(!(price>0)) return 0;
  if(orderClientDiscountKind(o)==='pct'){
    const pct=Math.max(0, Math.min(100, +o.discountPercent||0));
    return Math.round(price*pct/100);
  }
  return Math.min(price, Math.max(0, Math.round(+o.discountForClient||0)));
}
function orderClientPayable(o){
  if(!o) return 0;
  const price=Math.max(0, Math.round(+((o.priceForClient!=null?o.priceForClient:o.price)||0)));
  return Math.max(0, price - orderClientDiscountAmount(o));
}
/** НДС в счёте/акте: «С НДС» + фирма-плательщик НДС; без формы — как раньше, по фирме. */
function orderVatPayerForDocs(o, co){
  const company=typeof companyVatPayer==='function'?companyVatPayer(co):((co&&co.vatPayer==='vat')?'vat':'none');
  if(company!=='vat') return 'none';
  if(!o||!o.paymentForm) return company;
  return o.paymentForm==='withVat'?'vat':'none';
}

/**
 * Итоговая цена заказчику: {total, lines, tags, summary} или null, если тариф не посчитать.
 * lines — строки fq.lines (База, Поздняя заявка +30 % …); в total входит ночное хранение.
 */
function customerOrderFinalPrice(o){
  if(!o) return null;
  const view=orderPricingView(o);
  const fleet=typeof fleetClientTariffForOrder==='function'?fleetClientTariffForOrder(view):null;
  if(fleet&&fleet.fq&&fleet.fq.total>0){
    const storage=typeof overnightStorageCash==='function'?overnightStorageCash(view):0;
    const lines=(fleet.fq.lines||[]).map(l=>({label:l.label, amount:l.amount}));
    if(storage>0) lines.push({label:'Ночное хранение', amount:Math.round(storage)});
    return {
      total:Math.round(fleet.fq.total+(storage>0?storage:0)),
      lines, tags:(fleet.fq.tags||[]).slice(), modeLabel:fleet.modeLabel
    };
  }
  if(typeof calculateClientTariff==='function'){
    const b=calculateClientTariff(view, typeof financeForOrder==='function'?financeForOrder(view):null);
    if(b&&b.totalCash>0) return {total:Math.round(b.totalCash), lines:[], tags:[], modeLabel:'', summary:b.summary};
  }
  return null;
}

/** Строки разбивки для карточки заказчика: «База 10 000 ₽», «Поздняя заявка +30 %: 3 000 ₽». */
function customerOrderPriceBreakdownLines(o){
  if(!o||!(+o.priceForClient>0)) return [];
  const fp=customerOrderFinalPrice(o);
  if(!fp||!fp.lines.length) return [];
  const price=Math.round(+o.priceForClient);
  // заказчик сам назвал цену выше итога по тарифу: «Ваша цена: X ₽ (по тарифу Y ₽)» вместо строк надбавок
  if(+o.customerPriceOffer>0&&price===Math.round(+o.customerPriceOffer)&&price>fp.total){
    return [{label:'Ваша цена', amount:price, tariffTotal:fp.total}];
  }
  if(price!==fp.total) return [];
  return fp.lines;
}

/**
 * Подставить заказчику итог по тарифу (priceForClient/price), если логист не ввёл цену руками.
 * Закрытые и выставленные в счёт заявки не трогаем. Возвращает true, если цена изменилась.
 */
function applyAutoPriceForClient(o){
  if(!o||o.priceForClientManual||+o.customerPriceOffer>0||orderPriceLocked(o)) return false; // цена заказчика (предложил сам) — как ручная
  const fp=customerOrderFinalPrice(o);
  if(!fp||!(fp.total>0)) return false;
  let changed=false;
  if(o.priceForClient!==fp.total){ o.priceForClient=fp.total; changed=true; }
  if(o.price!==fp.total){ o.price=fp.total; changed=true; }
  if(o.pricePending){ o.pricePending=false; changed=true; }
  if(o.priceRule!=='placed1'){ o.priceRule='placed1'; changed=true; }
  return changed;
}

/** Ручная цена логиста: введённая сумма ≠ итогу по тарифу → priceForClientManual (главнее автоматической). */
function stampManualPriceForClient(o){
  if(!o) return;
  const fp=o.priceForClient>0?customerOrderFinalPrice(o):null;
  if(!(o.priceForClient>0)){ o.priceForClientManual=false; return; }
  o.priceForClientManual=!(fp&&fp.total===Math.round(+o.priceForClient));
}
