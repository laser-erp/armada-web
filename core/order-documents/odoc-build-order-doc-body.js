/* Функции из order-documents.js (buildOrderDocBody) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function buildOrderDocBody(kind, o, opts){
  opts=opts&&typeof opts==='object'?opts:{};
  let audience=opts.audience==='carrier'?'carrier':'customer';
  if(kind==='application'||kind==='act') audience='customer';
  const sid=o.partnerSpaceId||o.spaceId;
  if(typeof buildOrderDocFromTemplate==='function'){
    const tpl=buildOrderDocFromTemplate(kind,o,sid);
    if(tpl) return tpl;
  }
  const paymentText=orderPaymentDocLinesForAudience(o, audience);
  const own=resolveParty(o.ownCompanyId, o.ownCompanyName, o.spaceId);
  const customer=resolveParty(o.customerId, o.customer, o.spaceId);
  const carrierName=o.carrierCompanyName||(o.executorType==='partner'?'':own.name);
  const carrier=resolveParty(o.carrierCompanyId, carrierName||own.name, o.executorType==='partner'?o.partnerSpaceId:o.spaceId);
  const app=o.transportApp||null;
  const title=(DOC_KINDS.find(k=>k.id===kind)||{}).title||'Документ';
  const num=o.sequentialNumber!=null?o.sequentialNumber:'—';
  const when=kind==='act'?(orderDocDateRu(orderActDateIso(o))||dayOnly(o.vehicleAt||o.createdAt)||'—'):(dayOnly(o.vehicleAt||o.createdAt)||dayOnly(o.createdAt)||'—');
  const contact=[o.contactName, formatPhone(o.contactPhone||'')].filter(Boolean).join(', ')||'—';
  const kmBits=[
    o.emptyKmBefore!=null?`нулевой ${fmt(o.emptyKmBefore)} км`:'',
    o.loadedKm!=null?`с грузом ${fmt(o.loadedKm)} км`:'',
    o.emptyKmAfter!=null?`до стоянки ${fmt(o.emptyKmAfter)} км`:''
  ].filter(Boolean).join(' · ')||'—';
  const commonHead=`
    <div class="doc-head">
      <div class="brand">АРМАДА</div>
      <h1>${esc(title)}</h1>
      <div class="muted">к заявке № ${esc(num)} · ${esc(when)}</div>
    </div>`;
  if(kind==='paperTn'){
    /* Форма приложения № 4 к Правилам перевозок грузов → odoc-paper-tn-form.js (Евгений 16.11: бланк не по закону) */
    return paperTnFormHtml(o, {
      shipper:orderShipperParty(o), consignee:orderConsigneeParty(o), customer,
      executor:o.executorType==='partner'?carrier:own,
      driver:orderDocDriverName(o), plate:orderDocVehiclePlate(o), paymentText
    });
  }
  if(kind==='application'){
    const shipper=orderShipperParty(o);
    const consignee=orderConsigneeParty(o);
    const executor=o.executorType==='partner'?carrier:own;
    const carrierResp=orderCarrierResponsibleLine(o);
    const deadline=orderTransportDeadlineLine(o);
    return `${commonHead}
      <h2>1. Грузоотправитель</h2>
      ${partyLinesWithPhoneHtml(shipper, shipper.phone)}
      <h2>2. Заказчик перевозки</h2>
      ${partyLinesWithPhoneHtml(customer, formatPhone(o.contactPhone||''), contact!=='—'?`Контакт: ${contact}`:'')}
      <h2>3. Перевозчик</h2>
      ${partyLinesWithPhoneHtml(executor, '')}
      ${carrierResp?`<p>Ответственный перевозчика: ${esc(carrierResp)}</p>`:''}
      <h2>4. Грузополучатель</h2>
      ${partyLinesWithPhoneHtml(consignee, consignee.phone)}
      <h2>5. Сведения о грузе</h2>
      ${orderCargoDocHtml(o)}
      <h2>6. Подача, маршрут и сроки</h2>
      <p>Подача ТС: <strong>${esc(o.vehicleAt?dateTime(o.vehicleAt):'—')}</strong></p>
      ${deadline?`<p>${esc(deadline)}</p>`:''}
      <table><thead><tr><th>Точка</th><th>Адрес</th></tr></thead><tbody>${orderDocRouteRowsDetailed(o)}</tbody></table>
      <h2>7. Требования к ТС</h2>
      ${orderVehicleReqDocHtml(o)}
      <h2>8. Транспорт и водитель</h2>
      <p>${orderDriverDetailLines(o)}</p>
      <h2>9. Стоимость и порядок расчётов</h2>
      <p>${esc(paymentText)}</p>
      ${orderDocSignBlock(o, 'Грузоотправитель', 'Перевозчик', o.contactName||shipper.name, o.ownerAdminName||executor.name)}`;
  }
  if(kind==='transportApp'){
    const left=app?resolveParty(app.customerCompanyId, app.customerCompanyName, null):customer;
    const right=app?resolveParty(app.carrierCompanyId, app.carrierCompanyName, null):carrier;
    const shipper=orderShipperParty(o);
    const consignee=orderConsigneeParty(o);
    const carrierResp=orderCarrierResponsibleLine(o);
    const deadline=orderTransportDeadlineLine(o);
    const custPhone=formatPhone(o.contactPhone||'');
    const signedNote=orderTransportAppDocIntro(o, app);
    return `${commonHead}
      <p class="muted">${esc(signedNote)}</p>
      <h2>1. Грузоотправитель</h2>
      ${partyLinesWithPhoneHtml(shipper, shipper.phone)}
      <h2>2. Заказчик перевозки</h2>
      ${partyLinesWithPhoneHtml(left, custPhone, contact!=='—'?`Контакт: ${contact}`:'')}
      <h2>3. Перевозчик</h2>
      ${partyLinesWithPhoneHtml(right, '')}
      ${carrierResp?`<p>Ответственный перевозчика: ${esc(carrierResp)}</p>`:''}
      <h2>4. Грузополучатель</h2>
      ${partyLinesWithPhoneHtml(consignee, consignee.phone)}
      <h2>5. Сведения о грузе</h2>
      ${orderCargoDocHtml(o)}
      <h2>6. Условия перевозки</h2>
      <p>Маршрут: <strong>${esc((app&&app.route)||routeText(o)||'—')}</strong></p>
      <table><thead><tr><th>Точка</th><th>Адрес</th></tr></thead><tbody>${orderDocRouteRowsDetailed(o)}</tbody></table>
      <p>Подача: <strong>${esc(o.vehicleAt?dateTime(o.vehicleAt):'—')}</strong></p>
      ${deadline?`<p>${esc(deadline)}</p>`:''}
      <h2>7. Требования к ТС</h2>
      ${orderVehicleReqDocHtml(o)}
      <h2>8. Транспорт и водитель</h2>
      <p>${orderDriverDetailLines(o)}</p>
      <h2>9. ${audience==='carrier'?'Оплата перевозчику':'Оплата и порядок расчётов'}</h2>
      <p>${esc(paymentText)}</p>
      ${orderDocSignBlock(o, 'Заказчик', 'Перевозчик', o.contactName||left.name, o.ownerAdminName||right.name)}`;
  }
  const driver=orderDocDriverName(o);
  const plate=orderDocVehiclePlate(o);
  // Евгений 28.10: акт — по форме 1С (таблица услуг, итог, НДС, сумма прописью); без doc-forms-1c.js — прежний вид
  if(typeof form1cActBody==='function'){
    const actSnap=o.docs&&o.docs.act&&o.docs.act.parties||null;
    const executor=actSnap&&actSnap.executor?actSnap.executor:(o.executorType==='partner'?carrier:own);
    const actCustomer=actSnap&&actSnap.customer?actSnap.customer:customer;
    const inv=typeof findInvoiceByOrderId==='function'?findInvoiceByOrderId(o.id):null;
    const sup=typeof findSupplementInvoiceByOrderId==='function'?findSupplementInvoiceByOrderId(o.id):null;
    const base=inv&&+inv.amount>0?+inv.amount:orderDocCustomerAmount(o);
    const rows=[{ name:`Транспортные услуги по заявке № ${num}: ${routeText(o)||'—'}; ТС ${plate}, водитель ${driver}`, qty:1, unit:'усл.', price:base||0 }];
    if(sup&&+sup.amount>0) rows.push({ name:`Доплата по факту рейса (заявка № ${num})`, qty:1, unit:'усл.', price:+sup.amount });
    const execCo=findCompanyById(o.executorType==='partner'?o.carrierCompanyId:o.ownCompanyId);
    const actDate=orderDocDateRu(orderActDateIso(o))||String(new Date().toISOString()).slice(0,10).split('-').reverse().join('.');
    const missing=[executor, actCustomer].map(p=>{ const m=typeof partyMissingRequisites==='function'?partyMissingRequisites(p):[]; return m.length?`${p.name}: нет ${m.join(', ')}`:''; }).filter(Boolean);
    return `${missing.length?`<div class="print-toolbar" style="color:#b45309;font-size:12px;display:block">Нет в карточке фирмы — ${esc(missing.join('; '))}. Заполните перед подписанием.</div>`:''}
      ${form1cActBody({ number:num, date:actDate, executor, customer:actCustomer, basis:`Договор‑заявка на перевозку № ${num}`, rows,
        vatPayer:typeof orderVatPayerForDocs==='function'?orderVatPayerForDocs(o, execCo):(typeof companyVatPayer==='function'?companyVatPayer(execCo):'none'), execSigner:o.ownerAdminName||'', custSigner:'' })}`;
  }
  return `${commonHead}
    <p class="muted">${looksClosedOrder(o)?`Заказ закрыт ${esc(dateTime(o.closedAt))}`:'Заказ ещё не закрыт — акт по текущим данным'}</p>
    <h2>1. Заказчик</h2>
    ${partyLinesHtml(customer)}
    <h2>2. Исполнитель</h2>
    ${partyLinesHtml(o.executorType==='partner'?carrier:own)}
    <h2>3. Выполненные работы</h2>
    <p>Перевозка груза по заявке № <strong>${esc(num)}</strong>.<br>
    Маршрут: <strong>${esc(routeText(o)||'—')}</strong><br>
    Водитель / ТС: <strong>${esc(driver)}</strong> · <strong>${esc(plate)}</strong><br>
    Пробег: ${esc(kmBits)}</p>
    <h2>4. Стоимость</h2>
    <p>${esc(orderDocMoneyLine(o))}</p>
    <p>Работы выполнены полностью, стороны претензий не имеют.</p>
    <div class="sign">
      <div>Заказчик _______________ / _______________</div>
      <div>Исполнитель _______________ / ${esc(o.ownerAdminName||'_______________')}</div>
    </div>`;
}
