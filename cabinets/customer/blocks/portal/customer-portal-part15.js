/* АРМАДА customer-portal — блок 15 */
function wireCustomerPortal(){
  $('cust-login-ok')&&($('cust-login-ok').onclick=loginCustomer);
  $('cust-login-pin')&&($('cust-login-pin').onkeydown=e=>{ if(e.key==='Enter') loginCustomer(); });
  $('cust-portal-back')&&($('cust-portal-back').onclick=logoutCustomer);
  const portalShell=$('customer-portal');
  if(portalShell&&!portalShell.dataset.invoiceDelegated){
    portalShell.dataset.invoiceDelegated='1';
    portalShell.addEventListener('click', e=>{
      const btn=e.target.closest('.cust-invoice-link');
      if(!btn||!portalShell.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      customerOpenInvoiceFromEl(btn);
    });
  }
  const portalTabs=$('cust-portal-tabs');
  if(portalTabs&&!portalTabs.dataset.wired){
    portalTabs.dataset.wired='1';
    portalTabs.querySelectorAll('[data-cust-tab]').forEach(btn=>{
      btn.onclick=()=>setCustomerPortalTab(btn.getAttribute('data-cust-tab'));
    });
  }
  $('cust-notify-toggle')&&($('cust-notify-toggle').onclick=()=>enableCustomerNotifications());
  $('cust-submit')&&($('cust-submit').onclick=submitCustomerOrder);
  if(typeof wireCustomerPricingModeUi==='function') wireCustomerPricingModeUi();
  let routeTimer=null;
  window.customerRouteBump=()=>{
    clearTimeout(routeTimer);
    routeTimer=setTimeout(()=>refreshCustomerRouteKm(), 700);
  };
  ['cust-load','cust-unload'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.oninput=customerRouteBump;
    el.onblur=()=>refreshCustomerRouteKm();
  });
  wireCustomerAddressFields();
  ['cust-weight-value','cust-trip-price','cust-price','cust-req-l','cust-req-w','cust-req-h','cust-cargo-places','cust-cargo-volume','cust-load-note','cust-unload-note'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.oninput=()=>{
      if(id==='cust-price') el.dataset.auto='0';
      if(id==='cust-req-l'||id==='cust-req-w'||id==='cust-req-h') syncCustomerCargoVolume(false);
      if(id==='cust-cargo-volume') el.dataset.manual='1';
      syncCustomerPayloadTons();
      updateCustomerPricePreview();
      if(id==='cust-weight-value'||id==='cust-req-l'||id==='cust-req-w'||id==='cust-req-h') paintCustomerFleetOptions();
    };
  });
  const volEl=$('cust-cargo-volume');
  if(volEl) volEl.onchange=()=>{ if(volEl.value) volEl.dataset.manual='1'; updateCustomerPricePreview(); };
  const tempToggle=$('cust-cargo-temp');
  if(tempToggle) tempToggle.onchange=()=>{ syncCustomerTempField(); updateCustomerPricePreview(); };
  ['cust-cargo-temp-from','cust-cargo-temp-to'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.oninput=()=>{ updateCustomerPricePreview(); };
  });
  const fragileEl=$('cust-cargo-fragile');
  if(fragileEl) fragileEl.onchange=()=>{ updateCustomerPricePreview(); };
  const packEl=$('cust-cargo-packaging');
  if(packEl) packEl.onchange=()=>{ syncCustomerCargoKind(); updateCustomerPricePreview(); };
  const weightUnit=$('cust-weight-unit');
  if(weightUnit) weightUnit.onchange=()=>{ syncCustomerPayloadTons(); updateCustomerPricePreview(); paintCustomerFleetOptions(); };
  const cargoInp=$('cust-cargo-text');
  if(cargoInp) cargoInp.oninput=()=>{ syncCustomerCargoKind(); updateCustomerPricePreview(); paintCustomerFleetOptions(); };
  const fulfillEl=$('cust-fulfillment');
  if(fulfillEl) fulfillEl.onchange=()=>{ updateCustomerPricePreview(); paintCustomerFleetOptions(); };
  const unloadPhoneSame=$('cust-unload-phone-same');
  const loadPhoneEl=$('cust-loading-contact-phone');
  if(unloadPhoneSame){
    unloadPhoneSame.onchange=()=>{ syncCustomerUnloadPhoneFromLoad(); scheduleCustomerOrderDraftSave(); };
    syncCustomerUnloadPhoneFromLoad();
  }
  if(loadPhoneEl){
    loadPhoneEl.oninput=()=>{
      if(unloadPhoneSame&&unloadPhoneSame.checked) syncCustomerUnloadPhoneFromLoad();
      scheduleCustomerOrderDraftSave();
    };
  }
  if(typeof wireVehicleAtHint==='function') wireVehicleAtHint('cust', ()=>{
    if(customerDateCalEnabled()) paintCustomerVehicleDateCal();
    paintCustomerFleetOptions();
  });
  wireCustomerTimePresets();
  const calToggle=$('cust-vehicle-date-cal-toggle');
  if(calToggle) calToggle.onchange=()=>syncCustomerVehicleDateCalVisibility();
  wireCustomerVehicleTypes();
  wireCustomerVtypeSearch();
  wireCustomerFormChecklist();
  wireCustomerOrderMode();
  const chatRepeatBtn=$('cust-chat-repeat-last');
  if(chatRepeatBtn && !chatRepeatBtn.dataset.wired){
    chatRepeatBtn.dataset.wired='1';
    chatRepeatBtn.onclick=async ()=>{
      await customerRepeatLastClosedOrder({ stayChat:true });
    };
  }
  syncCustomerShipperFields();
  const shipSameEl=$('cust-shipper-same');
  if(shipSameEl && !shipSameEl.dataset.wired){
    shipSameEl.dataset.wired='1';
    shipSameEl.onchange=()=>{ syncCustomerShipperFields(); scheduleCustomerOrderDraftSave(); };
  }
  ['cust-shipper-name','cust-shipper-phone','cust-shipper-inn'].forEach(id=>{
    const el=$(id);
    if(el) el.oninput=()=>scheduleCustomerOrderDraftSave();
  });
  syncCustomerVehicleDateCalVisibility();
  syncCustomerTempField();
  const restoreBtn=$('cust-draft-restore');
  if(restoreBtn && !restoreBtn.dataset.wired){
    restoreBtn.dataset.wired='1';
    restoreBtn.onclick=()=>{
      const draft=loadCustomerOrderDraftRaw();
      if(draft) applyCustomerOrderDraft(draft);
    };
  }
  const discardBtn=$('cust-draft-discard');
  if(discardBtn && !discardBtn.dataset.wired){
    discardBtn.dataset.wired='1';
    discardBtn.onclick=()=>{
      discardCustomerOrderDraft();
    };
  }
  const orderForm=$('cust-order-form');
  if(orderForm&&!orderForm.dataset.checklistLive){
    orderForm.dataset.checklistLive='1';
    orderForm.addEventListener('input', ()=>{
      paintCustomerFormChecklist();
      scheduleCustomerOrderDraftSave();
    });
    orderForm.addEventListener('change', ()=>{
      paintCustomerFormChecklist();
      scheduleCustomerOrderDraftSave();
    });
  }
  wireCustomerCabinetChrome();
}

/* ===== 17.12: единый каркас /z (Вариант 1) — сайдбар/топбар, сводки, связанные разделы ===== */
function custUiPlural(n, one, few, many){
  const k=Math.abs(+n||0)%100, k1=k%10;
  if(k>10&&k<20) return many;
  if(k1===1) return one;
  if(k1>=2&&k1<=4) return few;
  return many;
}
function custUiShortPerson(name){
  const p=String(name||'').trim().split(/\s+/).filter(Boolean);
  if(!p.length) return '';
  if(p.length===1) return p[0];
  return p[0]+' '+p.slice(1).map(x=>x[0]?x[0]+'.':'').join('');
}
function custUiBookingDayKey(o){
  if(!o||o.cancelledAt) return '';
  let k=typeof confirmedBookingDayKey==='function'?confirmedBookingDayKey(o):'';
  if(!k&&o.vehicleAt&&typeof dayKeyFromIso==='function'){
    const assigned=(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o))
      ||(typeof orderHasEffectiveAssignment==='function'&&orderHasEffectiveAssignment(o))
      ||(typeof looksClosedOrder==='function'&&looksClosedOrder(o))
      ||(o.driverName&&o.vehiclePlate&&!(typeof waitingLogistDriver==='function'&&waitingLogistDriver(o.driverName)));
    if(assigned) k=dayKeyFromIso(o.vehicleAt);
  }
  return k;
}
function syncCustomerCabinetExtras(){
  const portal=$('customer-portal');
  if(!portal) return;
  const co=typeof resolveCustomerPortalCompany==='function'?resolveCustomerPortalCompany()
    :(typeof currentCustomer!=='undefined'&&currentCustomer&&typeof findCompanyById==='function'?findCompanyById(currentCustomer.companyId):null);
  const carrier=typeof customerCarrierForForm==='function'?customerCarrierForForm():null;
  const orders=typeof customerOrders==='function'?customerOrders():[];
  const setT=(id,t)=>{ const el=$(id); if(el&&t!=null) el.textContent=String(t); };

  // Организация в шапке/сайдбаре
  const orgName=(co&&co.name)||'Заказчик';
  portal.querySelectorAll('.cust-eyebrow-org').forEach(el=>{ el.textContent=orgName; });
  setT('cust-side-firm', orgName);
  const phoneEl=$('cust-side-phone');
  if(phoneEl){
    const raw=(typeof currentCustomer!=='undefined'&&currentCustomer&&currentCustomer.phone)||'';
    const f=raw&&typeof formatPhone==='function'?formatPhone(raw):raw;
    const pretty=String(f||'').replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/,'+7 $1 $2-$3-$4');
    phoneEl.textContent='Заказчик'+(pretty?' · '+pretty:'');
  }

  // Счётчики
  const docsCount=typeof customerDocsTabBadgeCount==='function'?customerDocsTabBadgeCount():0;
  const cpCount=Array.isArray(co&&co.counterparties)?co.counterparties.length:0;
  const total=orders.length;
  const closed=orders.filter(o=>o&&!o.cancelledAt&&typeof looksClosedOrder==='function'&&looksClosedOrder(o)).length;
  const cancelled=orders.filter(o=>o&&o.cancelledAt).length;
  const inWork=Math.max(0,total-closed-cancelled);
  const nums=orders.map(o=>o&&o.sequentialNumber).filter(n=>n!=null&&n!=='');
  let ordersSub='заявок пока нет';
  if(total){
    const parts=[];
    if(nums.length) parts.push('№ '+nums.join(' и № '));
    if(cancelled){
      // 17.12: отменённые (напр. №1) не считаем активными и не пишем «обе закрыты»
      parts.push(`закрыто ${closed}`);
      if(cancelled) parts.push(`отменено ${cancelled}`);
      if(inWork) parts.push(`в работе ${inWork}`);
    }else if(inWork){
      parts.push(`в работе ${inWork}`);
    }else{
      parts.push(total===1?'закрыта':(total===2?'обе закрыты':'все закрыты'));
    }
    ordersSub=parts.join(' · ');
  }
  const docsSub=docsCount?`${docsCount} ${custUiPlural(docsCount,'документ','документа','документов')} ${docsCount===1?'требует':'требуют'} внимания`:'документы в порядке';
  const cpSub=cpCount?`${cpCount} ${custUiPlural(cpCount,'контрагент','контрагента','контрагентов')} · сверены с ФНС`:'справочник пуст';
  const rel={
    orders:{sub:ordersSub,cnt:total},
    counterparties:{sub:cpSub,cnt:cpCount},
    docs:{sub:docsSub,cnt:docsCount},
    new:{sub:'Адреса и контакты подставятся из прошлой заявки',cnt:0},
    profile:{sub:'Почта для восстановления PIN',cnt:0}
  };
  portal.querySelectorAll('.cust-link-row[data-cust-goto]').forEach(row=>{
    const info=rel[row.getAttribute('data-cust-goto')];
    if(!info) return;
    const d=row.querySelector('.d'); if(d) d.textContent=info.sub;
    const c=row.querySelector('.cust-link-cnt');
    if(c){ if(info.cnt>0){ c.hidden=false; c.textContent=info.cnt>99?'99+':String(info.cnt); } else { c.hidden=true; c.textContent=''; } }
  });

  // Сводка «Мои заявки»
  if($('cust-orders-sum-total')){
    setT('cust-orders-sum-total', total);
    const totalLblSuffix=(closed===total&&total)?(' · '+(total===1?'закрыта':'обе закрыты')):(cancelled?(' · отменено '+cancelled):'');
    setT('cust-orders-sum-total-lbl', `${custUiPlural(total,'заявка','заявки','заявок')}${totalLblSuffix}`);
    setT('cust-orders-sum-closed', closed);
    setT('cust-orders-sum-work', inWork);
    const carName=(carrier&&carrier.name)||(orders[0]&&orders[0].ownCompanyName)||'—';
    setT('cust-orders-sum-carrier', carName);
    const drvOrder=orders.find(o=>!o.cancelledAt&&o.driverName&&o.vehiclePlate&&!(typeof waitingLogistDriver==='function'&&waitingLogistDriver(o.driverName)));
    let drvName=drvOrder?drvOrder.driverName:'';
    let plate=drvOrder?drvOrder.vehiclePlate:'';
    if(drvOrder&&drvOrder.customerDriverDocsConfirm&&drvOrder.customerDriverDocsConfirm.text){
      const tx=drvOrder.customerDriverDocsConfirm.text;
      if(tx.driverName&&!drvName) drvName=tx.driverName;
      if(tx.plate&&!plate) plate=tx.plate;
    }
    setT('cust-orders-sum-driver', drvName?custUiShortPerson(drvName):'—');
    setT('cust-orders-sum-plate', plate||'—');
    const banner=$('cust-orders-sum-banner');
    if(banner){
      const sp=banner.querySelector('span');
      let bt='Заявок пока нет.';
      if(total){
        if(inWork===0){
          if(cancelled) bt=`Закрыто ${closed}${cancelled?` · отменено ${cancelled}`:''}${drvName?' — водитель и ТС назначены':''}.`;
          else bt=`Все заявки закрыты${drvName?' — водитель и ТС назначены, снимки документов подтверждены':''}.`;
        }else bt=`В работе ${inWork} · закрыто ${closed}${cancelled?` · отменено ${cancelled}`:''}.`;
      }
      if(sp) sp.textContent=bt;
      banner.classList.toggle('is-ok', total>0&&inWork===0);
    }
  }

  // Сводка «Бух доки»
  if($('cust-docs-sum-attn')){
    // 17.12: в панели «Требует внимания» может быть 2 строки (договор + КЭП), а бейдж в сайдбаре — 1;
    // сводку и верхний чип считаем по фактическим строкам панели (как в макете: бейдж 1, «Требует внимания · 2»).
    const alertRows=document.querySelectorAll('#cust-docs-alerts .cust-alert-row').length;
    const attnView=alertRows||docsCount;
    setT('cust-docs-sum-attn', attnView);
    const cSt=co&&typeof customerFrameworkContractStatus==='function'?customerFrameworkContractStatus(co):'none';
    setT('cust-docs-sum-contract', cSt==='signed'?'подписан':(cSt==='pending'?'не подписан':'не оформлен'));
    let kepTxt='—';
    if(typeof epdSignNeedsAttention==='function'){
      const ctx=typeof epdSignContextForRole==='function'?epdSignContextForRole('customer'):null;
      const needs=epdSignNeedsAttention('customer', ctx&&ctx.entityId);
      kepTxt=needs?'не выпущена':'активна';
    }
    setT('cust-docs-sum-kep', kepTxt);
    let invN=0;
    if(typeof customerInvoicesForPortal==='function'&&typeof currentCustomer!=='undefined'&&currentCustomer){
      try{ invN=customerInvoicesForPortal(currentCustomer.companyId).length; }catch(_){ invN=0; }
    }
    setT('cust-docs-sum-invoices', invN?`${invN} ${custUiPlural(invN,'счёт','счёта','счетов')}`:'—');
    setT('cust-docs-sum-orders', total?(cancelled?`${total} · закрыто ${closed}${cancelled?` · отменено ${cancelled}`:''}`:`${total} · ${inWork?`в работе ${inWork}`:'закрыты'}`):'—');
    const attnChip=$('cust-docs-attn-chip');
    if(attnChip) attnChip.hidden=!attnView;
    setT('cust-docs-attn-chip-n', attnView);
  }

  // Календарь броней
  if($('cust-cal-bookings')){
    const now=new Date();
    const calY=typeof customerCal!=='undefined'&&customerCal&&customerCal.year?customerCal.year:now.getFullYear();
    const calM=typeof customerCal!=='undefined'&&customerCal&&typeof customerCal.month==='number'?customerCal.month:now.getMonth();
    const prefix=`${calY}-${String(calM+1).padStart(2,'0')}`;
    const monthNames=['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'];
    const monthShort=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
    setT('cust-cal-aside-title', `Брони в ${monthNames[calM]}`);
    const keys=new Set();
    orders.forEach(o=>{ const k=custUiBookingDayKey(o); if(k&&k.startsWith(prefix)) keys.add(k); });
    const bookings=orders.filter(o=>{ const k=custUiBookingDayKey(o); return k&&k.startsWith(prefix); })
      .sort((a,b)=>String(a.vehicleAt||'').localeCompare(String(b.vehicleAt||'')));
    setT('cust-cal-count', `${keys.size} ${custUiPlural(keys.size,'бронь','брони','броней')}`);
    setT('cust-cal-today', `${String(now.getDate()).padStart(2,'0')}.${String(now.getMonth()+1).padStart(2,'0')}.${now.getFullYear()}`);
    const host=$('cust-cal-bookings');
    if(host){
      host.innerHTML=bookings.length?bookings.map(o=>{
        const d=o.vehicleAt?new Date(o.vehicleAt):null;
        const ok=!!d&&!Number.isNaN(d.getTime());
        const dd=ok?String(d.getDate()).padStart(2,'0'):'—';
        const mm=ok?monthShort[d.getMonth()]:'';
        const hh=ok?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):'';
        const body=(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0]&&typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(o.vehicleTypeIds[0]):'')
          ||(o.reqBodyType&&typeof bodyTypeLabel==='function'?bodyTypeLabel(o.reqBodyType):'');
        const plate=o.vehiclePlate||o.bookedPlate||'';
        const drv=o.driverName&&!(typeof waitingLogistDriver==='function'&&waitingLogistDriver(o.driverName))?custUiShortPerson(o.driverName):'';
        const line=[body,plate,drv].filter(Boolean).join(' · ')||'—';
        return `<div class="cust-cal-booking">
          <div class="cust-cal-date"><b>${esc(dd)}</b><span>${esc(mm)}</span></div>
          <div class="cust-cal-booking-txt"><div class="t">Заявка № ${esc(o.sequentialNumber||'—')}${hh?` · ${esc(hh)}`:''}</div><div class="d">${esc(line)}</div></div>
        </div>`;
      }).join(''):'<div class="cust-empty-line">В этом месяце подтверждённых броней нет.</div>';
    }
  }
}

function wireCustomerCabinetChrome(){
  const side=$('cust-side');
  const bd=$('cust-side-backdrop');
  const tog=$('cust-menu-toggle');
  const setOpen=(on)=>{
    if(!side) return;
    side.classList.toggle('open', !!on);
    if(bd) bd.hidden=!on;
    if(tog) tog.setAttribute('aria-expanded', on?'true':'false');
  };
  if(tog&&!tog.dataset.wired){ tog.dataset.wired='1'; tog.onclick=()=>setOpen(!side.classList.contains('open')); }
  if(bd&&!bd.dataset.wired){ bd.dataset.wired='1'; bd.onclick=()=>setOpen(false); }
  document.querySelectorAll('#cust-portal-tabs [data-cust-tab]').forEach(btn=>{
    if(btn.dataset.sideClose) return;
    btn.dataset.sideClose='1';
    btn.addEventListener('click',()=>setOpen(false));
  });
  if(!document.documentElement.dataset.custSideEsc){
    document.documentElement.dataset.custSideEsc='1';
    document.addEventListener('keydown',(e)=>{ if(e.key==='Escape'){ const s=$('cust-side'); if(s&&s.classList.contains('open')) setOpen(false); } });
  }
  const ts=$('cust-topbar-submit');
  if(ts&&!ts.dataset.wired){ ts.dataset.wired='1'; ts.onclick=()=>{ const b=$('cust-submit'); if(b) b.click(); }; }
  const tn=$('cust-topbar-new');
  if(tn&&!tn.dataset.wired){ tn.dataset.wired='1'; tn.onclick=()=>setCustomerPortalTab('new'); }
  const portal=$('customer-portal');
  if(portal&&!portal.dataset.cabLinksWired){
    portal.dataset.cabLinksWired='1';
    portal.addEventListener('click',(e)=>{
      const b=e.target&&e.target.closest?e.target.closest('[data-cust-goto]'):null;
      if(!b||!portal.contains(b)) return;
      const to=b.getAttribute('data-cust-goto');
      if(to&&typeof setCustomerPortalTab==='function'){ e.preventDefault(); setCustomerPortalTab(to); setOpen(false); }
    });
  }
  setOpen(false);
}

wireCustomerPortal();
globalThis.renderCustomerDocsAlerts=renderCustomerDocsAlerts;
