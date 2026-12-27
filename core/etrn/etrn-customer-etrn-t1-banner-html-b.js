/* Вторая половина core/etrn/etrn-customer-etrn-t1-banner-html.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ etrn-customer-etrn-t1-banner-html.js. */
function customerEtrnT1DialogInnerHtml(o){
  const ship=orderShipperInfo(o);
  const t1Signed=o.etrn&&o.etrn.tituls&&o.etrn.tituls.t1==='signed';
  const canSign=typeof customerEtrnT1Pending==='function'&&customerEtrnT1Pending(o);
  const waitLoad=typeof customerEtrnT1WaitingPhase==='function'&&customerEtrnT1WaitingPhase(o);
  const testMode=orderEtrnTestMode(o);
  const needsKep=customerEtrnT1RequiresLiveKep(o)&&!customerEtrnKepActive();
  const modeBadge=testMode?customerEtrnT1TestModeBadgeHtml():'';
  if(t1Signed){
    return `<p><strong>T1 подписан.</strong></p><button type="button" class="secondary" id="cust-etrn-t1-close">Закрыть</button>`;
  }
  if(!canSign&&waitLoad){
    return `<p class="hint">Заявка № ${esc(o.sequentialNumber||'—')}</p>
      <p>Подпись T1 появится, когда водитель на погрузке. Обновите страницу или нажмите «Обновить» в шапке.</p>
      <button type="button" class="secondary" id="cust-etrn-t1-close">Понятно</button>`;
  }
  if(!canSign){
    return `<p class="hint">Заявка № ${esc(o.sequentialNumber||'—')}</p>
      <p>Подпись T1 пока недоступна. Нажмите «Обновить» в шапке портала.</p>
      <button type="button" class="secondary" id="cust-etrn-t1-close">Закрыть</button>`;
  }
  const modeLine=testMode
    ?'<p class="hint">Подпись сохранится в заявке для проверки. Для реальной ЭТрН нужна КЭП у оператора ЭДО.</p>'
    :'<p class="hint">Подпись через подключённого оператора ЭДО и вашу КЭП.</p>';
  const kepBlock=needsKep?`${etrnT1KepHintHtml(true)}${customerEtrnT1KepActionsHtml()}`:(testMode?etrnT1KepHintHtml(true):'');
  const confirmBtn=needsKep
    ?''
    :'<button type="button" class="primary" id="cust-etrn-t1-confirm">Подписать T1</button>';
  return `<div class="cust-etrn-t1-dialog">
    <div class="cust-etrn-t1-head"><strong>ЭТрН · T1</strong>${modeBadge}</div>
    <p class="hint">Заявка № ${esc(o.sequentialNumber||'—')} · ${esc(routeText(o)||'')}</p>
    <p><strong>${esc(ship.name||'Грузоотправитель')}</strong>, подтвердите отгрузку (титул T1).</p>
    ${modeLine}
    ${kepBlock}
    <div class="cust-etrn-t1-actions" style="margin-top:12px">
      ${confirmBtn}
      <button type="button" class="secondary" id="cust-etrn-t1-close">Отмена</button>
    </div>
  </div>`;
}
function showCustomerEtrnT1SignDialog(orderId, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o){ alert('Заказ не найден'); return false; }
  const overlay=$('cust-shipper-etrn-overlay');
  const body=$('cust-shipper-etrn-body');
  if(!overlay||!body) return customerSignEtrnT1Direct(orderId, etrnExternalId);
  if(!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  const ext=String(etrnExternalId||'');
  const target=(ext&&list.find(e=>String(e&&e.externalId||'')===ext))||(ext?null:(o.etrn||list[0]));
  if(!target){ alert('ЭТрН не найдена.'); return false; }
  const view=typeof etrnLegView==='function'?etrnLegView(o,target):{...o, etrn:target};
  body.innerHTML=customerEtrnT1DialogInnerHtml(view);
  overlay.hidden=false;
  const close=()=>{ overlay.hidden=true; };
  const closeBtn=$('cust-etrn-t1-close');
  if(closeBtn) closeBtn.onclick=close;
  overlay.onclick=e=>{ if(e.target===overlay) close(); };
  wireCustomerEtrnT1(body);
  const confirmBtn=$('cust-etrn-t1-confirm');
  if(confirmBtn){
    confirmBtn.onclick=()=>{
      if(customerSignEtrnT1Direct(orderId, etrnExternalId)){
        close();
        alert('T1 подписан. Спасибо!');
      }
    };
  }
  return true;
}
function wireCustomerEtrnT1(root){
  (root||document).querySelectorAll('.cust-etrn-t1-sign').forEach(btn=>{
    if(btn.dataset.etrnWired) return;
    btn.dataset.etrnWired='1';
    btn.onclick=()=>{
      const oid=btn.dataset.orderId;
      showCustomerEtrnT1SignDialog(oid, btn.dataset.etrnExt||'');
    };
  });
  (root||document).querySelectorAll('.cust-etrn-t3-sign').forEach(btn=>{
    if(btn.dataset.etrnT3Wired) return;
    btn.dataset.etrnT3Wired='1';
    btn.onclick=()=>{
      if(customerSignEtrnT3Direct(btn.dataset.orderId, btn.dataset.etrnExt||'')) alert('T3 подписан. Спасибо!');
    };
  });
  (root||document).querySelectorAll('.cust-etrn-shipper-copy').forEach(btn=>{
    btn.onclick=async()=>{
      const url=btn.dataset.url||'';
      if(!url){ alert('Ссылка недоступна'); return; }
      try{
        await navigator.clipboard.writeText(url);
        btn.textContent='Скопировано';
        setTimeout(()=>{ btn.textContent='Скопировать ссылку'; }, 2000);
      }catch(_){
        prompt('Скопируйте ссылку для грузоотправителя:', url);
      }
    };
  });
  (root||document).querySelectorAll('.cust-etrn-t1-letter').forEach(btn=>{
    if(btn.dataset.letterWired) return;
    btn.dataset.letterWired='1';
    btn.onclick=()=>{
      const tpl=btn.dataset.letterTpl||'signCustomer';
      if(typeof openPortalSignOperatorLetter==='function') openPortalSignOperatorLetter(tpl);
      else alert('Для выпуска КЭП обратитесь к оператору ЭДО (Контур, СБИС и др.).');
    };
  });
  (root||document).querySelectorAll('.cust-etrn-t1-kep-issue').forEach(btn=>{
    if(btn.dataset.kepWired) return;
    btn.dataset.kepWired='1';
    btn.onclick=async()=>{
      const eid=btn.dataset.entityId||'';
      if(typeof openEpdSignUp==='function') await openEpdSignUp('customer', eid);
      else alert('Выпуск КЭП через оператора — в следующем обновлении.');
    };
  });
}
