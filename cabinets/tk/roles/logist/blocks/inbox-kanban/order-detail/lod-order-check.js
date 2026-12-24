/* Вкладка «Чек» в «Деньги и документы» (макет 24.12): все расчёты по заказу.
   Данные — orderMoneyCheck(o): пробег + одометры со сверкой, время, деньги, себестоимость. */
function logistOrderMoneyCheckNode(o){
  const wrap=document.createElement('div');
  const c=typeof orderMoneyCheck==='function'?orderMoneyCheck(o):null;
  if(!c){ wrap.textContent=''; return wrap; }
  const row=r=>`<div class="ota-chk-row${r.tot?' tot':''}"><span>${esc(r.k)}</span><b>${esc(String(r.v))}</b></div>`;
  const km=c.km||{};
  const chain=(km.chain||[]).join(' → ');
  const kmHtml=[
    row({k:'Подача (ЕТО → выезд)',v:omcFmt(km.pickup,0,'км')}),
    row({k:'По заказу (выезд → выгрузка)',v:omcFmt(km.order,0,'км')}),
    row({k:'До стоянки (выгрузка → стоянка)',v:omcFmt(km.park,0,'км')}),
    row({k:'Итого пробег',v:omcFmt(km.total,0,'км'),tot:true}),
    chain?`<div class="ota-chk-row"><span>Одометры ${esc(chain)}</span><b style="color:${km.ok?'#1B6B3F':'#b3261e'}">${km.ok?'✓ сходится':'⚠ проверить'}</b></div>`:''
  ].join('');
  const timeHtml=(c.time||[]).map(row).join('');
  const moneyHtml=(c.money||[]).map(row).join('');
  const costHtml=(c.cost||[]).map(row).join('');
  wrap.innerHTML=`<div class="ota-chk">
    <div class="ota-chk-title">${esc(c.title)}</div>
    <div class="ota-chk-sub">${esc(c.sub)}</div>
    <div class="ota-chk-sec">ПРОБЕГ</div>${kmHtml}
    ${timeHtml?`<div class="ota-chk-sec">ВРЕМЯ</div>${timeHtml}`:''}
    <div class="ota-chk-sec">ДЕНЬГИ</div>${moneyHtml}
    <div class="ota-chk-sec">СЕБЕСТОИМОСТЬ / СТАВКА</div>${costHtml}
  </div>`;
  return wrap;
}
