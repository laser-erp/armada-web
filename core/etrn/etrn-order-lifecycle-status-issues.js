/* Функции из etrn.js (orderLifecycleStatusIssues, orderEtrnCarrierPendingTitul, orderEtrnNeedsMySignature, orderEtrnSummary …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
/**
 * Согласованность статусов заказа и титулов ЭТрН с текущим шагом рейса.
 * Погрузка (at_load) и выгрузка (at_unload) проверяются отдельно.
 */
function orderLifecycleStatusIssues(o){
  const issues=[];
  if(!o||o.cancelledAt) return issues;
  if(typeof orderEtrnLegsLifecycleIssues==='function'&&(typeof etrnIsMulti==='function'&&etrnIsMulti(o)||typeof etrnListOf==='function'&&etrnListOf(o).some(e=>typeof etrnBlockedLocal==='function'&&etrnBlockedLocal(e)))) return orderEtrnLegsLifecycleIssues(o);
  const usesEtrn=typeof orderTransportDocUsesEtrn==='function'?orderTransportDocUsesEtrn(o):true;
  if(!usesEtrn){
    if(o.etrn) issues.push('Режим бумажной ТН, но в заказе есть ЭТрН');
    return issues;
  }
  if(typeof orderEtrnRequiredForTrip==='function'&&!orderEtrnRequiredForTrip(o)) return issues;
  const step=orderLifecycleStepKey(o);
  const assigned=step!=='inbox'&&step!=='cancelled';
  const t=o.etrn&&o.etrn.tituls||{};

  if((step==='assigned'||step==='en_route_to_load'||step==='at_load'||step==='en_route_to_unload'||step==='at_unload')&&!o.etrn){
    issues.push('После назначения должен быть черновик ЭТрН (для T1/T2)');
  }

  if(o.etrn){
    // T1 не обязателен до выезда со стоянки — только до выезда с грузом
    if(step==='en_route_to_unload'||step==='at_unload'||step==='closed'){
      if(t.t1!=='signed') issues.push(orderLifecycleStepLabel(step)+': нет T1 (нужен до выезда с грузом)');
    }
    if(step==='at_load'&&orderLeftLoading(o)===false&&t.t2==='signed'&&t.t1!=='signed'){
      issues.push('На погрузке: T2 есть, а T1 нет');
    }
    if(step==='assigned'){
      if(t.t1==='pending'&&t.t2==='signed') issues.push('T2 подписан раньше T1 — сначала T1');
    }
    if(step==='at_load'){
      if(t.t3==='signed'&&t.t2!=='signed') issues.push('На погрузке: T3 есть, а T2 нет');
      if(t.t4==='signed'&&t.t2!=='signed') issues.push('На погрузке: T4 есть, а T2 нет');
    }
    // №129 (Евгений 27.10): водитель — НЭП «Груз принял/сдал»; T2/T4 — перевозчик (может подписать позже), T3 — после T4.
    if(step==='en_route_to_unload'){
      if(!orderEtrnDriverNepAt(o,'load')) issues.push('В работе без «Груз принял» водителя (НЭП на погрузке)');
    }
    if(step==='at_unload'){
      if(!orderEtrnDriverNepAt(o,'load')) issues.push('На выгрузке без «Груз принял» водителя (НЭП на погрузке)');
      if(t.t3==='signed'&&t.t4!=='signed') issues.push('На выгрузке: T3 раньше T4 перевозчика');
    }
    if(step==='closed'&&!orderEtrnDriverNepAt(o,'unload')){
      issues.push('Заказ закрыт без «Груз сдал» водителя (НЭП на выгрузке)');
    }
    if(t.t3==='signed'&&t.t4!=='signed') issues.push('T3 есть, а T4 нет');
    if(t.t4==='signed'&&t.t2!=='signed') issues.push('T4 есть, а T2 нет');
  }

  if((step==='en_route_to_load'||step==='at_load'||step==='en_route_to_unload'||step==='at_unload')&&!assigned){
    issues.push('Рейс без назначения водителя/ТС');
  }
  if(step==='at_load'&&!(o.departOdometer!=null||o.departAt)){
    issues.push('Прибытие на погрузку без выезда');
  }
  if(step==='at_unload'&&!(o.startOdometer!=null||o.arrivedAt)){
    issues.push('Прибытие на выгрузку без погрузки');
  }
  if(o.endOdometer!=null&&o.startOdometer!=null&&o.endOdometer<o.startOdometer){
    issues.push('Одометр выгрузки меньше одометра погрузки');
  }
  return issues;
}
/** Какой титул ждут от перевозчика (логист УКЭП): T2 на погрузке или T4 на выгрузке. */
function orderEtrnCarrierPendingTitul(o){
  if(typeof orderEtrnLegsPendingTitul==='function'){ const multi=orderEtrnLegsPendingTitul(o); if(multi) return multi; }
  if(!orderEtrnVisible(o)||!o.etrn||!orderEtrnWeAreCarrier(o)) return null;
  if(orderEtrnTitulPending(o,'t2')&&etrnTitulSignAllowed(o,'t2').ok) return 't2';
  if(orderEtrnTitulPending(o,'t4')&&etrnTitulSignAllowed(o,'t4').ok) return 't4';
  return null;
}
function orderEtrnNeedsMySignature(o){
  return !!orderEtrnCarrierPendingTitul(o);
}
function orderEtrnSummary(o){
  if(typeof orderEtrnLegsSummary==='function'){ const multi=orderEtrnLegsSummary(o); if(multi) return multi; }
  if(!orderEtrnVisible(o)){
    if(orderEtrnEligible(o) && !looksClosedOrder(o)) return { label:'ЭТрН: T1 до выезда · T2 на погрузке', cls:'muted', urgent:false };
    return null;
  }
  if(!o.etrn||(o.etrn.blockedReason&&!o.etrn.externalId)) return { label:'ЭТрН: не создан', cls:'muted', urgent:false };
  const t=o.etrn.tituls||{};
  const allSigned=['t1','t2','t3','t4'].every(k=>t[k]==='signed');
  const tripClosed=typeof looksClosedOrder==='function'&&looksClosedOrder(o);
  const issues=typeof orderLifecycleStatusIssues==='function'?orderLifecycleStatusIssues(o):[];
  if(issues.length) return { label:'ЭТрН: статусы не сходятся', cls:'warn urgent', urgent:true };
  if(allSigned && tripClosed) return { label:'ЭТрН: закрыт ✓', cls:'ok', urgent:false };
  if(allSigned && !tripClosed){
    if(typeof orderAwaitingFinalize==='function'&&orderAwaitingFinalize(o)){
      return { label:'ЭТрН: подписи ✓ · закройте перевозку', cls:'warn', urgent:false };
    }
    return { label:'ЭТрН: подписи ✓ · перевозка открыта', cls:'warn', urgent:false };
  }
  const mine=orderEtrnCarrierPendingTitul(o);
  if(mine==='t2') return { label:'T2 — ваша подпись (приём)', cls:'warn urgent', urgent:true };
  if(mine==='t4') return { label:'T4 — ваша подпись (подтверждение доставки)', cls:'warn urgent', urgent:true };
  if(t.t1==='pending') return { label:'T1 · ждёт ГО (до выезда)', cls:'pending', urgent:false };
  if(t.t2==='pending') return { label:'T2 · перевозчик на погрузке', cls:'pending', urgent:false };
  if(t.t3==='pending') return { label:'T3 · грузополучатель', cls:'pending', urgent:false };
  if(t.t4==='pending') return { label:'T4 · перевозчик на выгрузке', cls:'pending', urgent:false };
  return { label:'ЭТрН · в работе', cls:'pending', urgent:false };
}
function orderEtrnBadgeHtml(o){
  const s=orderEtrnSummary(o);
  if(!s) return '';
  return `<span class="order-etrn-badge ${esc(s.cls)}${s.urgent?' order-etrn-badge--urgent':''}">${esc(s.label)}</span>`;
}
/** Кнопка T2/T4 на карточке заказа (канбан / список). */
function adminOrderEtrnActionHtml(o){
  if(typeof orderEtrnLegsActionHtml==='function'){ const multi=orderEtrnLegsActionHtml(o); if(multi) return multi; }
  if(!orderEtrnVisible(o)||!o.etrn||!orderEtrnWeAreCarrier(o)) return '';
  const t=o.etrn.tituls||{};
  const mine=orderEtrnCarrierPendingTitul(o);
  if(mine==='t2'){
    return `<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--ready" data-etrn-sign-order="${esc(o.id)}" data-etrn-titul="t2" title="Приём груза перевозчиком на погрузке">Подписать T2</button>`;
  }
  if(mine==='t4'){
    return `<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--ready" data-etrn-sign-order="${esc(o.id)}" data-etrn-titul="t4" title="Выдача груза перевозчиком на выгрузке">Подписать T4</button>`;
  }
  if(t.t1==='pending'&&typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)){
    return `<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--wait" disabled title="Ждём подпись грузоотправителя (T1) до выезда">T1 · ждём ГО</button>`;
  }
  if(t.t3==='pending'&&t.t2==='signed'){
    return `<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--wait" disabled title="Ждём подпись грузополучателя (T3)">T3 · ждём ГП</button>`;
  }
  return '';
}
function wireAdminOrderEtrnCardButtons(root){
  (root||document).querySelectorAll('.admin-etrn-card-sign--ready').forEach(b=>{
    if(b.dataset.etrnCardWired) return;
    b.dataset.etrnCardWired='1';
    b.onclick=e=>{
      e.stopPropagation();
      const oid=b.dataset.etrnSignOrder;
      const titul=b.dataset.etrnTitul||'t2';
      const ext=b.dataset.etrnExt||'';
      const done=()=>{
        if(typeof renderAdminDebounced==='function') renderAdminDebounced();
        else if(typeof renderAdmin==='function') renderAdmin();
      };
      if(typeof openEpdTitulSign==='function'){
        Promise.resolve(openEpdTitulSign(oid, titul, typeof epdRoleForTitul==='function'?epdRoleForTitul(titul):'carrier', {etrnExternalId:ext})).then(done).catch(()=>{});
        return;
      }
      if(typeof signEtrnTitul==='function'&&signEtrnTitul(oid, titul, 'admin', ext)) done();
    };
  });
}
function adminEtrnSignPendingCount(orders){
  return (orders||[]).filter(o=>orderEtrnNeedsMySignature(o)).length;
}
function orderEtrnWaitingCustomer(o){
  if(!orderEtrnVisible(o) || !o.etrn) return false;
  if(orderEtrnTitulPending(o,'t1')){
    return typeof orderHasDriverVehicleAssigned==='function'?orderHasDriverVehicleAssigned(o):true;
  }
  // T3 — грузополучатель (часто заказчик в /z)
  if(orderEtrnTitulPending(o,'t3')&&orderEtrnTitulSigned(o,'t2')){
    return o.endOdometer!=null || (typeof orderLeftLoading==='function'&&orderLeftLoading(o));
  }
  return false;
}
function orderEtrnWaitingDriver(o){
  if(!orderEtrnVisible(o) || !o.etrn) return false;
  // Водитель: T2 на погрузке, T4 на выгрузке (не T3)
  if(orderEtrnTitulPending(o,'t2')&&orderEtrnTitulSigned(o,'t1')&&orderEtrnLoadingPhase(o)) return true;
  if(orderEtrnTitulPending(o,'t4')&&orderEtrnTitulSigned(o,'t3')&&o.endOdometer!=null) return true;
  return false;
}
/** Закрытие перевозки — после T4 (выдача перевозчиком), если ЭТрН в заказе. */
function orderEtrnNeedsT4BeforeClose(o){
  if(typeof orderEtrnRequiredForTrip==='function'&&!orderEtrnRequiredForTrip(o)) return false;
  if(!orderEtrnVisible(o) || !o.etrn || !o.etrn.tituls) return false;
  if(typeof orderEtrnLegsNeedUnloadNep==='function'){ const multi=orderEtrnLegsNeedUnloadNep(o); if(multi!==null) return multi; }
  // №129: водитель на выгрузке подтверждает НЭП «груз сдал» (T4 — перевозчик, T3 — грузополучатель, после)
  return !orderEtrnDriverNepAt(o,'unload');
}
function canCloseOrderEtrnMessage(order){
  if(!order || !order.etrn) return null;
  if(typeof orderEtrnRequiredForTrip==='function'&&!orderEtrnRequiredForTrip(order)) return null;
  if(!orderEtrnVisible(order)) return null;
  // №129: T2 — подпись перевозчика (логиста); водитель на выгрузке на неё не влияет — закрытие держит только его «Груз сдал».
  // Порядок T2 → T4 проверяется у логиста (ETRN_SIGN_PREREQ). 28.10 00:31: водитель ждал T2, пока его копия не обновилась.
  if(orderEtrnNeedsT4BeforeClose(order)){
    return `Подтвердите «Груз сдал» (подпись водителя) — затем заказ закроется · №${order.sequentialNumber||'—'}.`;
  }
  return null;
}
function adminEtrnWaitCustomerCount(orders){
  return (orders||[]).filter(o=>orderEtrnWaitingCustomer(o)).length;
}
function adminEtrnWaitDriverCount(orders){
  return (orders||[]).filter(o=>orderEtrnWaitingDriver(o)).length;
}
