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
function wb4Styles(){
  return `<style>
    @page{size:A4 landscape;margin:8mm}
    body{font-family:"Times New Roman",Georgia,serif;font-size:11px;color:#000;margin:10px;line-height:1.25}
    h1{font-size:17px;margin:2px 0;text-align:center;letter-spacing:.5px}
    .wb4-top{display:flex;justify-content:space-between;gap:10px;font-size:10px;margin-bottom:2px}
    .wb4-top div:last-child{text-align:right}
    .wb4-sub{text-align:center;font-size:11px;margin:0 0 8px}
    h2{font-size:13px;margin:8px 0 3px;border-bottom:1px solid #000;padding-bottom:2px}
    table{border-collapse:collapse;width:100%;margin:4px 0 8px}
    th,td{border:1px solid #000;padding:3px 5px;text-align:left;vertical-align:top}
    th{font-weight:600;background:#f2f2f2;width:22%}
    td.val{min-height:18px}
    .wb-blank{display:inline-block;min-width:120px;border-bottom:1px solid #000}
    .wb4-lines{display:grid;grid-template-columns:1fr 1fr;gap:8px 20px;margin-top:10px}
    .wb4-sign{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;margin-top:10px;font-size:11px}
    .wb-miss{border:1px solid #c62828;color:#c62828;padding:5px 7px;margin:0 0 6px;font-size:10px}
    .print-toolbar{margin-bottom:8px}
    @media print{.print-toolbar,.wb-miss{display:none}}
  </style>`;
}
function waybillPrintStyles(){ return wb4Styles(); }
function wb4Orders(shift){
  const arr=Array.isArray(shift&&shift.orders)?shift.orders:[];
  const all=(typeof state!=='undefined'&&Array.isArray(state.orders))?state.orders:[];
  return arr.map((x)=>typeof x==='string'?all.find((o)=>o&&o.id===x):x).filter((o)=>o&&!o.cancelledAt);
}
function wb4Day(x){ return x?waybillDateRu(x):''; }
function wb4Time(x){ return x&&typeof dateTime==='function'?dateTime(x):''; }
function wb4CommonRows(wb,shift){
  const i=wb.issuer||{},v=wb.vehicle||{},d=wb.driver||{};
  const ip=waybillIssuerIsIp(i);
  return {
    issuer: `${esc(i.name||'')}${i.inn?', ИНН '+esc(i.inn):''}${i.kpp?', КПП '+esc(i.kpp):''}${i.ogrn?', '+(ip?'ОГРНИП ':'ОГРН ')+esc(i.ogrn):''}${i.address?', '+esc(i.address):''}${i.phone?', тел. '+esc(i.phone):''}`,
    driver: `${esc(d.name||'')}${d.license?', ВУ '+esc(d.license):''}${d.licenseIssuedAt?', выдано '+esc(waybillDateRu(d.licenseIssuedAt)):''}${d.snils?', СНИЛС '+esc(d.snils):''}`,
    vehicle: `${esc([v.bodyType,v.model].filter(Boolean).join(', '))}${v.plate?', госномер '+esc(v.plate):''}${v.hasTrailer?', прицеп'+(v.trailerPlate?' рег. номер '+esc(v.trailerPlate):''):''}`,
    period: `${wb4Day(wb.periodStart)}${wb.periodEnd&&wb4Day(wb.periodEnd)!==wb4Day(wb.periodStart)?' — '+wb4Day(wb.periodEnd):''}`,
    med: wb390MedLine(wb.preTripMedical),
    tech: wb390TechLine(wb.preTripTech),
  };
}
function wb4Route(x){
  const l=String((x&&x.loadingAddress)||'').trim(); const u=String((x&&x.unloadingAddress)||'').trim();
  const full=String((x&&(x.route||x.routeBrief))||'').trim();
  if(full && full.includes('→')) return full;
  if(l||u) return [l,u].filter(Boolean).join(' → ');
  return full;
}
function wb4PassRows(wb,shift){
  const o=wb4Orders(shift), rows=[];
  for(let i=0;i<5;i++){
    const x=o[i]||{};
    rows.push(`<tr><td>${x.sequentialNumber!=null?esc(String(x.sequentialNumber)):''}</td><td>${esc(x.customer||'')}</td><td>${esc(x.loadingAddress||x.route||'')}</td><td>${esc(x.unloadingAddress||'')}</td><td>${x.priceForClient!=null?esc(payrollMoney?payrollMoney(x.priceForClient):String(x.priceForClient)):''}</td></tr>`);
  }
  return rows.join('');
}
function wb4BaseHtml(wb,shift,form){
  const common=wb4CommonRows(wb,shift);
  const miss=wb390Missing(wb);
  const missBox=miss.length?`<div class="wb-miss"><strong>Не заполнено обязательное:</strong> ${esc(miss.join(', '))}.</div>`:'';
  const code=form==='4P'?'0345005':'0345004';
  const formName=form==='4P'?'4-П':'4-С';
  const kind=form==='4P'?'ПОВРЕМЕННАЯ':'СДЕЛЬНАЯ';
  const i=wb.issuer||{};
  const title=form==='4P'?'Путевой лист грузового автомобиля (повременная)':'Путевой лист грузового автомобиля';
  const header=`<div class="wb4-top"><div>Типовая межотраслевая форма № ${formName}<br>Утверждена Постановлением Госкомстата России<br>от 28.11.97 № 78</div><div>Код формы по ОКУД<br><b>${code}</b></div></div>
    <h1>${esc(title)} № ${esc(wb.number||'')}</h1>
    <p class="wb4-sub">${esc(common.period||'')} · ${kind}</p>${missBox}`;
  const commonTable=`<h2>Организация и транспортное средство</h2><table>
    <tr><th>Организация (${waybillIssuerIsIp(i)?'ИП':'ООО/организация'})</th><td colspan="3">${wb390Blank(common.issuer)}</td></tr>
    <tr><th>Водитель</th><td colspan="3">${wb390Blank(common.driver)}</td></tr>
    <tr><th>Автомобиль</th><td colspan="3">${wb390Blank(common.vehicle)}</td></tr>
    <tr><th>Вид перевозки</th><td colspan="3">${wb390Blank(waybillTransportKindLabel(wb.transportKind))}</td></tr>
    <tr><th>Вид сообщения</th><td colspan="3">${wb390Blank(waybillMessageKindLabel(wb.messageKind))}</td></tr>
    <tr><th>Дата выдачи</th><td>${wb390Blank(wb4Day(wb.issuedAt))}</td><th>Срок действия</th><td>${wb390Blank(wb.periodEnd?wb4Day(wb.periodStart)+' — '+wb4Day(wb.periodEnd):wb4Day(wb.periodStart))}</td></tr>
    <tr><th>Одометр при выезде, км</th><td>${wb390Blank(wb.odometerOut!=null?String(wb.odometerOut):'')}</td><th>Одометр при возврате, км</th><td>${wb390Blank(wb.odometerIn!=null?String(wb.odometerIn):'')}</td></tr>
    <tr><th>Предрейсовый медосмотр</th><td colspan="3">${wb390Blank(common.med)}</td></tr>
    <tr><th>Предрейсовый техконтроль</th><td colspan="3">${wb390Blank(common.tech)}</td></tr>
    <tr><th>Выпуск на линию</th><td colspan="3">${wb390Blank(wb4Time(wb.lineReleasedAt))}</td></tr>
  </table>`;
  return {header,commonTable,missBox};
}
function buildWaybill4sHtml(wb,shift){
  const b=wb4BaseHtml(wb,shift,'4C');
  const rows=wb4PassRows(wb,shift);
  const orders=wb4Orders(shift);
  const talons=orders.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.sequentialNumber!=null?String(x.sequentialNumber):'')}</td><td>${esc(x.customer||'')}</td><td>${esc(wb4Route(x))}</td><td>${x.priceForClient!=null?esc(payrollMoney?payrollMoney(x.priceForClient):String(x.priceForClient)):''}</td></tr>`).join('');
  return b.header+b.commonTable+`<h2>Задание водителю (сдельная)</h2>
    <table><thead><tr><th>№ заказа</th><th>Заказчик</th><th>Погрузка / маршрут</th><th>Выгрузка</th><th>Стоимость, ₽</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>Талоны заказчиков</h2>
    <table><thead><tr><th>№</th><th>Заказ</th><th>Заказчик</th><th>Маршрут</th><th>Сумма, ₽</th></tr></thead><tbody>${talons||'<tr><td colspan="5"></td></tr>'}</tbody></table>
    <div class="wb4-sign"><div>Выдал: ____________ / ____________</div><div>Водитель (принял): ____________ / ${esc((wb.driver||{}).name||'____________')}</div><div>Медработник: ____________ / ____________</div><div>Механик: ____________ / ____________</div><div>Водитель (сдал): ____________ / ____________</div><div>Принял: ____________ / ____________</div></div>`;
}
function buildWaybill4pHtml(wb,shift){
  const b=wb4BaseHtml(wb,shift,'4P');
  const orders=wb4Orders(shift);
  const rows=orders.slice(0,2).map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.customer||'')}</td><td>${esc(wb4Route(x))}</td><td></td><td></td><td></td></tr>`).join('');
  return b.header+b.commonTable+`<h2>Работа по времени (повременная)</h2>
    <table><thead><tr><th>№</th><th>Заказчик</th><th>Маршрут / место работы</th><th>Выгрузка</th><th>Время работы, ч</th><th>Подпись заказчика</th></tr></thead><tbody>${rows||'<tr><td colspan="6"></td></tr>'}</tbody></table>
    <p class="hint" style="font-size:10px">Форма 4-П применяется при повременной оплате; в течение рабочего дня — не более двух заказчиков.</p>
    <div class="wb4-sign"><div>Выдал: ____________ / ____________</div><div>Водитель (принял): ____________ / ${esc((wb.driver||{}).name||'____________')}</div><div>Медработник: ____________ / ____________</div><div>Механик: ____________ / ____________</div><div>Водитель (сдал): ____________ / ____________</div><div>Принял: ____________ / ____________</div></div>`;
}
function buildWaybillHtml(shift){
  const wb=ensureWaybillForShift(shift)||shift.waybill;
  if(!wb) return '<p>Нет данных путевого листа</p>';
  const html=String(wb.form||'4C').toUpperCase()==='4P'?buildWaybill4pHtml(wb,shift):buildWaybill4sHtml(wb,shift);
  return wb4Styles()+printWindowToolbarHtml('Печать ПЛ')+html;
}
