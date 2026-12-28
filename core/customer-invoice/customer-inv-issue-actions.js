/* Выставление счёта/акта по заказу из Армады (26.12.2026):
   — закрытый заказ тоже можно (без условия «до выезда»), счёт/доплата по факту;
   — счёт/акт сразу создаются в Точке существующим POST /finance/tochka/bill. */

/** Можно ли выставить счёт: открытый — по прежним условиям, закрытый — без «до выезда». */
function orderInvoiceIssueAllowed(o){
  if(!o||o.cancelledAt||o.deletedAt) return false;
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)){
    const a=(typeof invoiceAmountForOrder==='function'?invoiceAmountForOrder(o):0)||0;
    const b=(typeof orderDocCustomerAmount==='function'?orderDocCustomerAmount(o):0)||0;
    return a>0||b>0;
  }
  return typeof orderReadyForCustomerInvoice==='function'&&orderReadyForCustomerInvoice(o);
}
function customerInvoiceClosedOrder(o){ return !!(o&&typeof looksClosedOrder==='function'&&looksClosedOrder(o)); }

/** Какие документы Точки создать: bill — счёт, act — акт, both — счёт+акт. */
function customerInvoiceTochkaKind(inv, o){
  const closed=customerInvoiceClosedOrder(o);
  if(!inv) return closed?'both':'bill';
  const hasBill=!!String(inv.tochkaBillId||'').trim();
  const hasAct=!!String(inv.tochkaActId||'').trim();
  if(closed&&!hasAct) return hasBill?'act':'both';
  if(!closed&&!hasBill) return 'bill';
  return '';
}

/** Локальный счёт для кнопки: закрытый заказ тоже, затем — штатная логика создания. */
function ensureCustomerInvoiceForIssue(orderId){
  if(!orderId) return null;
  const existing=findInvoiceByOrderId(orderId);
  if(existing) return existing;
  const apiInv=typeof tasksScreenInvoices==='function'?tasksScreenInvoices().find(i=>i&&!i.deletedAt&&i.orderId===orderId&&i.invoiceKind!=='supplement'&&i.kind!=='supplement'):null;
  if(apiInv) return apiInv;
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o||!orderInvoiceIssueAllowed(o)) return null;
  const co=typeof findCompanyById==='function'?findCompanyById(o.customerId):null;
  const carrier=typeof invoiceCarrierCompanyForOrder==='function'?invoiceCarrierCompanyForOrder(o):null;
  const inv=createCustomerInvoiceForOrder(o, co, carrier);
  if(inv&&!inv.invoiceDate&&typeof orderInvoiceDateIso==='function') inv.invoiceDate=orderInvoiceDateIso(o);
  if(inv&&typeof persist==='function') persist();
  return inv;
}

function customerInvoiceTochkaErrorText(d, status){
  if(d&&d.error==='tochka_customer_requisites_incomplete'){
    const miss=Array.isArray(d.missing)?d.missing:[];
    return String(d.detail||('не хватает реквизитов покупателя'+(miss.length?': '+miss.join(', '):'')));
  }
  const code=String((d&&(d.detail||d.error))||'');
  if(code==='tochka_not_connected') return 'Точка не подключена';
  if(code==='tochka_account_not_found') return 'В Точке не найден счёт';
  if(code==='invoice_not_found') return 'счёт ещё не сохранился на сервере — попробуйте ещё раз';
  return code||('ошибка Точки '+(status||''));
}

/** Перенести ответ Точки в локальный счёт (номер, даты, статус, id). */
function customerInvoiceApplyTochka(inv, d){
  if(!inv||!d) return false;
  let changed=false;
  const set=(k,v)=>{ if(v!=null&&v!==''&&inv[k]!==v){ inv[k]=v; changed=true; } };
  const num=String(d.number||inv.number||'').trim();
  if(d.billId){
    set('tochkaBillId', String(d.billId)); set('tochkaBillNumber', num);
    set('tochkaBillDate', d.invoiceDate||''); set('tochkaBillStatus', 'issued'); set('invoiceKind', 'tochka');
  }
  if(d.actId){
    set('tochkaActId', String(d.actId)); set('tochkaActNumber', num);
    set('tochkaActDate', d.actDate||''); set('tochkaActStatus', 'issued'); set('invoiceKind', 'tochka');
  }
  if(d.invoiceDate&&!inv.invoiceDate) set('invoiceDate', d.invoiceDate);
  if(d.actDate&&!inv.actDate) set('actDate', d.actDate);
  if(changed&&typeof bumpDataEpoch==='function') bumpDataEpoch('customer-invoice-tochka');
  return changed;
}

async function customerInvoiceTochkaSync(inv, o, kind){
  if(!inv||!kind) return {skipped:true};
  if(typeof fetchArmadaApi!=='function') return {error:'API недоступен'};
  const sid=String(inv.spaceId||(o&&o.spaceId)||(typeof currentSpaceId==='function'?currentSpaceId():'')||'').trim();
  if(!sid) return {error:'не определён кабинет'};
  try{
    const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{};
    const r=await fetchArmadaApi('/finance/tochka/bill',{
      method:'POST', headers,
      body:JSON.stringify({spaceId:sid, invoiceId:inv.id, orderId:inv.orderId||o&&o.id, kind})
    },60000);
    const d=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(customerInvoiceTochkaErrorText(d,r.status));
    customerInvoiceApplyTochka(inv,d);
    return {ok:true, data:d};
  }catch(e){ return {error:String(e&&e.message||e)}; }
}

/** Создать локальный счёт (если нужно) и документы Точки. */
async function customerInvoiceIssueFlow(orderId, kindOverride){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId)||null;
  if(!o) return {error:'заказ не найден'};
  const before=findInvoiceByOrderId(orderId);
  const inv=ensureCustomerInvoiceForIssue(orderId);
  if(!inv) return {error:'нужна сумма и условия счёта'};
  if(!before){
    let saved=false;
    if(typeof syncAdminDocumentsFromState==='function'){
      try{ const r=await syncAdminDocumentsFromState(); saved=!!(r&&r.ok); }catch(_){}
    }
    if(!saved&&typeof pushServerStateQueued==='function'){
      try{ await pushServerStateQueued(); }catch(_){}
    }
  }
  const kind=String(kindOverride||customerInvoiceTochkaKind(inv,o)||'').trim();
  if(!kind) return {inv, tochkaOk:false};
  const tr=await customerInvoiceTochkaSync(inv,o,kind);
  if(tr.error) return {inv, tochkaError:tr.error};
  if(tr.data&&tr.data.invoiceFieldsSaved===false) return {inv, tochkaError:'документ создан, но поля Точки не сохранились в Армаде'};
  return {inv, tochkaOk:!!tr.ok};
}

function customerInvoiceTochkaStatusText(inv){
  if(!inv) return '';
  const bits=[];
  if(inv.tochkaBillId) bits.push('счёт №'+(inv.tochkaBillNumber||inv.number||'')+(inv.tochkaBillStatus?' · '+inv.tochkaBillStatus:''));
  if(inv.tochkaActId) bits.push('акт №'+(inv.tochkaActNumber||inv.number||'')+(inv.tochkaActStatus?' · '+inv.tochkaActStatus:''));
  return bits.length?('Точка: '+bits.join(', ')+'.'):'';
}

/** Кнопка задачи «Выставить счёт»; если счёт уже есть — «Открыть счёт». */
function customerInvoiceTaskActionHtml(t){
  if(!t||t.type!=='invoice') return '';
  const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(t.orderId):null;
  if(inv && (typeof invoiceIsIssued!=='function'||invoiceIsIssued(inv))) return `<button type="button" class="dc-task-action sec" data-task-invoice-open="${esc(t.orderId)}" data-invoice-id="${esc(inv.id)}">Открыть счёт</button>`;
  return `<button type="button" class="dc-task-action" data-task-invoice-issue="${esc(t.orderId)}">Выставить счёт</button>`;
}

function customerInvoiceTaskIssue(orderId, btn){
  if(!orderId) return;
  if(btn){ btn.disabled=true; btn.textContent='Выставляю…'; }
  customerInvoiceIssueFlow(orderId).then(res=>{
    if(res.error){
      if(btn){ btn.disabled=false; btn.textContent='Выставить счёт'; }
      alert('Не удалось выставить счёт: '+res.error);
      return;
    }
    if(res.tochkaError) alert('Счёт создан в Армаде. Точка: '+res.tochkaError);
    if(typeof tasksLoad==='function') tasksLoad(); else if(typeof tasksRender==='function') tasksRender();
    if(typeof openDetail==='function') openDetail(orderId);
  }).catch(e=>{
    if(btn){ btn.disabled=false; btn.textContent='Выставить счёт'; }
    alert('Не удалось выставить счёт: '+String(e&&e.message||e));
  });
}

/* Клик по кнопке задачи (делегирование: tasks-screen.js не переписываем). */
(function(){
  if(typeof document==='undefined'||!document.addEventListener) return;
  document.addEventListener('click',function(e){
    const t=e.target&&e.target.closest?e.target.closest('[data-task-invoice-issue],[data-task-invoice-open]'):null;
    if(!t) return;
    e.preventDefault(); e.stopPropagation();
    if(t.hasAttribute('data-task-invoice-issue')) customerInvoiceTaskIssue(t.getAttribute('data-task-invoice-issue'),t);
    else if(typeof openCustomerInvoice==='function') openCustomerInvoice(t.getAttribute('data-invoice-id'));
  },true);
})();
