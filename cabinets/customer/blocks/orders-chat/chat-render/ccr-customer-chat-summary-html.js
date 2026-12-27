/* Функции из cabinets/customer/blocks/orders-chat/customer-chat-render.js (customerChatSummaryHtml, customerChatRenderMessages, customerChatRenderWidgets) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/customer/blocks/orders-chat/customer-chat-render.js. */
function customerChatSummaryHtml(){
  const d=customerChat.data;
  const price=customerChatPriceHint();
  const rows=[
    {id:'cargo', label:'Груз', val:customerChatCargoSummaryVal(d), html:true},
    {id:'when', label:'Когда', val:customerChatWhenLabel()||'—', html:false},
    {id:'load', label:'Загрузка', val:d.load||'—', html:false},
    {id:'unload', label:'Выгрузка', val:d.unload||'—', html:false},
    {id:'loadContact', label:'Контакт загрузки', val:customerChatContactLineHtml(d.loadingContactName, d.loadingContactPhone), html:true},
    {id:'shipper', label:'Грузоотправитель', val:d.shipperSameAsCustomer!==false?'Заказчик':customerChatContactLineHtml(d.shipperName, d.shipperPhone), html:true},
    {id:'unloadContact', label:'Контакт выгрузки', val:customerChatContactLineHtml(d.unloadingContactName, d.unloadingContactPhone), html:true},
    {id:'body', label:'Кузов', val:d.bodyVtype?customerChatBodyLabel(d.bodyVtype):'—', html:false},
    {id:'loadMethod', label:'Погрузка', val:(d.loadMethods||[]).length?customerChatMethodsLabel(d.loadMethods):'—', html:false},
    {id:'unloadMethod', label:'Выгрузка', val:(d.unloadMethods||[]).length?customerChatMethodsLabel(d.unloadMethods):'—', html:false},
    {id:'price', label:'Ориентир', val:price?`<strong>${fmt(price)} ₽</strong>`:'уточнит перевозчик', html:true}
  ];
  return `<div class="chat-summary"><b>Сводка</b>${
    rows.map(r=>`<div class="chat-summary-row"><span>${esc(r.label)}</span><span>${r.html?r.val:esc(r.val)}${r.id!=='price'?`<button type="button" class="chat-summary-edit" data-chat-edit="${r.id}">Изменить</button>`:''}</span></div>`).join('')
  }</div>`;
}
function customerChatRenderMessages(){
  const thread=$('cust-chat-thread');
  if(!thread) return;
  thread.innerHTML=customerChat.messages.map(m=>{
    const loc=typeof armadaLocalizeChatVisibleText==='function'?armadaLocalizeChatVisibleText:(t=>t);
    const locHtml=typeof armadaLocalizeChatHtml==='function'?armadaLocalizeChatHtml:(h=>h);
    if(m.role==='user'){
      return `<div class="chat-msg user"><span class="chat-avatar">Вы</span><div class="chat-bubble">${esc(loc(m.text))}</div></div>`;
    }
    let bubbleHtml=m.html;
    if(m.stepId&&m.stepId!=='summary'&&m.stepId!=='submitted'&&typeof customerChatBotPrompt==='function'){
      bubbleHtml=customerChatBotPrompt(m.stepId);
    }
    let html=`<div class="chat-msg bot"><span class="chat-avatar">${CUST_CHAT_BOT_AVATAR}</span><div class="chat-bubble">${locHtml(bubbleHtml)}`;
    if(m.stepId==='summary' && customerChat.summaryReady){
      const sum=customerChatSummaryHtml();
      html+=typeof armadaLocalizeChatHtml==='function'?armadaLocalizeChatHtml(sum):sum;
    }
    html+='</div></div>';
    return html;
  }).join('');
  customerChatUpdateProgress();
}
function customerChatRenderWidgets(){
  const tray=customerChatTrayRoot();
  if(!tray) return;
  const step=CUST_CHAT_STEPS[customerChat.stepIndex];
  tray.innerHTML='';
  tray.hidden=true;
  if(!step) return;
  if(step.id!=='summary' && customerChat.summaryReady) return;
  if(customerChat.messages.some(m=>m.stepId==='submitted')) return;
  let widget='';
  if(step.id==='cargo'){
    customerChatMigrateData(customerChat.data);
    const items=customerChat.data.cargoItems||[];
    if(items.length){
      widget=`<div class="chat-chips"><button type="button" class="chat-chip primary" id="cust-chat-cargo-next">Далее → (${items.length})</button></div>`;
    }
  }else if(step.id==='when'){
    widget=`<div class="chat-chips" id="cust-chat-chips">
      <button type="button" class="chat-chip muted" data-chat-when="1">Завтра</button>
      <button type="button" class="chat-chip muted" data-chat-when="2">Послезавтра</button>
    </div>
    <p class="chat-tray-hint">Или дата внизу: 29.08.2026, 9:00</p>`;
  }else if(step.id==='load' || step.id==='unload'){
    const kind=step.id==='load'?'load':'unload';
    widget=customerChatHistoryAddrChipsHtml(kind);
  }else if(step.id==='loadContact' || step.id==='unloadContact'){
    const isLoad=step.id==='loadContact';
    const kind=isLoad?'load':'unload';
    widget=`${customerChatHistoryContactChipsHtml(kind)}${
      !isLoad?`<div class="chat-chips chat-tray-actions">
      <button type="button" class="chat-chip muted" id="cust-chat-contact-skip">Пропустить</button>
      <button type="button" class="chat-chip muted" id="cust-chat-contact-same">Как на загрузке</button>
    </div>`:''
    }`;
  }else if(step.id==='shipper'){
    widget=`<div class="chat-chips">
      <button type="button" class="chat-chip primary${customerChat.data.shipperSameAsCustomer!==false?' is-selected':''}" id="cust-chat-shipper-yes">Да, я грузоотправитель</button>
      <button type="button" class="chat-chip muted${customerChat.data.shipperAwaitingOther?' is-selected':''}" id="cust-chat-shipper-no">Нет, другой</button>
    </div>`;
  }else if(step.id==='body'){
    widget=`<p class="chat-tray-hint">Популярные типы:</p>
    <div class="chat-chips chat-vtype-chips" id="cust-chat-body-chips">${
      CUST_CHAT_BODY_CHIPS.map(c=>{
        const on=customerChat.data.bodyVtype===c.vtype;
        return `<button type="button" class="chat-chip muted${on?' is-selected':''}" data-chat-body="${c.id}">${esc(c.label)}</button>`;
      }).join('')
    }</div>
    <div class="chat-chips">
      <button type="button" class="chat-chip muted" data-chat-body="${CUST_CHAT_BODY_FORM_FALLBACK.id}">${esc(CUST_CHAT_BODY_FORM_FALLBACK.label)}</button>
    </div>`;
  }else if(step.id==='loadMethod' || step.id==='unloadMethod'){
    const vtype=customerChat.data.bodyVtype||'tent';
    const selKey=step.id==='loadMethod'?'loadMethods':'unloadMethods';
    if(!(customerChat.data[selKey]||[]).length && CUST_REAR_AUTO_VTYPE_IDS.has(vtype)){
      customerChat.data[selKey]=['rear'];
    }
    const opts=step.id==='loadMethod'?customerChatLoadMethodOptions(vtype):customerChatUnloadMethodOptions(vtype);
    const selected=new Set(customerChat.data[selKey]||[]);
    const attr=step.id==='loadMethod'?'data-chat-load':'data-chat-unload';
    const okId=step.id==='loadMethod'?'cust-chat-load-ok':'cust-chat-unload-ok';
    const selCount=selected.size;
    widget=`<p class="chat-step-lead">Отметьте подходящие варианты (можно несколько):</p>
    <div class="chat-method-list">${
      opts.map(o=>{
        const on=selected.has(o.id);
        return `<button type="button" class="chat-method-row${on?' is-selected':''}" ${attr}="${esc(o.id)}">
          <span class="chat-method-check" aria-hidden="true">${on?'✓':''}</span>
          <span class="chat-method-label">${esc(o.label)}</span>
        </button>`;
      }).join('')
    }</div>
    <div class="chat-step-actions"><button type="button" class="chat-chip primary" id="${okId}"${selCount?'':' disabled'}>${selCount?`Далее → (${selCount})`:'Далее →'}</button></div>`;
  }else if(step.id==='summary' && customerChat.summaryReady){
    widget=`<div class="chat-chips"><button type="button" class="chat-chip primary" id="cust-chat-submit">Отправить заявку</button></div>`;
  }
  if(widget){
    tray.hidden=false;
    tray.innerHTML=`<div class="chat-step-panel">${widget}</div>`;
  }
  customerChatWireWidgets(step.id);
  customerChatScrollBottom();
}
