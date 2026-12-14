/* АРМАДА общий блок — чек-лист «до выезда» по заказу (решение Евгения 02.11, БАГИ №153): у водителя и у логиста.
 * Логист назначает водителя без ограничений; водитель видит заказ со всеми данными, но «Выехал» не нажимается,
 * пока не выполнены шаги: смена и машина, та же машина, что в заказе, ЕТО, медосмотр и техконтроль — только если модули
 * кабинета включены, ЭТрН (T1 грузоотправителя). Отказ медика/механика — отдельно (deny), это не «ещё не пройдено». */

/** @returns {{key:string, ok:boolean, deny?:boolean, text:string}[]} */
/** Открытая смена водителя, назначенного на заказ (для логиста). */
function departChecklistShiftForOrder(order){
  if(!order) return null;
  const did=String(order.driverId||order.ownFleetDriverId||'').trim();
  if(!did) return null;
  return (state.shifts||[]).filter((s)=>s&&!s.endedAt&&!s.abandoned&&(typeof shiftAssignedDriverId==='function'?shiftAssignedDriverId(s):s.driverId)===did)
    .sort((a,b)=>Date.parse(b.startedAt||0)-Date.parse(a.startedAt||0))[0]||null;
}

/** shiftOpt — смена (у логиста — смена назначенного водителя); без неё — своя смена водителя. */
function driverDepartChecklist(order, shiftOpt){
  const items=[];
  // только чтение: syncOpenShiftRuntime() при отрисовке меняет смену (закрытие вчерашней, шаг) — сбивала закрытие смены (A1 11:10)
  const shift=shiftOpt!==undefined?shiftOpt:(state.shift&&!state.shift.endedAt?state.shift:null); // findOpenShift тоже чистит смены — не зовём
  const open=!!(shift&&!shift.endedAt);
  items.push({ key:'shift', ok:open, text:'Откройте смену' });
  if(!open) return items;
  const plate=String(shift.vehiclePlate||'').trim();
  items.push({ key:'vehicle', ok:!!plate, text:'Выберите машину для смены' });
  const orderPlate=String(order&&order.vehiclePlate||'').trim();
  if(plate&&orderPlate&&typeof sameVehiclePlate==='function'){
    const same=sameVehiclePlate(plate, orderPlate);
    items.push({ key:'samePlate', ok:same, deny:!same,
      text:same?`Машина ${orderPlate}`:`Смена на ${plate}, а заказ — на ${orderPlate}: спросите логиста` });
  }
  items.push({ key:'eto', ok:typeof isEtoDone!=='function'||isEtoDone(shift), text:'Пройдите ЕТО' });
  const modOn=(m)=>typeof shiftModuleOn!=='function'||shiftModuleOn(shift, m);
  if(modOn('medical')){
    const m=shift.preTripMedical;
    const ok=typeof shiftPreTripMedicalOk==='function'?shiftPreTripMedicalOk(shift):!!(m&&m.at);
    const denied=!!(m&&m.at&&!ok);
    items.push({ key:'medical', ok, deny:denied, text:denied?'Медик: не допущен к рейсу':'Пройдите предрейсовый медосмотр' });
  }
  if(modOn('mechanic')){
    const t=shift.preTripTech;
    const ok=typeof shiftPreTripTechOk==='function'?shiftPreTripTechOk(shift):!!(t&&t.at);
    const denied=!!(t&&(t.releaseAllowed===false||String(t.result||'').toLowerCase()==='release_denied'));
    const defects=!ok&&!denied&&typeof shiftEtoOpenDefects==='function'&&shiftEtoOpenDefects(shift).length>0;
    items.push({ key:'tech', ok, deny:denied,
      text:denied?`Механик: выпуск запрещён${t&&t.denyReason?' ('+t.denyReason+')':''}`
        :(defects?'Устраните неисправности ЕТО — механик проверит':'Ждите отметки механика «Выпуск разрешён»') });
  }
  // (5) путевой лист — выдаётся при допуске (shiftLineAdmissionRefresh → ensureWaybillForShift); пункт — когда остальное пройдено
  const admitted=typeof shiftLineAdmitted==='function'?shiftLineAdmitted(shift):false;
  if(admitted&&typeof ensureWaybillForShift==='function'){
    // 14.12 БАГИ №243: при выключенных модулях «медосмотр/техконтроль» допуск наступает сразу после ЕТО,
    // и путевой лист некому сформировать (его создаёт только отметка медика/механика). Формируем здесь — идемпотентно.
    ensureWaybillForShift(shift);
    const wbOk=!!(shift.waybill&&shift.waybill.number);
    items.push({ key:'waybill', ok:wbOk, text:wbOk?`Путевой лист ${shift.waybill.number}`:'Путевой лист не сформирован — обновите экран или спросите логиста' });
  }
  // (6) просроченные документы водителя и машины — предупреждение, не запрет (Евгений 02.11)
  for(const w of driverDepartDocWarnings(shift)) items.push({ key:'docs', ok:true, warn:true, text:w });
  if(order&&typeof orderEtrnReadyForDepart==='function'){
    const et=orderEtrnReadyForDepart(order);
    if(!et.ok) items.push({ key:'etrn', ok:false, text:et.message||'ЭТрН: не готово к выезду' });
  }
  return items;
}

/** Просроченные документы водителя смены и её машины: тексты предупреждений. */
function driverDepartDocWarnings(shift){
  const out=[];
  if(!shift||typeof driverDocExpiryItems!=='function'||typeof vehicleDocExpiryItems!=='function') return out;
  const cfg=typeof docExpiryConfigForCurrentSpace==='function'?docExpiryConfigForCurrentSpace():null;
  const drvId=typeof shiftAssignedDriverId==='function'?shiftAssignedDriverId(shift):shift.driverId;
  const d=(state.drivers||[]).find((x)=>x&&x.id&&x.id===drvId)||null;
  const v=(state.vehicles||[]).find((x)=>x&&typeof sameVehiclePlate==='function'&&sameVehiclePlate(x.plate, shift.vehiclePlate))||null;
  const add=(items, who)=>items.filter((i)=>i.level==='over').forEach((i)=>out.push(`${who}: ${i.label} — ${i.phrase}`));
  if(d) add(driverDocExpiryItems(d, cfg), 'Водитель');
  if(v) add(vehicleDocExpiryItems(v, cfg), `Машина ${v.plate}`);
  return out;
}

function driverDepartChecklistReady(order, shiftOpt){
  return driverDepartChecklist(order, shiftOpt).every((x)=>x.ok);
}

/** Блок над кнопкой «Выехал»: что сделать сначала. Пусто, если всё готово. */
function driverDepartChecklistHtml(order, shiftOpt, title){
  const items=driverDepartChecklist(order, shiftOpt);
  if(items.every((x)=>x.ok&&!x.warn)) return '';
  const e=typeof esc==='function'?esc:(s)=>String(s);
  const li=items.map((x)=>{
    const cls=x.warn?'warn':(x.ok?'ok':(x.deny?'deny':'todo'));
    const mark=x.warn?'⚠':(x.ok?'✓':(x.deny?'✕':'○'));
    return `<li class="${cls}">${mark} ${e(x.text)}</li>`;
  }).join('');
  return `<div class="drv-depart-checklist" data-depart-checklist="${e(order&&order.id||'')}"><div class="hint">${e(title||'До выезда:')}</div><ul>${li}</ul></div>`;
}

/** Логист: готовность назначенного водителя к выезду — блок для карточки заявки. Пусто, если заказ уже в пути/закрыт. */
function logistDepartReadinessHtml(order){
  if(!order||order.closedAt||order.cancelledAt||order.departAt||order.departOdometer!=null||order.startOdometer!=null) return '';
  if(!String(order.driverId||order.ownFleetDriverId||'').trim()) return '';
  const html=driverDepartChecklistHtml(order, departChecklistShiftForOrder(order), 'Водитель до выезда:');
  return html||'<div class="hint">Водитель готов к выезду ✓</div>';
}

/** Логист, канбан: короткая отметка «не готов» / «не допущен». '' — готов или не применимо. */
function logistDepartReadinessBadge(order){
  if(!order||order.closedAt||order.cancelledAt||order.departAt||order.departOdometer!=null||order.startOdometer!=null) return '';
  if(!String(order.driverId||order.ownFleetDriverId||'').trim()) return '';
  const items=driverDepartChecklist(order, departChecklistShiftForOrder(order));
  const deny=items.find((x)=>!x.ok&&x.deny);
  const todo=items.find((x)=>!x.ok);
  const e=typeof esc==='function'?esc:(s)=>String(s);
  if(deny) return `<span class="depart-badge deny" title="${e(deny.text)}">не допущен</span>`;
  if(todo) return `<span class="depart-badge todo" title="${e(todo.text)}">не готов: ${e(todo.text.toLowerCase())}</span>`;
  return '';
}
