/* Вторая половина cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ logist-shift-day-groups.js. */
/** Группа без записи смены: заказы ещё без водителя/ТС (заглушка «Диспетчер» и т.п.). */
function adminShiftGroupIsUnassigned(g){
  if(!g||g.shift) return false;
  if(typeof waitingLogistDriver==='function'&&!waitingLogistDriver(g.driverName)) return false;
  const list=g.orders||[];
  if(!list.length) return false;
  return list.every(o=>{
    if(typeof orderHasEffectiveAssignment==='function'&&orderHasEffectiveAssignment(o)) return false;
    if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)) return false;
    const d=o.driverName;
    return typeof waitingLogistDriver==='function'?waitingLogistDriver(d):!String(d||'').trim();
  });
}
/**
 * Группы «итог за день»: закрытые и открытые смены + оставшиеся заказы по дню/водителю.
 * Карточки над таблицей и строки таблицы используют одни и те же группы.
 */
function buildAdminShiftDayGroups(orders){
  const byId=new Map((orders||[]).map(o=>[o.id,o]));
  const used=new Set();
  const groups=[];
  const shifts=(state.shifts||[])
    .filter(s=>s && canAdminSeeShift(s))
    .sort((a,b)=>{
      const ta=new Date(a.endedAt||a.startedAt||0).getTime();
      const tb=new Date(b.endedAt||b.startedAt||0).getTime();
      return tb-ta;
    });
  shifts.forEach(s=>{
    // День смены = день старта. Закрытие утром следующего дня не переносит смену на новую дату.
    const shiftDayKey=dayKeyFromIso(s.startedAt)||dayKeyFromIso(s.endedAt);
    if(!shiftDayKey) return;
    const fromShift=(s.orders||[]).map(o=>byId.get(o.id)||o).filter(o=>o && byId.has(o.id));
    let list=fromShift;
    if(!list.length){
      list=(orders||[]).filter(o=>{
        if(used.has(o.id)) return false;
        if(!adminOrderSameDriverAsShift(o,s)) return false;
        const od=typeof orderServiceDayKey==='function'?orderServiceDayKey(o):dayKeyFromIso(o.closedAt||o.createdAt);
        return od===shiftDayKey;
      });
    }
    list=list.filter(o=>!used.has(o.id));
    // Отменённые не задают день группы (сервер исключает их из итога дня — одно число везде); уходят в leftover.
    list=list.filter(o=>!(typeof orderCancelled==='function'?orderCancelled(o):(o&&(o.cancelledAt||(o.closedAt&&o.cancelReason)))));
    const shiftActive=typeof adminShiftIsActiveOpen==='function'&&adminShiftIsActiveOpen(s);
    if(!list.length && !shiftActive) return;
    list.forEach(o=>used.add(o.id));
    list.sort((a,b)=>(a.sequentialNumber||0)-(b.sequentialNumber||0));
    // День карточки — единый день заказа (подача/факт); пустая смена — день старта.
    const dayKey=(list.length&&typeof orderServiceDayKey==='function'&&orderServiceDayKey(list[0]))||shiftDayKey;
    const openShift=typeof adminShiftIsActiveOpen==='function'?adminShiftIsActiveOpen(s):!s.endedAt&&!s.abandoned;
    const shiftOpenState=typeof adminShiftOpenState==='function'?adminShiftOpenState(s):(openShift?'open':'closed');
    const id=`${s.id||(dayKey+'|'+(s.driverName||'')+(openShift?'|open':''))}`;
    groups.push({
      id, shift:s, dayKey, dayLabel:adminDayKeyLabel(dayKey, dayKey+'T12:00:00'),
      driverName:s.driverName||list[0].driverName||'—',
      vehiclePlate:s.vehiclePlate||list[0].vehiclePlate||'—',
      openShift, shiftOpenState,
      orders:list, totals:sumOrderMoney(list, s)
    });
  });
  // Оставшиеся заказы без смены — всё равно свернуть по дню + водителю
  const leftover=new Map();
  (orders||[]).forEach(o=>{
    if(used.has(o.id)) return;
    const dayKey=(typeof orderServiceDayKey==='function'?orderServiceDayKey(o):dayKeyFromIso(o.vehicleAt||o.createdAt))||'без-даты';
    const driver=o.driverName||'—';
    const key=dayKey+'|'+String(driver).toLowerCase();
    if(!leftover.has(key)) leftover.set(key, {dayKey, driverName:driver, orders:[]});
    leftover.get(key).orders.push(o);
  });
  [...leftover.values()].forEach(bundle=>{
    const list=bundle.orders.slice().sort((a,b)=>(a.sequentialNumber||0)-(b.sequentialNumber||0));
    list.forEach(o=>used.add(o.id));
    const linkedShift=adminFindShiftForOrderBundle(bundle.dayKey, bundle.driverName, list[0]&&list[0].vehiclePlate, list[0]&&(list[0].driverId||list[0].ownFleetDriverId));
    const id=linkedShift&&linkedShift.id
      ? String(linkedShift.id)
      : `day|${bundle.dayKey}|${bundle.driverName}`;
    const linkedActive=linkedShift&&typeof adminShiftIsActiveOpen==='function'&&adminShiftIsActiveOpen(linkedShift);
    const group={
      id, shift:linkedShift||null, dayKey:bundle.dayKey,
      dayLabel:adminDayKeyLabel(bundle.dayKey, bundle.dayKey+'T12:00:00'),
      driverName:bundle.driverName,
      vehiclePlate:(linkedShift&&linkedShift.vehiclePlate)||list[0].vehiclePlate||'—',
      openShift:!!linkedActive,
      shiftOpenState:linkedShift&&typeof adminShiftOpenState==='function'?adminShiftOpenState(linkedShift):'closed',
      orders:list, totals:sumOrderMoney(list)
    };
    if(adminShiftGroupIsUnassigned(group)) group.openShift=false;
    groups.push(group);
  });
  groups.sort((a,b)=>{
    if(a.dayKey!==b.dayKey) return String(b.dayKey).localeCompare(String(a.dayKey));
    return String(a.driverName).localeCompare(String(b.driverName),'ru');
  });
  return {groups, ungrouped:[]};
}
