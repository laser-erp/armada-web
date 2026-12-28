/* Действие «Рассчитать заказ»: ввод/подтверждение итоговой стоимости (как в боте «Укажите стоимость»). */
function tasksCalcActionHtml(t){
  if(!t || t.type!=='calc') return '';
  const o=t.order || (typeof state!=='undefined' ? (state.orders||[]).find(x=>x&&x.id===t.orderId) : null);
  if(!o) return '';
  const need=t.calcRequired!=null ? !!t.calcRequired : (typeof orderCalcRequired==='function' ? orderCalcRequired(o) : false);
  if(!need) return '';
  return `<button type="button" class="dc-task-action" data-task-calc-order="${esc(t.orderId)}">Указать стоимость</button>`;
}
async function tasksCalcConfirm(orderId){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o) return;
  const cur=o.priceForClient!=null?o.priceForClient:(o.price!=null?o.price:'');
  const raw=window.prompt('Укажите стоимость', cur===''?'':String(cur));
  if(raw==null) return;
  const amount=Number(String(raw).trim().replace(',','.'));
  if(!(amount>0)){ alert('Укажите стоимость числом больше нуля'); return; }
  o.priceForClient=Math.round(amount*100)/100;
  o.price=o.priceForClient;
  o.pricePending=false;
  if(o.paymentForm==='cash') o.rateCash=o.priceForClient;
  else if(o.paymentForm==='withVat') o.rateWithVat=o.priceForClient;
  else if(o.paymentForm==='withoutVat') o.rateWithoutVat=o.priceForClient;
  if(typeof stampManualPriceForClient==='function') stampManualPriceForClient(o);
  if(typeof syncOrderPricingFields==='function') syncOrderPricingFields(o);
  o.calcAmount=o.priceForClient;
  o.calcAt=new Date().toISOString();
  o.calcBy=(typeof currentAdmin!=='undefined'&&currentAdmin)?(currentAdmin.id||currentAdmin.name||''):'';
  if(typeof tasksServerDropCalc==='function') tasksServerDropCalc(orderId);
  if(typeof tasksRender==='function') tasksRender(); // задача исчезает сразу; сохранение в фоне
  if(typeof upsertOrder==='function') {
    let r=null; try{ r=await upsertOrder(o); }catch(e){ r={ok:false,err:String(e&&e.message||e)}; }
    if(r&&r.ok===false) alert('Не удалось сохранить стоимость: '+(r.message||r.err||'проверьте связь'));
    if(typeof tasksLoad==='function') tasksLoad();
  } else if(typeof persist==='function') { persist(); if(typeof tasksLoad==='function') tasksLoad(); }
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('task-order-calc');
}
(function(){
  if(typeof document==='undefined'||!document.addEventListener) return;
  document.addEventListener('click',function(e){
    const t=e.target&&e.target.closest?e.target.closest('[data-task-calc-order]'):null;
    if(!t) return;
    e.preventDefault(); e.stopPropagation();
    tasksCalcConfirm(t.getAttribute('data-task-calc-order'));
  },true);
})();
