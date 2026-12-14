/* АРМАДА customer-portal — признаки уведомлений и просмотра, данные заявки для карточки (водитель, статус, строка уведомления). Фаза 7.4: деление customer-portal-part03.js, перенос без изменений. */
const CUSTOMER_NOTIFY_KEY='armada_customer_notify_v1';
const CUSTOMER_ORDER_SEEN_KEY='armada_customer_order_seen_v1';

function customerOrderDriverMeta(o){
  if(!o) return '';
  const confirmTxt=o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.text;
  const app=o.transportApp||{};
  const pickDriverPlate=()=>{
    if(confirmTxt){
      const cn=String(confirmTxt.driverName||'').trim();
      const cp=String(confirmTxt.plate||'').trim();
      if(cn&&cp&&cn!=='—'&&cp!=='—'&&cn!=='Диспетчер') return { cn, cp };
    }
    const cn=String(app.driverName||'').trim();
    const cp=String(app.vehiclePlate||'').trim();
    if(cn&&cp&&cn!=='—'&&cp!=='—'&&cn!=='Диспетчер') return { cn, cp };
    return null;
  };
  const picked=pickDriverPlate();
  if(picked){
    const liveName=String(o.driverName||'').trim();
    const livePlate=String(o.vehiclePlate||'').trim();
    if(liveName&&liveName!=='Диспетчер'&&liveName!=='—'
      &&typeof samePersonName==='function'&&!samePersonName(picked.cn, liveName)){
      if(livePlate&&livePlate!=='—') return `Водитель: ${liveName} · ${livePlate}`;
      return `Водитель: ${liveName}`;
    }
    return `Водитель: ${picked.cn} · ${picked.cp}`;
  }
  const assigned=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o);
  const effective=typeof orderHasEffectiveAssignment==='function'&&orderHasEffectiveAssignment(o);
  if(!assigned&&!effective) return '';
  let name=typeof orderDocDriverName==='function'?orderDocDriverName(o):String(o.driverName||'').trim();
  let plate=typeof orderDocVehiclePlate==='function'?orderDocVehiclePlate(o):String(o.vehiclePlate||'').trim();
  if((!name||name==='Диспетчер'||name==='—')&&confirmTxt){
    name=String(confirmTxt.driverName||'').trim()||name;
    plate=String(confirmTxt.plate||'').trim()||plate;
  }
  if(!name||name==='—') return '';
  return plate&&plate!=='—'?`Водитель: ${name} · ${plate}`:`Водитель: ${name}`;
}
function customerOrderStatusLabel(o){
  if(!o) return '—';
  if(o.cancelledAt) return 'Отменён';
  if(typeof orderHasEffectiveAssignment==='function'&&orderHasEffectiveAssignment(o)
    &&o.startOdometer==null&&o.departOdometer==null&&!o.onExchange) return 'Назначен';
  if(typeof portalOrderAwaitingAssignment==='function' && portalOrderAwaitingAssignment(o)) return 'У диспетчера';
  if(looksClosedOrder(o)) return 'Закрыт';
  if(o.bookStatus==='rejected' && (typeof waitingLogistDriver==='function'?waitingLogistDriver(o.driverName):true) && !o.onExchange)
    return 'Бронь отклонена';
  if(o.onExchange) return 'Диспетчер ищет машину';
  if(o.arrivedAt!=null && o.startOdometer==null && o.departOdometer==null) return 'На погрузке';
  if(typeof orderAwaitingFinalize==='function'&&orderAwaitingFinalize(o)) return 'На выгрузке';
  if(o.startOdometer!=null && typeof orderLeftLoading==='function'&&orderLeftLoading(o)) return 'В работе';
  if(o.startOdometer!=null||o.arrivedAt) return 'На погрузке';
  if(o.departOdometer!=null) return 'В пути на погрузку';
  if(o.executorType==='partner') return 'Назначен';
  if(o.driverName && o.driverName!=='Биржа' && o.driverName!=='—' && o.driverName!=='Диспетчер') return 'Назначен';
  if(o.bookStatus==='requested') return 'Ждёт подтверждения брони';
  if(o.bookStatus==='confirmed') return 'Бронь подтверждена';
  if(o.fulfillment==='direct') return 'У перевозчика (свой парк)';
  return 'У диспетчера';
}
function customerOrderStatusTag(o){
  if(!o||!o.id) return '';
  const docsRev=+(o.customerDriverDocsConfirmRev||0);
  const t1=(o.etrn&&o.etrn.tituls&&o.etrn.tituls.t1)||'';
  const loadPhase=(o.arrivedAt!=null||o.startOdometer!=null)?'1':'0';
  return `${customerOrderStatusLabel(o)}|${o.driverName||''}|${o.onExchange?'1':'0'}|${o.bookStatus||''}|${o.closedAt||''}|${o.cancelledAt||''}|docs${docsRev}|ld${loadPhase}|t1${t1}`;
}
function customerOrderNotifyLine(o, prevTag){
  const tag=customerOrderStatusTag(o);
  const num=o.sequentialNumber||'—';
  const st=customerOrderStatusLabel(o);
  const prevDocs=(String(prevTag||'').match(/docs(\d+)/)||[])[1];
  const curDocs=String(o.customerDriverDocsConfirmRev||0);
  if(prevDocs!=null && +curDocs>+prevDocs && o.customerDriverDocsConfirm){
    return `№${num}: назначены водитель и ТС — снимки подтверждают данные заявки`;
  }
  return `№${num}: ${st}`;
}
function loadCustomerOrderSeen(){
  try{ return JSON.parse(localStorage.getItem(CUSTOMER_ORDER_SEEN_KEY)||'{}'); }catch(_){ return {}; }
}
