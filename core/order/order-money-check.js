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
  const rate=omcNum(o.priceForClient)!=null?omcNum(o.priceForClient):omcNum(m.rate);
  const perKm=(rate!=null&&total)?omcRound(rate/total,2):null;
  const time=(typeof orderTimeTotals==='function'?orderTimeTotals(o):[]).map(t=>({k:t.label,v:otsDur(t.minutes)}));
  // 24.12: ГСМ — по полному пробегу чека (подача + заказ + стоянка), а не только «по заказу» (metrics.km = 122)
  const cons=omcNum(m.cons), price=omcNum(o.fuelPricePerLiter);
  const fuelL=(total!=null&&cons!=null)?omcRound(total*cons/100,2):omcNum(m.fuelLitersCalc);
  const fuelCost=(fuelL!=null&&price!=null)?omcRound(fuelL*price,2):(total!=null?null:omcNum(m.fuelCostCalc));
  const money=[
    {k:'Ставка клиенту'+(o.paymentForm==='withVat'?' (с НДС)':(o.paymentForm==='withoutVat'?' (без НДС)':' (наличные)')), v:omcFmt(rate,0,'₽')},
    {k:'ГСМ по норме'+(cons!=null?` (${cons} л/100)`:'')+': '+omcFmt(fuelL,2,'л'), v:omcFmt(fuelCost,2,'₽')},
    {k:'Подушка', v:omcFmt(m.cushion,2,'₽')},
    {k:'ЗП водителя', v:omcFmt(m.driverPay,2,'₽')},
    {k:'Чистая прибыль', v:omcFmt(m.netProfit,2,'₽'), tot:true},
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
