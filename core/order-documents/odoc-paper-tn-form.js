/**
 * Бумажная транспортная накладная — форма приложения № 4 к Правилам перевозок грузов (ПП РФ 21.12.2020 № 2200,
 * ред. ПП 30.11.2021 № 2116). Текст формы: docs/законы/ТН_форма_прил4_ПП2200_ред2116.txt (Евгений 16.11: «бланк ТТН
 * не соответствует требованиям законодательства»). Разделы 1–12 и 1а, графы с подписями под строкой как в форме.
 * Что известно из заявки — впечатано; остальное — пустая строка для заполнения на бумаге.
 */
function tnF(value, caption){
  const v=String(value==null?'':value).trim();
  return `<div class="tnf"><div class="tnf-v">${v?esc(v):'&nbsp;'}</div><div class="tnf-c">${esc(caption)}</div></div>`;
}
function tnRow(...cells){ return `<div class="tnr tnr-${cells.length}">${cells.join('')}</div>`; }
function tnSec(title, body){ return `<section class="tns"><h3>${esc(title)}</h3>${body}</section>`; }
function tnDt(iso){ return iso&&typeof dateTime==='function'?dateTime(iso):''; }
function tnPartyLine(p, phone){
  if(!p||!p.name||p.name==='—') return '';
  return [p.name, p.inn?`ИНН ${p.inn}`:'', p.kpp?`КПП ${p.kpp}`:'', p.ogrn?`ОГРН ${p.ogrn}`:'', p.address, phone?`тел. ${phone}`:''].filter(Boolean).join(', ');
}
function tnVehicleRecord(o){
  const plate=(o.transportApp&&o.transportApp.vehiclePlate)||o.vehiclePlate||'';
  if(!plate) return null;
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  const all=(typeof state!=='undefined'&&state.vehicles)||[];
  return all.find(v=>v&&v.plate===plate&&(!firmId||v.companyId===firmId))||all.find(v=>v&&v.plate===plate)||null;
}
function tnRoutePoint(o, kind, last){
  const pts=(typeof ensureRoutePoints==='function'?ensureRoutePoints(o):null)||[];
  const list=pts.filter(p=>p&&p.kind===kind);
  const p=last?list[list.length-1]:list[0];
  return p&&p.address||'';
}
function tnCargoParts(o){
  const kind=o.cargoKind&&typeof cargoKindLabel==='function'?cargoKindLabel(o.cargoKind):(o.cargoKind||'');
  const desc=String(o.cargoDescription||'').trim();
  const name=[kind, desc&&desc.toLowerCase()!==String(kind).toLowerCase()?desc:''].filter(Boolean).join(', ');
  const pack=o.cargoPackaging&&typeof custPackagingLabel==='function'?custPackagingLabel(o.cargoPackaging):'';
  const places=[o.cargoPlaces>0?`${o.cargoPlaces} мест`:'', pack].filter(Boolean).join(', ');
  const weight=typeof orderCargoWeightText==='function'?orderCargoWeightText(o):'';
  const dims=[o.reqLengthM,o.reqWidthM,o.reqHeightM].some(x=>x>0)?[o.reqHeightM,o.reqWidthM,o.reqLengthM].map(x=>x>0?`${x}`:'—').join(' × ')+' м (В×Ш×Д)':'';
  const vol=o.cargoVolumeM3>0?`${String(o.cargoVolumeM3).replace('.', ',')} м³`:'';
  const mass=[weight?`масса ${weight}`:'', dims, vol?`объём ${vol}`:''].filter(Boolean).join('; ');
  const temp=typeof orderTempRangeText==='function'?orderTempRangeText(o):'';
  return { name, places, mass, temp, fragile:o.cargoFragile?'хрупкий груз':'' };
}
/** Стили формы (кладутся в документ вместе с телом). */
function paperTnFormStyles(){
  return `<style>
    .tn-form{font-size:11px;line-height:1.25}
    .tn-form h1{font-size:15px;text-align:center;margin:4px 0 8px}
    .tn-form .tn-app{text-align:right;font-size:10px;color:#444}
    .tn-form .tns{border:1px solid #000;margin:0 0 -1px;padding:3px 6px 4px;page-break-inside:avoid}
    .tn-form .tns h3{font-size:11px;margin:0 0 2px}
    .tn-form .tnr{display:grid;gap:10px}
    .tn-form .tnr-1{grid-template-columns:1fr}.tn-form .tnr-2{grid-template-columns:1fr 1fr}
    .tn-form .tnr-3{grid-template-columns:2fr 1fr 1fr}.tn-form .tnr-4{grid-template-columns:repeat(4,1fr)}
    .tn-form .tnf-v{border-bottom:1px solid #000;min-height:14px;padding:1px 2px;font-weight:600}
    .tn-form .tnf-c{font-size:8.5px;color:#333;text-align:center;margin-bottom:3px}
    .tn-form .tn-head{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:6px}
    .tn-form .tn-note{font-size:9px;color:#555;margin:6px 0 0}
    @media print{.tn-form .tn-note{display:none}}
  </style>`;
}
/** Тело бумажной ТН по форме прил. № 4. ctx: { shipper, consignee, customer, executor, driver, plate, paymentText }. */
function paperTnFormHtml(o, ctx){
  const c=ctx||{};
  const num=o.sequentialNumber!=null?String(o.sequentialNumber)+(typeof orderDayLabelSuffix==='function'?orderDayLabelSuffix(o.dayNumber):''):'';
  const tnDate=typeof dayOnly==='function'?dayOnly(o.vehicleAt||o.createdAt)||'':'';
  const orderDate=typeof dayOnly==='function'?dayOnly(o.createdAt)||'':'';
  const sh=c.shipper||{}, cg=c.consignee||{}, ex=c.executor||{};
  const sepCustomer=o.shipperSameAsCustomer===false?tnPartyLine(c.customer, typeof formatPhone==='function'?formatPhone(o.contactPhone||''):''):'';
  const cargo=tnCargoParts(o);
  const veh=tnVehicleRecord(o);
  const vehSpec=veh?[veh.bodyType||'', veh.makeModel||'', veh.payloadTons>0?`${veh.payloadTons} т`:'', veh.bodyVolumeM3>0?`${veh.bodyVolumeM3} м³`:''].filter(Boolean).join(', '):'';
  const own=veh&&typeof vehicleOwnershipTnLines==='function'?vehicleOwnershipTnLines(veh):{typeLine:'',docLine:''};
  const plate=[c.plate&&c.plate!=='—'?c.plate:'', veh&&veh.trailerPlate?`прицеп ${veh.trailerPlate}`:''].filter(Boolean).join(', ');
  const drvBits=[c.driver&&c.driver!=='—'?c.driver:'', typeof orderLicenseNo==='function'&&orderLicenseNo(o)?`ВУ ${orderLicenseNo(o)}`:'', typeof orderDriverPhone==='function'&&orderDriverPhone(o)?`тел. ${orderDriverPhone(o)}`:''].filter(Boolean).join(', ');
  const loadAddr=tnRoutePoint(o,'loading',false), unloadAddr=tnRoutePoint(o,'unloading',true);
  const route=typeof routeText==='function'?routeText(o)||'':'';
  const deadline=typeof orderTransportDeadlineLine==='function'?orderTransportDeadlineLine(o)||'':'';
  const contact=[o.contactName, typeof formatPhone==='function'?formatPhone(o.contactPhone||''):''].filter(Boolean).join(', ');
  const exLine=tnPartyLine(ex, '');
  const shLine=tnPartyLine(sh, sh.phone);
  return `${paperTnFormStyles()}<div class="tn-form">
    <div class="tn-app">Приложение № 4 к Правилам перевозок грузов автомобильным транспортом (в ред. ПП РФ от 30.11.2021 № 2116)</div>
    <h1>Транспортная накладная</h1>
    <div class="tn-head">
      <div>${tnRow(tnF(tnDate,'Дата'), tnF(num,'№'))}${tnF('','Экземпляр №')}</div>
      <div><div style="text-align:center;font-weight:600">Заказ (заявка)</div>${tnRow(tnF(orderDate,'Дата'), tnF(num,'№'))}</div>
    </div>
    ${tnSec('1. Грузоотправитель', tnF(shLine,'(реквизиты, позволяющие идентифицировать Грузоотправителя)')
      +tnF('','реквизиты документа, определяющего основания осуществления расчетов по договору перевозки иным лицом, отличным от грузоотправителя (при наличии)'))}
    ${tnSec('1а. Заказчик услуг по организации перевозки груза (при наличии)  □ является экспедитором', tnF(sepCustomer,'(реквизиты, позволяющие идентифицировать Заказчика услуг по организации перевозки груза)')
      +tnF('','(реквизиты договора на выполнение услуг по организации перевозки груза)'))}
    ${tnSec('2. Грузополучатель', tnF(tnPartyLine(cg, cg.phone),'(реквизиты, позволяющие идентифицировать Грузополучателя)')+tnF(unloadAddr,'(адрес места доставки груза)'))}
    ${tnSec('3. Груз', tnRow(tnF(cargo.name,'(отгрузочное наименование груза (для опасных грузов — в соответствии с ДОПОГ), его состояние и другая необходимая информация о грузе)'), tnF(cargo.places,'(количество грузовых мест, маркировка, вид тары и способ упаковки)'))
      +tnF(cargo.mass,'(масса груза брутто в килограммах, масса нетто (при возможности ее определения), размеры (высота, ширина, длина) в метрах (при перевозке крупногабаритного груза), объем груза в кубических метрах, плотность (при необходимости), дополнительные характеристики груза)')
      +tnRow(tnF('','(в случае перевозки опасного груза — информация по каждому опасному веществу, материалу или изделию в соответствии с п. 5.4.1 ДОПОГ)'), tnF('','(объявленная стоимость (ценность) груза (при необходимости))')))}
    ${tnSec('4. Сопроводительные документы на груз (при наличии)', tnF('','(перечень прилагаемых документов, предусмотренных ДОПОГ, санитарными, таможенными, карантинными, иными правилами, либо их регистрационные номера в ГИС)')
      +tnF('','(перечень прилагаемых к грузу сертификатов, паспортов качества, удостоверений и других документов, либо их регистрационные номера в ГИС)')
      +tnF('','(реквизиты документа(-ов), подтверждающего(-их) отгрузку товаров (при наличии), реквизиты сопроводительной ведомости (при перевозке контейнеров))'))}
    ${tnSec('5. Указания грузоотправителя по особым условиям перевозки', tnRow(tnF([route, deadline].filter(Boolean).join('; '),'(маршрут перевозки, дата и время/сроки доставки груза (при необходимости))'), tnF(contact,'(контактная информация о лицах, по указанию которых может осуществляться переадресовка)'))
      +tnRow(tnF('','(указания для выполнения фитосанитарных, санитарных, карантинных, таможенных и прочих требований)'), tnF([cargo.temp?`t° ${cargo.temp}`:'', cargo.fragile].filter(Boolean).join('; '),'(температурный режим (при необходимости), сведения о запорно-пломбировочных устройствах, запрещение перегрузки груза)')))}
    ${tnSec('6. Перевозчик', tnRow(tnF(exLine,'(реквизиты, позволяющие идентифицировать Перевозчика)'), tnF(drvBits,'(реквизиты, позволяющие идентифицировать водителя(-ей))')))}
    ${tnSec('7. Транспортное средство', tnRow(tnF(vehSpec,'(тип, марка, грузоподъемность (в тоннах), вместимость (в кубических метрах))'), tnF(plate,'(регистрационный номер транспортного средства)'))
      +tnF(own.typeLine,'Тип владения: 1 — собственность; 2 — совместная собственность супругов; 3 — аренда; 4 — лизинг; 5 — безвозмездное пользование')
      +tnRow(tnF(own.docLine,'(реквизиты документа(-ов), подтверждающего(-их) основание владения грузовым автомобилем, прицепом (для типов владения 3, 4, 5))'), tnF('','(номер, дата и срок действия специального разрешения, маршрут тяжеловесного/крупногабаритного ТС или ТС с опасным грузом (при наличии))')))}
    ${paperTnFormHtmlB(o, { shLine, exLine, cargo, loadAddr, unloadAddr, driver:c.driver, consignee:cg, paymentText:c.paymentText })}
  </div>`;
}
