/**
 * Печать путевого листа по составу сведений приказа Минтранса России от 28.09.2022 № 390 (ред. 05.05.2023),
 * текст: docs/законы/ПЛ_реквизиты_приказ390.txt (Евгений 16.11: «бланк путевого листа не по закону»).
 * Обязательные сведения (п. 1): срок действия, лицо оформившее, ТС, водитель, вид перевозки, вид сообщения.
 * Не заполнено обязательное — пустая строка на печати + список «чего не хватает» на экране (не печатается).
 */
function wb390Blank(v){ const s=String(v==null?'':v).trim(); return s&&s!=='—'?esc(s):'<span class="wb-blank">&nbsp;</span>'; }
function wb390Time(iso){ return iso&&typeof dateTime==='function'?dateTime(iso):''; }
function wb390MedLine(m){
  if(!m||!m.at) return '';
  const res=m.result==='admitted'||m.admitted!==false?'допущен':'не допущен';
  return [wb390Time(m.at), res, m.organization, m.examinerName, m.remote?'дистанционно':''].filter(Boolean).join(', ');
}
function wb390TechLine(t){
  if(!t||!t.at) return '';
  const denied=t.releaseAllowed===false||t.result==='release_denied';
  return [wb390Time(t.at), denied?'выпуск не разрешён'+(t.denyReason?': '+t.denyReason:''):'выпуск разрешён', t.responsibleName].filter(Boolean).join(', ');
}
function wb390Styles(){
  return `<style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:12px;color:#111;margin:16px;line-height:1.35}
    h1{font-size:16px;margin:0 0 2px;text-align:center}
    .wb-sub{text-align:center;font-size:10px;color:#444;margin:0 0 8px}
    table{border-collapse:collapse;width:100%;margin:6px 0}
    th,td{border:1px solid #000;padding:4px 6px;text-align:left;vertical-align:top}
    th{width:34%;font-weight:600;background:#f4f4f5}
    .wb-sec td{background:#e9e9ec;font-weight:700}
    .wb-blank{display:inline-block;min-width:160px;border-bottom:1px solid #000}
    .wb-sign{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;margin-top:14px;font-size:11px}
    .wb-miss{border:1px solid #c62828;color:#c62828;padding:6px 8px;margin:0 0 8px;font-size:11px}
    .print-toolbar{margin-bottom:12px}
    @media print{.print-toolbar,.wb-miss{display:none}}
  </style>`;
}
/** Прежнее имя (проверка «функции не пропали» при выкладке; тесты подменяют её) — те же стили. */
function waybillPrintStyles(){ return wb390Styles(); }
/** Чего не хватает из обязательного (приказ № 390 п. 3–8). */
function wb390Missing(wb){
  const m=[]; const i=wb.issuer||{}, v=wb.vehicle||{}, d=wb.driver||{};
  if(!wb.periodStart) m.push('срок действия');
  if(!i.name||i.name==='—') m.push('наименование лица, оформившего ПЛ');
  if(!i.address) m.push('адрес лица, оформившего ПЛ');
  if(!i.phone) m.push('телефон лица, оформившего ПЛ');
  if(!i.ogrn) m.push(waybillIssuerIsIp(i)?'ОГРНИП':'ОГРН');
  if(!v.model) m.push('марка и модель ТС');
  if(!v.plate||v.plate==='—') m.push('госномер ТС');
  if(!d.license||d.license==='—') m.push('серия и номер ВУ');
  if(!d.licenseIssuedAt) m.push('дата выдачи ВУ');
  if(!d.snils) m.push('СНИЛС водителя');
  if(!(wb.preTripMedical&&wb.preTripMedical.at)) m.push('предрейсовый медосмотр');
  if(!(wb.preTripTech&&wb.preTripTech.at)) m.push('предрейсовый техконтроль');
  return m;
}
function buildWaybillHtml(shift){
  const wb=ensureWaybillForShift(shift)||shift.waybill;
  if(!wb) return '<p>Нет данных путевого листа</p>';
  const i=wb.issuer||{}, v=wb.vehicle||{}, d=wb.driver||{};
  const ip=waybillIssuerIsIp(i);
  const day=(x)=>x?waybillDateRu(x):'';
  const period=day(wb.periodStart)+(wb.periodEnd&&day(wb.periodEnd)!==day(wb.periodStart)?' — '+day(wb.periodEnd):'');
  const sec=(t)=>`<tr class="wb-sec"><td colspan="2">${esc(t)}</td></tr>`;
  const row=(k,val)=>`<tr><th>${esc(k)}</th><td>${val}</td></tr>`;
  const miss=wb390Missing(wb);
  const missBox=miss.length?`<div class="wb-miss"><strong>Не заполнено обязательное (приказ № 390):</strong> ${esc(miss.join(', '))}. Дополните в карточках фирмы, машины, водителя — или впишите от руки.</div>`:'';
  const etoSnap=wb.etoSnapshot||(wb.preTripTech&&wb.preTripTech.etoSnapshot);
  const etoRow=etoSnap?row('ЕТО (осмотр водителя)', esc([etoSnap.odometer!=null?`одометр ${etoSnap.odometer} км`:'', etoSnap.fuelLiters!=null?`топливо ${etoSnap.fuelLiters} л`:'', etoSnap.completedAt?`завершено ${wb390Time(etoSnap.completedAt)}`:''].filter(Boolean).join(', '))):'';
  const body=`${missBox}
    <h1>Путевой лист${wb.number?' № '+esc(wb.number):''}</h1>
    <p class="wb-sub">Состав сведений — приказ Минтранса России от 28.09.2022 № 390</p>
    <table>
      ${sec('1. Срок действия путевого листа')}
      ${row('Дата (начало — окончание)', wb390Blank(period))}
      ${sec('2. Лицо, оформившее путевой лист')}
      ${row(ip?'Фамилия, имя, отчество ИП':'Полное наименование', wb390Blank(i.name))}
      ${row(ip?'Адрес регистрации по месту жительства':'Адрес в пределах местонахождения', wb390Blank(i.address))}
      ${row('Номер телефона', wb390Blank(i.phone))}
      ${row(ip?'ОГРНИП':'ОГРН', wb390Blank(i.ogrn))}
      ${sec('3. Транспортное средство')}
      ${row('Тип, марка и модель (по ПТС)', wb390Blank([v.bodyType, v.model].filter(Boolean).join(', ')))}
      ${row('Государственный регистрационный номер', wb390Blank(v.plate))}
      ${v.hasTrailer?row('Прицеп (полуприцеп): марка, модель, рег. номер', wb390Blank(v.trailerPlate?'рег. номер '+v.trailerPlate:'')+' <span class="wb-blank"></span>'):''}
      ${row('Предрейсовый контроль техсостояния: дата, время, результат', wb390Blank(wb390TechLine(wb.preTripTech)))}
      ${etoRow}
      ${row('Выпуск на линию: дата, время', wb390Blank(wb390Time(wb.lineReleasedAt)))}
      ${row('Показания одометра при выпуске, км', wb390Blank(wb.odometerOut!=null?String(wb.odometerOut):''))}
      ${row('Возвращение с линии: дата, время', wb390Blank(wb390Time(wb.lineReturnedAt)))}
      ${row('Показания одометра при возвращении, км', wb390Blank(wb.odometerIn!=null?String(wb.odometerIn):''))}
      ${sec('4. Водитель')}
      ${row('Фамилия, имя, отчество', wb390Blank(d.name))}
      ${row('Водительское удостоверение: серия, номер, дата выдачи', wb390Blank([d.license&&d.license!=='—'?d.license:'', d.licenseIssuedAt?'выдано '+waybillDateRu(d.licenseIssuedAt):''].filter(Boolean).join(', ')))}
      ${row('СНИЛС', wb390Blank(d.snils))}
      ${row('Предрейсовый (предсменный) медосмотр: дата, время, результат', wb390Blank(wb390MedLine(wb.preTripMedical)))}
      ${row('Послерейсовый (послесменный) медосмотр: дата, время, результат', wb390Blank(wb390MedLine(wb.postTripMedical)))}
      ${sec('5–6. Вид перевозки и вид сообщения')}
      ${row('Вид перевозки', wb390Blank(waybillTransportKindLabel(wb.transportKind)))}
      ${row('Вид сообщения', wb390Blank(waybillMessageKindLabel(wb.messageKind)))}
    </table>
    <div class="wb-sign">
      <div>Медработник (предрейсовый): ____________ / ____________</div>
      <div>Контролёр техсостояния: ____________ / ____________</div>
      <div>Водитель: ____________ / ${esc(d.name&&d.name!=='—'?d.name:'____________')}</div>
      <div>Медработник (послерейсовый): ____________ / ____________</div>
    </div>`;
  return wb390Styles()+printWindowToolbarHtml('Печать ПЛ')+body;
}
