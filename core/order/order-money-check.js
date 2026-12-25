/* «Итоги заказа» (бывш. «Чек», макет 24.12): все расчёты по заказу в одном месте — пробег, время, деньги, себестоимость.
   Данные: заказ (Armada) + смена (ЕТО/стоянка) + metrics()/orderTimeTotals(). Чистые функции. */
function omcNum(v){ const n=Number(v); return (v===null||v===undefined||v===''||Number.isNaN(n))?null:n; }
function omcRound(v,d){ if(v==null||Number.isNaN(Number(v))) return null; const p=Math.pow(10,d||2); return Math.round(Number(v)*p)/p; }
function omcShiftOf(o){
  try{
    const arr=(typeof state!=='undefined'&&state&&Array.isArray(state.shifts))?state.shifts:[];
    return arr.find(s=>s&&Array.isArray(s.orders)&&s.orders.some(x=>x&&x.id===o.id))||null;
  }catch(_){ return null; }
}
function omcFmt(v,dec,suf){
  if(v==null||v===''||Number.isNaN(Number(v))) return '—';
  return Number(v).toLocaleString('ru-RU',{maximumFractionDigits:dec==null?2:dec})+(suf?' '+suf:'');
}
/** Цена литра: своя → последняя по машине (/v: lastFuelPricePerLiter) → ручной скан для /a → 80 ₽/л. */
function omcFuelPriceFromHistory(plate, exceptId){
  if(typeof lastFuelPricePerLiter==='function'){
    try{ const p=omcNum(lastFuelPricePerLiter(plate, exceptId)); return (p!=null&&p>0)?p:null; }catch(_){}
  }
  const st=(typeof state!=='undefined'&&state)?state:null;
  if(!st) return null;
  const scored=[];
  (Array.isArray(st.orders)?st.orders:[]).forEach(x=>{
    if(!x||x.id===exceptId) return;
    const p=omcNum(x.fuelPricePerLiter);
    if(p==null||!(p>0)) return;
    scored.push({price:p, samePlate:plate&&x.vehiclePlate===plate?1:0, t:new Date(x.closedAt||x.createdAt).getTime()||0});
  });
  (Array.isArray(st.shifts)?st.shifts:[]).forEach(s=>{
    if(!s||s.id===exceptId) return;
    if(plate&&s.vehiclePlate!==plate) return;
    const p=omcNum(s.fuelPricePerLiter);
    if(p==null||!(p>0)) return;
    scored.push({price:p, samePlate:plate&&s.vehiclePlate===plate?1:0, t:new Date(s.endedAt||s.startedAt||0).getTime()||0});
  });
  scored.sort((a,b)=>(b.samePlate-a.samePlate)||(b.t-a.t));
  return scored.length?scored[0].price:null;
}
function omcFuelPrice(o){
  const own=omcNum(o&&o.fuelPricePerLiter);
  if(own!=null&&own>0) return own;
  const last=omcFuelPriceFromHistory(o&&o.vehiclePlate, o&&o.id);
  if(last!=null) return last;
  const def=omcNum(typeof DEFAULT_FUEL_PRICE_PER_LITER!=='undefined'?DEFAULT_FUEL_PRICE_PER_LITER:80);
  return (def!=null&&def>0)?def:80;
}
const OMC_TAX_LABEL={osno:'ОСНО',usn_income:'УСН доходы',usn_profit:'УСН доходы-расходы',ausn_income:'АУСН доходы',ausn_profit:'АУСН доходы-расходы',npd:'НПД'};
const OMC_TAX_INCOME={usn_income:1,ausn_income:1,npd:1};
const OMC_TAX_PROFIT={osno:1,usn_profit:1,ausn_profit:1};
/** Компания-исполнитель заказа: своя фирма; у партнёрского — перевозчик. */
function omcTaxCompany(o){
  try{
    const id=o&&(o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId);
    const list=(typeof state!=='undefined'&&state&&Array.isArray(state.companies))?state.companies:[];
    return id?(list.find(c=>c&&c.id===id)||null):null;
  }catch(_){ return null; }
}
/** НДС и налог по компании-исполнителю (ставка НДС 22%). */
function omcTaxCalc(o,rate,fuelRub,cushion,driverPay,rent){
  const co=omcTaxCompany(o);
  const vatEnabled=!!(co&&co.vatPayer==='vat'&&o.paymentForm==='withVat');
  const revenueNet=(vatEnabled&&rate!=null)?omcRound(rate/1.22,2):rate;
  const vatAmount=(vatEnabled&&rate!=null)?omcRound(rate-revenueNet,2):null;
  const taxSystem=co&&typeof co.taxSystem==='string'?co.taxSystem.trim():'';
  const taxRate=co?omcNum(co.taxRate):null;
  let taxAmount=null;
  if(OMC_TAX_LABEL[taxSystem]&&taxRate!=null){
    let base=null;
    if(OMC_TAX_INCOME[taxSystem]) base=revenueNet;
    else if(OMC_TAX_PROFIT[taxSystem]&&revenueNet!=null&&cushion!=null&&driverPay!=null)
      base=omcRound(revenueNet-fuelRub-cushion-driverPay-rent,2);
    if(base!=null) taxAmount=omcRound(base*taxRate/100,2);
  }
  return {vatEnabled,vatAmount,revenueNet,taxSystem,taxRate,taxAmount};
}
/** Итоги чека: {km:{pickup,order,park,total,odometers,ok}, time:[...], money:[...], cost:[...]} */
function orderMoneyCheck(o){
  if(!o) return null;
  const sh=omcShiftOf(o);
  const eto=sh?omcNum(sh.odometer):null;
  const park=sh?omcNum(sh.parkingOdometer):null;
  const start=omcNum(o.startOdometer), end=omcNum(o.endOdometer);
  const pickup=omcNum(o.emptyKmBefore)!=null?omcNum(o.emptyKmBefore):((eto!=null&&start!=null)?start-eto:null);
  const orderKm=omcNum(o.loadedKm);
  const parkKm=omcNum(o.emptyKmAfter)!=null?omcNum(o.emptyKmAfter):((park!=null&&end!=null)?park-end:null);
  const total=(pickup!=null&&orderKm!=null&&parkKm!=null)?pickup+orderKm+parkKm:null;
  const chain=[eto,start,end,park].filter(v=>v!=null);
  let ok=chain.length>=2;
  for(let i=1;i<chain.length;i++) if(chain[i]<chain[i-1]) ok=false;
  if(total!=null&&eto!=null&&park!=null&&Math.abs((park-eto)-total)>0.5) ok=false;
  const m=(typeof metrics==='function'?metrics(o):null)||{};
  const clientBase=omcNum(o.priceForClient)!=null?omcNum(o.priceForClient):omcNum(m.rate);
  const discountAmt=typeof orderClientDiscountAmount==='function'?orderClientDiscountAmount(o):0;
  const rate=clientBase!=null?Math.max(0,Math.round(clientBase-discountAmt)):omcNum(m.rate);
  const perKm=(rate!=null&&total)?omcRound(rate/total,2):null;
  const time=(typeof orderTimeTotals==='function'?orderTimeTotals(o):[]).map(t=>({k:t.label,v:otsDur(t.minutes)}));
  // 24.12: ГСМ — по полному пробегу чека (подача + заказ + стоянка), а не только «по заказу» (metrics.km = 122)
  const cons=omcNum(m.cons), price=omcFuelPrice(o);
  const fuelL=(total!=null&&cons!=null)?omcRound(total*cons/100,2):omcNum(m.fuelLitersCalc);
  const fuelCost=(fuelL!=null&&price!=null)?omcRound(fuelL*price,2):(total!=null?null:omcNum(m.fuelCostCalc));
  const rent=omcNum(o.vehicleRent)||0;
  const fuelRub=fuelCost!=null?fuelCost:(omcNum(m.fuelCostCalc)||0);
  const tax=omcTaxCalc(o,rate,fuelRub,m.cushion,m.driverPay,rent);
  const profitBase=(tax.revenueNet!=null&&m.driverPay!=null&&m.cushion!=null)
    ?omcRound(tax.revenueNet-fuelRub-m.cushion-m.driverPay-rent,2):null;
  const netProfit=profitBase!=null
    ?(tax.taxAmount!=null?omcRound(profitBase-tax.taxAmount,2):profitBase)
    :omcNum(m.netProfit);
  const taxKnown=!!(tax.taxSystem&&OMC_TAX_LABEL[tax.taxSystem]);
  const taxRow=tax.taxAmount!=null
    ?{k:'Налог ('+OMC_TAX_LABEL[tax.taxSystem]+', '+tax.taxRate+'%)', v:omcFmt(tax.taxAmount,2,'₽')}
    :(!taxKnown
      ?{k:'Налог — не задана система (задайте в карточке компании)', v:'—'}
      :(tax.taxRate==null
        ?{k:'Налог — не задана ставка (задайте в карточке компании)', v:'—'}
        :{k:'Налог — не рассчитан (нет данных для базы)', v:'—'}));
  const money=[
    {k:'Ставка клиенту'+(o.paymentForm==='withVat'?' (с НДС)':(o.paymentForm==='withoutVat'?' (без НДС)':' (наличные)')), v:omcFmt(clientBase!=null?clientBase:rate,0,'₽')},
    ...(discountAmt>0?[{k:'Скидка'+(orderClientDiscountKind(o)==='pct'?' '+Math.max(0,Math.min(100,+o.discountPercent||0))+'%':''), v:'− '+omcFmt(discountAmt,0,'₽')}]:[]),
    ...(discountAmt>0?[{k:'К оплате', v:omcFmt(rate,0,'₽')}]:[]),
    ...(tax.vatEnabled?[
      {k:'в т.ч. НДС 22%', v:omcFmt(tax.vatAmount,2,'₽')},
      {k:'Ставка без НДС', v:omcFmt(tax.revenueNet,2,'₽')}
    ]:[]),
    {k:'ГСМ по норме'+(cons!=null?` (${cons} л/100)`:'')+': '+omcFmt(fuelL,2,'л'), v:omcFmt(fuelCost,2,'₽')},
    {k:'Подушка', v:omcFmt(m.cushion,2,'₽')},
    {k:'ЗП водителя', v:omcFmt(m.driverPay,2,'₽')},
    taxRow,
    {k:'Чистая прибыль', v:omcFmt(netProfit,2,'₽'), tot:true},
    {k:'₽ за км', v:omcFmt(perKm,2)}
  ];
  const cost=[
    {k:'Себестоимость (фикс)', v:omcFmt(m.fixedCosts,2,'₽')},
    {k:'Полная себестоимость', v:omcFmt(m.totalCost,2,'₽')},
    {k:'Безубыток', v:omcFmt(m.breakEvenRate,2,'₽')},
    {k:'Рекомендация +'+Math.round(Number(m.markupPercent)||0)+'%', v:omcFmt(m.recommendedRate,2,'₽')}
  ];
  return {
    title:'Итоги заказа'+(o.sequentialNumber!=null?' №'+o.sequentialNumber:''),
    sub:[o.date||'', o.customer||'', o.vehiclePlate||'', (typeof adminDetailDisplayDriver==='function'?adminDetailDisplayDriver(o):o.driverName)||''].filter(Boolean).join(' · '),
    km:{pickup,order:orderKm,park:parkKm,total,chain,ok},
    time, money, cost
  };
}
