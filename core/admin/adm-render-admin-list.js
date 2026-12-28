/* renderAdmin (admin.js → core/admin/adm-render-admin.js): сборка списка заявок и подключение кнопок. Разделение 7.4, пачка 26 — код перенесён без изменений, локальные переменные переданы параметрами. */
function renderAdminListBody(orders){
  const exCount=allOrders().filter(o=>canAdminSeeOrder(o) && matchesOwnerFilter(o) && !o.closedAt && o.onExchange && o.startOdometer==null).length;
  const etrnSignCount=typeof adminEtrnSignPendingCount==='function'
    ? adminEtrnSignPendingCount(allOrders().filter(o=>canAdminSeeOrder(o) && matchesOwnerFilter(o) && !o.cancelledAt && !(o.closedAt && o.cancelReason)))
    : 0;
  if(!state.adminExpandedGroups || typeof state.adminExpandedGroups!=='object') state.adminExpandedGroups={};
  const {groups:allGroups}=buildAdminShiftDayGroups(orders);
  // 28.12: цифры дня — с сервера (GET /days/:date/summary), после ответа перерисовать.
  if(typeof orderDaySummaryPrefetch==='function') orderDaySummaryPrefetch(allGroups.map(g=>g.dayKey), ()=>{ if(typeof renderAdmin==='function') renderAdmin(); });
  const cal=ensureAdminOrdersCal();
  if(state._adminCalPendingExpand){
    const {a,b}=state._adminCalPendingExpand;
    allGroups.forEach(g=>{
      if(g.dayKey && g.dayKey>=a && g.dayKey<=b) state.adminExpandedGroups[g.id]=true;
    });
    state._adminCalPendingExpand=null;
  }
  const groups=adminOrdersFilterGroups(allGroups, cal);
  if(adminParkListUsesCompact()){
    adminParkListApplyDefaultExpandedGroups(groups);
  }else{
    groups.forEach(g=>{
      if(g.openShift && state.adminExpandedGroups[g.id]===undefined) state.adminExpandedGroups[g.id]=true;
    });
  }
  const orderRowHtml=o=>{
    const m=metrics(o);
    const kmDisp=typeof dayTotalForAdmin==='function'?dayTotalForAdmin(o):dayTotal(o);
    const kmHint=typeof dayTotalAdminHint==='function'?dayTotalAdminHint(o):'';
    const kmCell=kmDisp==null&&kmHint?`—`:fmt(kmDisp);
    const kmTitle=kmHint||fmt(kmDisp);
    const cells=[dateTime(o.createdAt), o.vehiclePlate, o.driverName, o.customer||'—', routeText(o), o.dayNumber, fmt(o.emptyKmBefore), fmt(o.loadedKm), fmt(o.emptyKmAfter), kmCell, fmt(o.fuelPricePerLiter), fmt(o.ratePerKmCash), fmt(o.rateWithVat), fmt(o.rateWithoutVat), fmt(o.rateCash), fmt(o.salaryBonus), fmt(m.fuelLitersCalc), fmt(m.costPerKmNoVat), fmt(m.fuelCostCalc), fmt(o.vehicleRent), fmt(m.cushion), fmt(m.netProfit), o.sequentialNumber];
    const cellTitles=[null,null,null,null,null,null,null,null,null,kmTitle,null,null,null,null,null,null,null,null,null,null,null,null,null];
    return `<tr class="group-detail" data-id="${o.id}"><td>${adminOrderPickHtml(o)}</td><td><button type="button" class="open-rates" data-id="${o.id}" style="background:var(--accent);color:#fff;border:0;border-radius:8px;padding:6px 8px;font-weight:700;cursor:pointer">Ставки</button></td>${cells.map((v,i)=>`<td title="${esc(cellTitles[i]!=null?cellTitles[i]:v)}">${esc(v)}</td>`).join('')}</tr>`;
  };
  const head=COLS.map(c=>`<th>${c}</th>`).join('');
  let tableRows='';
  const buildTableRows=!adminParkListCompactActive();
  if(buildTableRows) groups.forEach(g=>{
    const open=!!state.adminExpandedGroups[g.id];
    const t=g.totals;
    const dayFooter=typeof adminGroupDayFooterHtml==='function'?adminGroupDayFooterHtml(g):'';
    const unassigned=adminShiftGroupIsUnassigned(g);
    const rowUi=adminShiftGroupUiState(g);
    const rowKind=unassigned?'Не назначены':(rowUi.cardOpen||g.shiftOpenState==='abandoned'?'Смена':'Итог');
    const sumCells=[
      g.dayLabel,
      g.vehiclePlate,
      g.driverName,
      `${t.count} зак.`,
      `${rowKind} · ЗП ${fmt(t.pay)} ₽`,
      t.count,
      fmt(t.emptyKmBefore),
      fmt(t.loadedKm),
      fmt(t.emptyKmAfter),
      fmt(t.km),
      fmt(t.fuelPriceAvg),
      fmt(t.ratePerKmCashAvg),
      fmt(t.rateWithVat),
      fmt(t.rateWithoutVat),
      fmt(t.revenue),
      fmt(t.bonus),
      fmt(t.fuelLiters),
      fmt(t.costPerKmNoVatAvg),
      fmt(t.fuel),
      fmt(t.rent),
      fmt(t.cushion),
      fmt(t.profit),
      t.count
    ];
    tableRows+=`<tr class="group-total" data-group="${esc(g.id)}" title="Нажмите, чтобы ${open?'свернуть':'развернуть'} заказы">
      <td></td>
      <td><span class="tog">${open?'▼':'▶'}</span> ${rowKind}${dayFooter?`<br><span class="day-pay">${esc(dayFooter)}</span>`:''}</td>
      ${sumCells.map(v=>`<td title="${esc(v)}">${esc(v)}</td>`).join('')}
    </tr>`;
    if(open) tableRows+=g.orders.map(orderRowHtml).join('');
  });
  const groupCards=groups.map(adminGroupCardHtml).join('');
  const filtOrders=groups.flatMap(g=>g.orders);
  const periodTot=sumOrderMoney(filtOrders);
  const periodLabel=adminOrdersPeriodLabel(cal);
  const headHint=`Сводка: ${esc(periodLabel)}. Группы по дню — нажмите карточку.`;
  const calHtml=adminOrdersCalHtml(allGroups);
  const calDayPanel=cal.from?adminCalDayBookingsPanelHtml(cal.from, orders):'';
  const filtersHtml=adminOrdersFiltersHtml(allGroups);
  const statsHtml=`<div class="orders-board-head">
    <p class="cat-panel-hint">${headHint}${exCount?` На бирже: <strong>${exCount}</strong>.`:''}${etrnSignCount?` ЭТрН · ваша подпись: <strong>${etrnSignCount}</strong>.`:''}</p>
    ${adminOrdersBulkBarHtml()}
    <div class="board-metrics">
      <div class="m"><span>Заказы</span><b>${periodTot.count}</b></div>
      <div class="m"><span>Выручка</span><b>${fmt(periodTot.revenue)} ₽</b></div>
      <div class="m"><span>ЗП</span><b>${fmt(periodTot.pay)} ₽</b></div>
      ${etrnSignCount?`<div class="m"><span>ЭТрН T2</span><b class="warn">${etrnSignCount}</b></div>`:''}
    </div>
  </div>`;
  const emptyMsg=(cal.driver||cal.plate)?'Нет заявок по фильтру водителя/ТС'
    :(allGroups.length && !groups.length)
      ? `Нет заявок за ${esc(adminOrdersPeriodLabel(cal))}. Заказы есть за другие даты — нажмите «Сбросить» или выберите август в календаре.`
      : 'Нет заявок за выбранные дни';
  const tableHtml=buildTableRows
    ? `<div class="hint admin-desktop-only" style="padding:0 16px">Таблица — те же группы.</div>
    <div class="table-wrap admin-desktop-only" style="padding:8px 0 24px"><table class="admin"><thead><tr><th></th><th></th>${head}</tr></thead><tbody>${tableRows||'<tr><td colspan="25">Нет строк</td></tr>'}</tbody></table></div>`
    : '';
  const listBody=groups.length
    ? `<div class="admin-cards">${groupCards}</div>${tableHtml}`
    : `<div class="empty">${emptyMsg}</div>`;
  const autoCloseStrip=typeof renderAdminAutoClosedNightBlock==='function'?renderAdminAutoClosedNightBlock():'';
  $('admin-list').innerHTML=`
    ${calHtml}
    ${calDayPanel}
    ${filtersHtml}
    ${statsHtml}
    ${autoCloseStrip}
    ${listBody}`;
  return filtOrders;
}
function renderAdminListWire(filtOrders){
  if(typeof adminDayPaymentsPrefetch==='function') adminDayPaymentsPrefetch();
  wireAdminAutoClosedShiftOdo();
  syncAdminParkListChrome();
  wireAdminOrdersCalControls();
  const drvSel=$('admin-cal-driver');
  const plateSel=$('admin-cal-plate');
  const filtReset=$('admin-cal-filters-reset');
  if(drvSel) drvSel.onchange=()=>{ const c=ensureAdminOrdersCal(); c.driver=drvSel.value||''; renderAdmin(); };
  if(plateSel) plateSel.onchange=()=>{ const c=ensureAdminOrdersCal(); c.plate=plateSel.value||''; renderAdmin(); };
  if(filtReset) filtReset.onclick=()=>{ const c=ensureAdminOrdersCal(); c.driver=''; c.plate=''; renderAdmin(); };
  const toggleGroup=id=>{
    state.adminExpandedGroups[id]=!state.adminExpandedGroups[id];
    renderAdmin();
  };
  document.querySelectorAll('#admin-list tr.group-total[data-group]').forEach(tr=>{
    tr.onclick=e=>{ e.stopPropagation(); toggleGroup(tr.dataset.group); };
  });
  document.querySelectorAll('#admin-list [data-group-card]').forEach(card=>{
    card.onclick=e=>{
      if(e.target.closest('button,a,input,select,textarea,.park-list-more')) return;
      toggleGroup(card.dataset.groupCard);
    };
  });
  document.querySelectorAll('#admin-list .park-list-more[data-group-more]').forEach(btn=>{
    btn.onclick=e=>{
      e.stopPropagation();
      const id=btn.dataset.groupMore;
      if(!id) return;
      const lim=ensureAdminGroupOrderLimits();
      const cur=lim[id]!=null?lim[id]:ADMIN_PARK_LIST_ORDERS_CHUNK;
      lim[id]=cur+ADMIN_PARK_LIST_ORDERS_CHUNK;
      renderAdmin();
    };
  });
  document.querySelectorAll('#admin-list tr[data-id]').forEach(tr=>tr.onclick=e=>{
    if(e.target.closest('.order-pick,input')) return;
    openDetail(tr.dataset.id);
  });
  wireAdminOrderListActions(filtOrders);
  wireAdminOrderDeleteUi(filtOrders);
  updateAdminOrderPickUi();
  finishAdminNavPerf();
}
