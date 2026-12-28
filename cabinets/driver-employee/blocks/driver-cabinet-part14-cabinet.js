/* АРМАДА driver-cabinet — главный экран кабинета водителя (showCabinet, hideDriverPanels). Фаза 7.4: деление driver-cabinet-part14.js, перенос без изменений. */
function showCabinet(){
  openDriverPanel('cabinet-panel','btn-cabinet');
  const mine=typeof driverPortalOrders==='function'?driverPortalOrders():allOrders().filter(o=>orderBelongsToDriver(o));
  const paid=mine.filter(o=>effectivePay(o)!=null).sort((a,b)=>new Date(payDate(b))-new Date(payDate(a)));
  const pending=mine.filter(o=>looksClosedOrder(o) && effectivePay(o)==null).sort((a,b)=>new Date(payDate(b))-new Date(payDate(a)));
  const total=paid.reduce((s,o)=>s+(effectivePay(o)||0),0);
  const firm=typeof driverSessionCompanyLabel==='function'?driverSessionCompanyLabel(DRIVER_COMPANY_ID, DRIVER)
    :(DRIVER_COMPANY_ID?((findCompanyById(DRIVER_COMPANY_ID)||{}).name||''):'');
  const phone=formatPhone(driverPhone(DRIVER, DRIVER_COMPANY_ID)||'')||'—';
  const plate=driverProfilePlate();
  const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID);
  const passport=formatPassportText(rec);
  const passportIssued=formatPassportIssuedText(rec);
  const license=rec&&rec.licenseNo?String(rec.licenseNo).trim():'';
  const licenseIssued=rec&&rec.licenseIssuedAt?String(rec.licenseIssuedAt).trim():'';
  const shiftsN=(state.shifts||[]).filter(s=>typeof shiftBelongsToDriver==='function'&&shiftBelongsToDriver(s)).length;
  const ordersN=mine.length;
  const closedN=mine.filter(o=>looksClosedOrder(o)).length;
  let html='';
  if(typeof epdSignCardHtml==='function'){
    html+=epdSignCardHtml('driver');
  }
  const etrnBlock=typeof driverEtrnBannerHtml==='function'?driverEtrnBannerHtml():'';
  if(etrnBlock){
    html+=`<div class="drv-section-label">ЭТрН</div><div class="driver-etrn-profile-block">${etrnBlock}</div>`;
  }
  html+=`<div class="drv-earn">
    <span class="lbl">Профиль водителя</span>
    <span class="val" style="font-size:1.25rem">${esc(DRIVER||'—')}</span>
    <span class="sub">${esc(firm||'Водитель')}</span>
  </div>`;
  html+=`<div class="drv-profile-rows">
    <div class="drv-profile-row"><span>Телефон</span><b>${esc(phone)}</b></div>
    <div class="drv-profile-row"><span>Фирма</span><b>${esc(firm||'—')}</b></div>
    <div class="drv-profile-row"><span>Авто</span><b>${esc(plate)}</b></div>
    ${passport?`<div class="drv-profile-row"><span>Паспорт</span><b>${esc(passport)}${passportIssued?`<br><small style="font-weight:500;color:var(--muted)">${esc(passportIssued)}</small>`:''}</b></div>`:''}
    ${license?`<div class="drv-profile-row"><span>ВУ</span><b>${esc(license)}${licenseIssued?`<br><small style="font-weight:500;color:var(--muted)">выдано ${esc(licenseIssued)}</small>`:''}</b></div>`:''}
    ${!passport&&!license?`<div class="hint" style="margin:8px 0">Паспорт и ВУ заполняет диспетчер в справочнике.</div>`:''}
  </div>`;
  if(rec&&typeof driverDocExpiryItems==='function'&&typeof docExpiryListHtml==='function'){
    const cfg=typeof docExpiryConfigForCurrentSpace==='function'?docExpiryConfigForCurrentSpace():{warnDays:30,urgentDays:7};
    const drvItems=driverDocExpiryItems(rec, cfg);
    const veh=typeof vehicleForDriver==='function'?vehicleForDriver(rec):null;
    const vehItems=veh&&typeof vehicleDocExpiryItems==='function'?vehicleDocExpiryItems(veh, cfg):[];
    const allItems=drvItems.concat(vehItems);
    if(allItems.some(it=>it.iso)){
      html+=`<div class="drv-section-label">Сроки документов</div>`;
      html+=docExpiryListHtml(allItems, {emptyHint:''});
      html+=`<p class="hint" style="margin-top:6px">Если срок близко или прошёл — обновите документы и сообщите диспетчеру.</p>`;
    }
  }
  const docGallery=typeof driverDocPhotoGalleryHtml==='function'?driverDocPhotoGalleryHtml(rec):'';
  if(docGallery){
    html+=`<div class="drv-section-label">Снимки документов</div>${docGallery}`;
  }
  if(typeof driverPayrollCardHtml==='function') html+=driverPayrollCardHtml(rec); // ЗП за полмесяца (модуль payroll, 18.11)
  html+=`<div class="drv-profile-stats">
    <div class="m"><span>Смен</span><b>${shiftsN}</b></div>
    <div class="m"><span>Заказов</span><b>${ordersN}</b></div>
    <div class="m"><span>Начислено</span><b class="accent">${esc(fmt(total))} ₽</b></div>
    <div class="m"><span>Ждут расчёта</span><b>${pending.length}</b></div>
  </div>`;
  if(closedN<ordersN){
    html+=`<div class="hint" style="margin-top:4px">Закрыто: ${closedN} · в работе или назначено: ${ordersN-closedN}</div>`;
  }
  if(!paid.length && !pending.length){
    html+=`<div class="empty">После закрытия заказа и расчёта администратором суммы появятся здесь.</div>`;
  } else {
    if(paid.length){
      html+=`<div class="drv-section-label">Начисления</div>`;
      html+=paid.slice(0,20).map(o=>`<div class="drv-pay-row">
        <div>
          <div class="name">№${o.sequentialNumber}${esc(orderDayLabelSuffix(o.dayNumber))}</div>
          <div class="meta">${esc(dayOnly(payDate(o)))} · ${esc(o.vehiclePlate||'—')}<br>${esc(routeText(o))}</div>
        </div>
        <div class="amt">${fmt(effectivePay(o))} ₽</div>
      </div>`).join('');
    }
    if(pending.length){
      html+=`<div class="drv-section-label">Ожидают расчёта</div>`;
      html+=pending.slice(0,12).map(o=>`<div class="drv-pay-row">
        <div>
          <div class="name">№${o.sequentialNumber}${esc(orderDayLabelSuffix(o.dayNumber))}</div>
          <div class="meta">${esc(dayOnly(payDate(o)))} · ЗП ещё не начислена</div>
        </div>
        <div class="amt" style="color:var(--muted);font-weight:600">—</div>
      </div>`).join('');
    }
  }
  html+=`<div class="drv-section-label">Офлайн</div>
    <div class="hint" style="margin-top:2px">Черновик смены сохраняется на телефоне. При появлении сети уходит на сервер. Напоминания Выехал / Прибыл — баннером в приложении.</div>`;
  if(driverNotifySupported()){
    if(driverNotifyActive()){
      html+=`<button type="button" class="secondary" id="profile-notify-off" style="margin-top:6px">Выключить системные уведомления</button>`;
    } else {
      html+=`<button type="button" class="secondary" id="profile-notify-on" style="margin-top:6px">Системные уведомления</button>`;
    }
  }
  html+=`<div class="drv-section-label">Аккаунт</div>
    <button type="button" class="secondary" id="profile-exit" style="margin-top:4px">Выход</button>
    ${typeof ArmadaCacheResetUI!=='undefined'&&typeof ArmadaCacheResetUI.buttonHtml==='function'?ArmadaCacheResetUI.buttonHtml():''}
    <div class="drv-section-label" style="margin-top:14px">Помощь</div>
    <button type="button" class="secondary" id="profile-help-tour" style="margin-top:4px">Пройти обучение заново</button>
    <a href="help.html?role=driver" class="hint" style="display:block;margin-top:6px" target="_blank" rel="noopener">Полная инструкция</a>
    <div class="drv-section-label" style="margin-top:14px">О приложении</div>
    <div class="hint" style="margin-top:4px">АРМАДА · учёт перевозок<br>Сборка ${esc(APP_BUILD)}</div>`;
  $('cabinet-list').innerHTML=html;
  if(typeof wireDriverPayrollCard==='function') wireDriverPayrollCard();
  if(typeof wireEpdSignCard==='function') wireEpdSignCard($('cabinet-list'));
  if(typeof wireDriverEtrnBannerButtons==='function') wireDriverEtrnBannerButtons($('cabinet-list'));
  const ex=$('profile-exit');
  if(ex) ex.onclick=()=>leaveDriverMode();
  if(typeof ArmadaCacheResetUI!=='undefined'&&typeof ArmadaCacheResetUI.wireButtons==='function') ArmadaCacheResetUI.wireButtons($('cabinet-list'));
  const nOn=$('profile-notify-on');
  if(nOn) nOn.onclick=async()=>{ await enableDriverNotifications(); showCabinet(); };
  const nOff=$('profile-notify-off');
  if(nOff) nOff.onclick=()=>{ setDriverNotifyWanted(false); showCabinet(); };
  const helpTour=$('profile-help-tour');
  if(helpTour) helpTour.onclick=()=>{ if(window.ArmadaOnboarding) ArmadaOnboarding.replay('driver'); };
}
function hideDriverPanels(){
  ['cabinet-panel','orders-panel','shifts-panel','eto-panel'].forEach(id=>{
    const el=$(id); if(el) el.classList.remove('show');
  });
  setDriverNav('btn-home');
  syncDriverMainVisibility();
}
