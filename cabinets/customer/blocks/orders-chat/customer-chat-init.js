/* АРМАДА customer / orders-chat — старт чата и режим форма/чат (фаза 4.1c) */
function initCustomerChatWizard(forceReset){
  if(forceReset){
    resetCustomerChat();
    customerChatAddBot('cargo');
  }else if(!customerChat.messages.length){
    if(!restoreCustomerChatState()){
      resetCustomerChat();
      customerChatAddBot('cargo');
    }else{
      customerChat.data=customerChatMigrateData(customerChat.data);
      customerChatRefreshStoredBotPrompts();
    }
  }
  customerChatRefreshStoredBotPrompts();
  customerChatRenderAll();
  const send=$('cust-chat-send');
  const inp=$('cust-chat-input');
  if(send && !send.dataset.wired){
    send.dataset.wired='1';
    send.onclick=()=>{ if(send.disabled) return; customerChatHandleTextInput(); };
  }
  if(inp && !inp.dataset.wired){
    inp.dataset.wired='1';
    inp.oninput=()=>customerChatUpdateSendButton();
    inp.onkeydown=e=>{
      if(e.key==='Enter'){
        e.preventDefault();
        if(customerChatEnterSubmitAllowed()) customerChatHandleTextInput();
      }
    };
  }
  if(typeof armadaRuFieldValidity==='function') armadaRuFieldValidity($('cust-chat-input'), 'Введите сообщение');
}
function wireCustomerOrderMode(){
  document.querySelectorAll('.cust-order-mode-tab').forEach(btn=>{
    if(btn.dataset.wired) return;
    btn.dataset.wired='1';
    btn.onclick=()=>{
      const mode=btn.dataset.custMode||'form';
      setCustomerOrderMode(mode);
    };
  });
  syncCustomerOrderModeUi();
}
