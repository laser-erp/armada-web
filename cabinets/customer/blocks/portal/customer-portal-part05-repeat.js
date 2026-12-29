/* АРМАДА customer-portal — повтор заказа, подписи карточки заказа, состояние маршрута и календарей (let). Фаза 7.4: деление customer-portal-part05.js, перенос без изменений. */
function applyCustomerRepeatFromOrder(o, opts){
  const src=typeof orderRepeatSourceFields==='function'?orderRepeatSourceFields(o):null;
  if(!src) return false;
  const stayChat=opts&&opts.stayChat;
  customerDraftApplying=true;
  try{
    clearCustomerOrderDraft();
    resetCustomerChat();
    customerApplyRepeatSourceToForm(src);
    if(stayChat){
      customerChatSeedFromRepeat(src);
      customerChat.messages=[];
      customerChat.stepIndex=0;
      customerChat.summaryReady=false;
      customerChatAddBot('cargo');
      saveCustomerChatState();
      customerChatRenderAll();
    }else{
      setCustomerOrderMode('form');
      resetCustomerChat();
      try{ sessionStorage.removeItem(CUST_CHAT_STATE_KEY); }catch(_){}
    }
    scheduleCustomerOrderDraftSave();
    paintCustomerFormChecklist();
    updateCustomerPricePreview();
    paintCustomerFleetOptions();
    const load=(($('cust-load')||{}).value||'').trim();
    const unload=(($('cust-unload')||{}).value||'').trim();
    if(load&&unload) refreshCustomerRouteKm();
  }finally{
    customerDraftApplying=false;
  }
  return true;
}
async function customerRepeatOrderById(orderId, opts){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o || !customerOrderRepeatable(o)) return false;
  if(!await confirmReplaceCustomerDraft()) return false;
  const stayChat=opts&&opts.stayChat;
  if(!applyCustomerRepeatFromOrder(o, { stayChat })) return false;
  setCustomerPortalTab('new');
  if(!stayChat) setCustomerOrderMode('form');
  renderCustomerPortal();
  syncCustomerChatRepeatQuickAction();
  showCustomerPortalToast('Данные подставлены. Укажите дату и время подачи.');
  return true;
}
async function customerRepeatLastClosedOrder(opts){
  const o=customerLastRepeatableOrder();
  if(!o) return false;
  return customerRepeatOrderById(o.id, opts);
}
function syncCustomerChatRepeatQuickAction(){
  const bar=$('cust-chat-quick-actions');
  const btn=$('cust-chat-repeat-last');
  if(!bar||!btn) return;
  const show=customerOrderMode()==='chat'
    && !customerOrdersInWork()
    && !!customerLastRepeatableOrder()
    && !customerChat.messages.some(m=>m&&m.stepId==='submitted');
  bar.hidden=!show;
}
function formatCustomerPortalShortAt(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const dd=String(d.getDate()).padStart(2,'0');
  const mm=String(d.getMonth()+1).padStart(2,'0');
  const hh=String(d.getHours()).padStart(2,'0');
  const mi=String(d.getMinutes()).padStart(2,'0');
  return `${dd}.${mm}, ${hh}:${mi}`;
}
function customerOrderVehicleAtPastWarning(o){
  if(!o||!o.vehicleAt) return '';
  const s=String(o.vehicleAt).trim();
  // №308: календарная дата подачи — по префиксу YYYY-MM-DD, без сдвига таймзоны (будущий день не «в прошлом»)
  const m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const now=new Date();
  const todayKey=now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();
  if(m){
    const dayKey=+m[1]*10000+(+m[2])*100+(+m[3]);
    if(dayKey>todayKey) return '';
    if(dayKey<todayKey) return '<p class="meta hint cust-order-past-at">Дата подачи в прошлом — уточните у диспетчера при необходимости.</p>';
  }
  const d=new Date(s);
  if(Number.isNaN(d.getTime())||d.getTime()>=now.getTime()) return '';
  return '<p class="meta hint cust-order-past-at">Дата подачи в прошлом — уточните у диспетчера при необходимости.</p>';
}
function customerOrderCardMetaLine(o){
  if(!o) return '';
  const parts=[];
  if(o.vehicleAt) parts.push(`Подача: ${formatCustomerPortalShortAt(o.vehicleAt)}`);
  if(o.pricePending) parts.push('Цена: уточнит диспетчер');
  else if(+o.priceForClient>0) parts.push(`Цена: ${fmt(typeof orderClientPayable==='function'?orderClientPayable(o):o.priceForClient)} ₽`);
  if(o.createdAt) parts.push(`создана ${formatCustomerPortalShortAt(o.createdAt)}`);
  return parts.join(' · ');
}
/** Разбивка цены под суммой в карточке заказчика: База, Поздняя заявка, Выходной… (только если сумма совпадает с итогом по тарифу). */
function customerOrderPriceBreakdownHtml(o){
  const lines=typeof customerOrderPriceBreakdownLines==='function'?customerOrderPriceBreakdownLines(o):[];
  const d=typeof orderClientDiscountAmount==='function'?orderClientDiscountAmount(o):0;
  if(!lines.length&&!(d>0)) return '';
  const kind=typeof orderClientDiscountKind==='function'?orderClientDiscountKind(o):'rub';
  const pct=Math.max(0,Math.min(100,+((o&&o.discountPercent)||0)));
  const disc=d>0?`<p class="meta hint cust-price-line">${esc((kind==='pct'?`Скидка ${pct}%`:'Скидка')+`: − ${fmt(d)} ₽`)}</p>`:'';
  const pay=d>0&&typeof orderClientPayable==='function'?`<p class="meta hint cust-price-line">${esc('К оплате: '+fmt(orderClientPayable(o))+' ₽')}</p>`:'';
  return disc+lines.map(l=>`<p class="meta hint cust-price-line">${esc(l.label)}: ${fmt(l.amount)} ₽${l.tariffTotal!=null?` (по тарифу ${fmt(l.tariffTotal)} ₽)`:''}</p>`).join('')+pay;
}

let customerRouteKm=null;
let customerRouteGeometry=null;
let customerRouteBusy=false;
let customerCal={year:new Date().getFullYear(), month:new Date().getMonth(), from:null};
let customerVehicleDateCal={year:new Date().getFullYear(), month:new Date().getMonth(), from:null};

