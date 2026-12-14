/* Вторая половина core/app/app-date-time.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-date-time.js. */
function armadaPromptReasonEnsureOverlay(){
  let el=$('armada-prompt-reason-overlay');
  if(el) return el;
  document.body.insertAdjacentHTML('beforeend', `<div id="armada-prompt-reason-overlay" class="armada-confirm-overlay" hidden>
    <div class="armada-confirm-panel" role="dialog" aria-modal="true" aria-labelledby="armada-prompt-reason-title">
      <h2 class="armada-confirm-title" id="armada-prompt-reason-title">Причина отмены</h2>
      <p class="armada-confirm-message" id="armada-prompt-reason-hint">Укажите причину. Если оставить пустым — подставится текст по умолчанию.</p>
      <label class="armada-prompt-reason-label" for="armada-prompt-reason-input">Причина</label>
      <textarea id="armada-prompt-reason-input" class="armada-prompt-reason-input" rows="3" maxlength="500" placeholder="Например: заказчик отказался"></textarea>
      <div class="armada-confirm-actions" style="margin-top:12px">
        <button type="button" class="secondary" id="armada-prompt-reason-cancel">Не отменять</button>
        <button type="button" class="primary" id="armada-prompt-reason-ok">Отменить заказ</button>
      </div>
    </div>
  </div>`);
  return $('armada-prompt-reason-overlay');
}
/* promptOrderCancelReason → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
function currentAdminCancelActor(){
  const a=typeof currentAdmin!=='undefined'?currentAdmin:null;
  if(!a||!a.id) return null;
  const name=String(a.name||a.phone||'').trim()||String(a.id);
  let role=String(a.role||'').trim().toLowerCase();
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()) role='super';
  else if(!role||role==='admin'||role==='super') role='agent';
  return {id:a.id, name, role};
}
/* currentCustomerCancelActor → cabinets/customer/blocks/portal/customer-portal-helpers.js (фаза 7.3) */
function currentDriverCancelActor(){
  const who=typeof DRIVER!=='undefined'?String(DRIVER||'').trim():'';
  if(!who) return null;
  const rec=typeof findDriverRecord==='function'?findDriverRecord(who, typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null):null;
  const id=rec&&rec.id?rec.id:who;
  return {id, name:who, role:'driver'};
}
/** Единая запись отмены на объекте заказа (без UI и persist). */
function applyOrderCancellation(o, opts){
  if(!o||typeof o!=='object') return false;
  const options=opts&&typeof opts==='object'?opts:{};
  const reason=String(options.reason!=null?options.reason:(o.cancelReason||'Отменён')).trim()||'Отменён';
  const at=options.at||o.cancelledAt||(o.closedAt&&o.cancelReason?o.closedAt:null)||(o.transportApp&&o.transportApp.cancelledAt)||new Date().toISOString();
  let changed=false;
  if(!o.cancelledAt){ o.cancelledAt=at; changed=true; }
  if(String(o.cancelReason||'').trim()!==reason){ o.cancelReason=reason; changed=true; }
  const by=options.cancelledBy;
  if(by&&(by.id||by.name)){
    const prev=o.cancelledBy||{};
    const next={id:by.id||prev.id||'', name:String(by.name||prev.name||'').trim(), role:String(by.role||prev.role||'').trim()};
    if(prev.id!==next.id||prev.name!==next.name||prev.role!==next.role){ o.cancelledBy=next; changed=true; }
  }
  if(options.cancellationPenalty!=null&&o.transportApp&&typeof o.transportApp==='object'){
    if(o.transportApp.cancellationPenalty!==options.cancellationPenalty){ o.transportApp.cancellationPenalty=options.cancellationPenalty; changed=true; }
  }
  const cancelTa=options.cancelTransportApp!==false;
  if(cancelTa&&o.transportApp&&typeof o.transportApp==='object'&&!o.transportApp.cancelledAt){
    o.transportApp.cancelledAt=at;
    changed=true;
  }
  if(options.bookStatusCancelled!==false){
    const bookish=o.bookStatus==='confirmed'||o.bookStatus==='requested'||o.bookStatus==='cancelled';
    if(bookish&&o.bookStatus!=='cancelled'){ o.bookStatus='cancelled'; changed=true; }
  }
  if(o.onExchange){ o.onExchange=false; changed=true; }
  if(o.cancelled){ delete o.cancelled; changed=true; }
  return changed||!!o.cancelledAt;
}
/** Старые/частичные отмены (bookStatus, transportApp, closedAt+cancelReason) → cancelledAt. */
function healOrderCancellationCanonical(o){
  if(!o||o.cancelledAt) return false;
  const partial=!!(o.closedAt&&o.cancelReason)||o.bookStatus==='cancelled'||(o.transportApp&&o.transportApp.cancelledAt);
  if(!partial) return false;
  const at=(o.transportApp&&o.transportApp.cancelledAt)||(o.closedAt&&o.cancelReason?o.closedAt:null)||new Date().toISOString();
  applyOrderCancellation(o,{at, reason:o.cancelReason||'Отменён', cancelTransportApp:true, bookStatusCancelled:true});
  return true;
}
function cancelOrderFromExchangeSigned(order, opts){
  if(!order) return false;
  const penalty=opts&&opts.penalty!=null?opts.penalty:null;
  const reason=opts&&opts.reason?opts.reason:'Отменён при принятии срочной заявки с биржи';
  const actor=typeof currentAdminCancelActor==='function'?currentAdminCancelActor():null;
  applyOrderCancellation(order,{reason, cancelledBy:actor, cancellationPenalty:penalty, cancelTransportApp:true, bookStatusCancelled:true});
  return true;
}
/* cancelOrderForCustomer → cabinets/customer/blocks/portal/customer-portal-helpers.js (фаза 7.3) */
function cancelOrderForDriver(orderId, reason){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o) return false;
  if(typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(o)) return false;
  if(o.startOdometer!=null&&!o.cancelledAt){
    if(typeof confirm==='function'&&!confirm('Заказ уже в работе. Точно отменить?')) return false;
  }
  applyOrderCancellation(o,{reason:reason||'Отменён водителем', cancelledBy:typeof currentDriverCancelActor==='function'?currentDriverCancelActor():null});
  bumpDataEpoch('cancelOrderDriver');
  if(typeof persist==='function') persist();
  return true;
}
function orderCancelDisplayAt(o){
  if(!o) return '';
  return o.cancelledAt||(o.closedAt&&o.cancelReason?o.closedAt:'')||'';
}
