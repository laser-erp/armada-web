/* Функции из cabinets/customer/blocks/orders-chat/customer-chat-render.js (customerChatWireWidgets2, customerChatRenderAll) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/customer/blocks/orders-chat/customer-chat-render.js. */
function customerChatWireWidgets2(stepId){
  if(stepId==='shipper'){
    const yes=$('cust-chat-shipper-yes');
    const no=$('cust-chat-shipper-no');
    if(yes) yes.onclick=()=>{
      customerChat.data.shipperSameAsCustomer=true;
      customerChat.data.shipperName='';
      customerChat.data.shipperPhone='';
      delete customerChat.data.shipperAwaitingOther;
      customerChatApplyToForm();
      saveCustomerChatState();
      customerChatAdvance('Я грузоотправитель');
    };
    if(no) no.onclick=()=>{
      customerChat.data.shipperSameAsCustomer=false;
      customerChat.data.shipperAwaitingOther=true;
      saveCustomerChatState();
      customerChatRenderAll();
    };
  }
  if(stepId==='body'){
    document.querySelectorAll('[data-chat-body]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.getAttribute('data-chat-body');
        if(id===CUST_CHAT_BODY_FORM_FALLBACK.id){
          customerChatOpenFormTransport();
          return;
        }
        const chip=CUST_CHAT_BODY_CHIPS.find(c=>c.id===id);
        if(!chip||!chip.vtype) return;
        customerChatSelectBody(chip.vtype, chip.label, true);
      };
    });
  }
  if(stepId==='loadMethod' || stepId==='unloadMethod'){
    const key=stepId==='loadMethod'?'loadMethods':'unloadMethods';
    const attr=stepId==='loadMethod'?'data-chat-load':'data-chat-unload';
    const tray=customerChatTrayRoot();
    const selected=new Set(customerChat.data[key]||[]);
    const opts=stepId==='loadMethod'
      ?customerChatLoadMethodOptions(customerChat.data.bodyVtype||'tent')
      :customerChatUnloadMethodOptions(customerChat.data.bodyVtype||'tent');
    const advanceMethods=(ids)=>{
      const err=$('cust-chat-error');
      if(!ids.length){
        if(err) err.textContent='Выберите хотя бы один вариант';
        return;
      }
      if(err) err.textContent='';
      customerChatConfirmMethods(stepId, ids, customerChatMethodsLabel(ids));
    };
    const syncSelection=()=>{
      customerChat.data[key]=[...selected];
      saveCustomerChatState();
      customerChatPaintMethodChips(tray, attr, selected);
      customerChatUpdateMethodNextBtn($(stepId==='loadMethod'?'cust-chat-load-ok':'cust-chat-unload-ok'), selected.size);
    };
    if(opts.length===1){
      const only=opts[0];
      tray&&tray.querySelectorAll(`[${attr}]`).forEach(btn=>{
        btn.onclick=()=>advanceMethods([only.id]);
      });
    }else{
      tray&&tray.querySelectorAll(`[${attr}]`).forEach(btn=>{
        btn.onclick=()=>{
          const id=btn.getAttribute(attr);
          if(selected.has(id)){
            if(selected.size===1){
              advanceMethods([id]);
              return;
            }
            selected.delete(id);
          }else selected.add(id);
          syncSelection();
        };
      });
    }
    const ok=$(stepId==='loadMethod'?'cust-chat-load-ok':'cust-chat-unload-ok');
    if(ok) ok.onclick=()=>advanceMethods([...(customerChat.data[key]||[]).length?customerChat.data[key]:selected]);
  }
  if(stepId==='summary'){
    const sub=$('cust-chat-submit');
    if(sub) sub.onclick=()=>{
      showCustomerSubmitError('');
      customerChatApplyToForm();
      submitCustomerOrder();
    };
    const thread=$('cust-chat-thread');
    if(thread) thread.querySelectorAll('[data-chat-edit]').forEach(btn=>{
      btn.onclick=()=>{
        const sid=btn.getAttribute('data-chat-edit');
        const idx=CUST_CHAT_STEPS.findIndex(s=>s.id===sid);
        if(idx<0) return;
        customerChat.stepIndex=idx;
        customerChat.summaryReady=false;
        customerChat.messages=customerChat.messages.filter(m=>!(m.role==='bot' && m.stepId==='summary'));
        customerChatAddBot(sid);
        saveCustomerChatState();
        customerChatRenderAll();
      };
    });
  }
}
function customerChatRenderAll(){
  customerChatRenderMessages();
  customerChatRenderWidgets();
  customerChatUpdateCompose();
  syncCustomerChatRepeatQuickAction();
  if(typeof customerWireInvoiceLinks==='function') customerWireInvoiceLinks($('cust-chat-thread'));
  if(typeof wireCustomerOrderDocuments==='function') wireCustomerOrderDocuments($('cust-chat-thread'));
}
