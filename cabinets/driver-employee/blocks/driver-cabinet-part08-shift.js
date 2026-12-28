/* АРМАДА driver-cabinet — возобновление открытой смены (resumeOpenShift). Фаза 7.4: деление driver-cabinet-part08.js, перенос без изменений. */
function resumeOpenShift(shift){
  if(!shift) return;
  const today=localDayKey(new Date());
  const day=localDayKey(shift.startedAt);
  if(day && today && day<today && shift.vehiclePlate && !shiftHasBlockingOpenOrder(shift)){
    beginClosePrevAndOpenNew(shift);
    return;
  }
  hydrateEtoFromMessages(shift);
  state.shift=shift;
  state.messages=driverNormalizeShiftMessages(shift.messages&&shift.messages.length?shift.messages.slice():[]);
  state.orderStep='idle'; state.draft={}; state.error='';
  const stale=invalidateStaleEto(shift);
  state.light=shift.light||{};
  if(isEtoDone(shift)){
    state.step='done';
    const midOrder=restoreOrderWorkflow(shift);
    if(!midOrder){
      const noted=(state.messages||[]).some(m=>String(m.text||'').includes('Смена уже открыта')||String(m.text||'').includes('Продолжаем открытую смену')||String(m.text||'').includes('ЕТО пройден'));
      if(!state.messages.length){
        const closeHint=shiftAwaitingClose(shift)
          ? '\nНе забудьте закрыть смену перед уходом (кнопка «Закрыть смену» + одометр на стоянке).'
          : '';
        state.messages=[{author:'bot',text:`Продолжаем открытую смену от ${dateTime(shift.startedAt)}.${closeHint}`}];
      } else if(!noted){
        const carry=inProgressOrder();
        const carryHint=carry&&carry.staysLoadedOvernight
          ? `\nЕсть перенесённый заказ №${carry.sequentialNumber} (машина загружена) — после работы закройте его.`
          : '';
        const closeHint=(!carry && shiftAwaitingClose(shift))
          ? '\nЕсли заказов больше не будет — закройте смену: «Закрыть смену» → одометр на стоянке.'
          : '';
        state.messages.push({author:'bot',text:`Смена уже открыта (${shift.vehiclePlate||'авто'}). ЕТО на сегодня пройден — можно работать с заказами или закрыть смену.${carryHint}${closeHint}`});
      }
    } else {
      const os=state.orderStep||'';
      // Зависшее закрытие: сразу дожимаем статус «Закрыт»
      if(os==='closingEmptyAfter' && state.draft && state.draft.closeOdo!=null){
        const o=orderBeingClosed();
        if(o && !looksClosedOrder(o)){
          state.draft.parkingAfterOdo=state.draft.closeOdo;
          state.draft.parkingAt=state.draft.endAt||new Date().toISOString();
          finalizeClose(!!state.draft.closeRefueled, state.draft.fuelPrice||null, state.draft.closeLiters||null);
          return;
        }
        state.orderStep='idle'; state.draft={};
      }
      const last=state.messages[state.messages.length-1];
      const closeStep=/^closing|^askRefuel|^postClose/.test(os);
      if(/^closeShiftFuel/.test(os)){
        if(!last || !/Заправляли машину после последнего заказа|Стоимость литра|Сколько литров заправили|Залили до полного|одометра по возвращении/i.test(String(last.text||''))){
          state.messages.push({author:'bot',text:'Продолжаем закрытие смены.'});
        }
      } else if(closeStep){
        if(!last || !/закрыт|одометр на стоянке|Продолжаем закрытие/i.test(String(last.text||''))){
          const n=(orderBeingClosed()||inProgressOrder()||{}).sequentialNumber;
          state.messages.push({author:'bot',text:n?`Продолжаем закрытие заказа №${n}.`:`Продолжаем закрытие заказа.`});
        }
      } else if(!last || !/прибытию на загрузку|номер заказа за день|адрес загрузки|адрес выгрузки|автомобиль для заказа|Продолжаем оформление заказа/i.test(String(last.text||''))){
        state.messages.push({author:'bot',text:`Продолжаем оформление заказа (${shift.vehiclePlate||'авто'}).`});
      }
    }
    upsertShift(); persist(); renderChat(); renderInput(); return;
  }
  if(!shift.vehiclePlate) state.step=(typeof driverNoVehicleStep==='function'?driverNoVehicleStep(shift):'chooseVehicle');
  else if(shift.odometer==null) state.step='odometer';
  else if(shift.fuelLiters==null){ state.step='fuel'; state.etoFuelSub='choose'; }
  else if(!(shift.gur||shift.powerSteeringLevel)) state.step='gur';
  else if(!(shift.coolant||shift.coolantLevel)) state.step='coolant';
  else if(!state.light.lowBeam || !state.light.brake || !state.light.turn) state.step='lights';
  else state.step='oil';
  const carry=inProgressOrder();
  const carryHint=carry&&carry.staysLoadedOvernight
    ? ` Есть перенесённый заказ №${carry.sequentialNumber} (машина загружена) — закроете после выгрузки.`
    : '';
  if(stale){
    const prevOdo=previousShiftOdometerForPlate(shift.vehiclePlate, shift.ownCompanyId, shift.driverId||(typeof driverSessionDriverId==='function'?driverSessionDriverId():''));
    const sug=prevOdo??shift.lastOdometerPoint??fallbackOdometerForPlate(shift.vehiclePlate, shift.ownCompanyId);
    if(prevOdo!=null) shift.etoOdometerSuggest=+prevOdo;
    if(sug!=null) shift.lastOdometerPoint=+sug;
    const odoHint=prevOdo!=null?` Ваш одометр на этой машине: ${prevOdo} («Как вчера»).`:'';
    state.messages.push({author:'bot',text:`Новый день — нужно пройти ЕТО заново (за ночь с машиной могло что-то измениться).${odoHint}${carryHint}`});
  } else if(!state.messages.length){
    state.messages=[{author:'bot',text:`Смена открыта, но ЕТО не завершён. Продолжим с того места, где остановились.${carryHint}`}];
  } else if(carryHint && !(state.messages||[]).some(m=>String(m.text||'').includes('перенесённый заказ'))){
    state.messages.push({author:'bot',text:carryHint.trim()});
  }
  // Синхронизируем последнюю подсказку бота с реальным шагом (чат мог отстать от полей)
  const stepHints={
    odometer:'Напишите показания одометра до выезда со стоянки.',
    fuel:'Заправлялись перед сменой? Кнопки «Заправлялся» / «Не заправлялся».',
    gur:'Проверьте и укажите уровень жидкости ГУР:\n• Максимум\n• Середина\n• Минимум',
    coolant:'Проверьте и укажите уровень ОЖ:\n• Максимум\n• Середина\n• Минимум',
    lights:'Проверьте осветительные приборы. Отметьте каждый пункт.',
    oil:'Укажите уровень масла в ДВС:\n• Максимум\n• Середина\n• Минимум'
  };
  const hint=stepHints[state.step];
  if(hint){
    const last=(state.messages||[]).slice().reverse().find(m=>m.author==='bot');
    if(!last || String(last.text||'').indexOf(hint.slice(0,24))<0){
      state.messages.push({author:'bot',text:`Продолжаем ЕТО — ${hint}`});
    }
  }
  upsertShift(); persist(); renderChat(); renderInput();
  maybeAutoOpenEtoTab();
}
