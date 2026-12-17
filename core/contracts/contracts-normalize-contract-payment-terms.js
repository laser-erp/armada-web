/* Функции из contracts.js (normalizeContractPaymentTerms, normalizeContract, ensureContractsState, contractsCounterYear …) — перенесено без изменений, фаза 7.4. Грузится ДО contracts.js. */
/** Сроки оплаты договора (14.12, Евгений: «не 30 дней»; у АртДекора — 4 банковских дня с даты окончания перевозки). */
function normalizeContractPaymentTerms(raw){
  const p=raw&&typeof raw==='object'?raw:{};
  const modes=['bank_days_after_end','calendar_days_after_end','per_order','month_day','prepay','fact','custom'];
  let mode=modes.includes(p.mode)?p.mode:'';
  const daysNum=+p.days;
  const days=Number.isFinite(daysNum)&&daysNum>=0?Math.round(daysNum):null;
  let description=String(p.description||'').trim();
  if(!mode && !description && days===null){ mode='per_order'; }
  if(!description){
    if(mode==='bank_days_after_end') description=`Оплата в течение ${days||0} банковских дней с даты окончания перевозки`;
    else if(mode==='calendar_days_after_end') description=`Оплата в течение ${days||0} календарных дней с даты окончания перевозки`;
    else if(mode==='per_order') description='Срок оплаты — по заявке';
    else if(mode==='month_day') description=`Оплата до ${days||10}-го числа месяца, следующего за месяцем перевозки`;
    else if(mode==='prepay') description='Предоплата 100% до погрузки';
    else if(mode==='fact') description='Оплата по факту (1–3 банковских дня после документов)';
    else if(days!==null) description=`Оплата в течение ${days} дней`;
  }
  return {mode, days, description};
}
/** Текст срока оплаты (для карточки/заявки/печати). */
function contractPaymentTermText(pt){
  if(!pt) return '';
  const p=typeof pt==='object'?pt:normalizeContractPaymentTerms(pt);
  if(p.description) return p.description;
  return normalizeContractPaymentTerms(p).description||'';
}
function normalizeContract(raw){
  const c=raw&&typeof raw==='object'?raw:{};
  const type=c.type==='services'||c.type==='agency'?c.type:'carriage';
  let status=c.status==='active'||c.status==='terminated'||c.status==='sent'?c.status:'draft';
  const sig=c.signatureType==='ukep'||c.signatureType==='both'?c.signatureType:(c.signatureType==='paper'?'paper':'paper');
  const now=new Date().toISOString();
  return {
    id:c.id||uuid(),
    contractNumber:String(c.contractNumber||'').trim(),
    contractDate:c.contractDate||now.slice(0,10),
    // 14.12 (Евгений): срок действия договора; пусто — бессрочный
    validUntil:contractDateOnly(c.validUntil),
    // 14.12 (Евгений): исходящий (наш, отправляем на подпись) / входящий (прислали нам); входящий № — номер отправителя
    direction:c.direction==='incoming'?'incoming':'outgoing',
    incomingNumber:c.direction==='incoming'?String(c.incomingNumber||'').trim():'',
    incomingDate:c.direction==='incoming'?contractDateOnly(c.incomingDate):'',
    ourCompanyId:c.ourCompanyId||null,
    counterpartyId:c.counterpartyId||null,
    type,
    subject:String(c.subject||'').trim()||'Договор перевозки грузов',
    paymentTerms:normalizeContractPaymentTerms(c.paymentTerms),
    // 17.12 (бот АртДекор): автопродление и ЭДО — поля карточки и шаблона договора
    autorenew:c.autorenew===true,
    edo:c.edo===true,
    status,
    signedAt:c.signedAt||null,
    fileUrl:c.fileUrl||null,
    signatureType:sig,
    edoId:c.edoId||null,
    parentContractId:c.parentContractId||null,
    orderId:c.orderId||null,
    spaceId:c.spaceId||null,
    migratedFrom:c.migratedFrom||null,
    createdAt:c.createdAt||now,
    updatedAt:c.updatedAt||now
  };
}
function ensureContractsState(){
  if(!Array.isArray(state.contracts)) state.contracts=[];
  if(!state.contractsCounter||typeof state.contractsCounter!=='object'){
    state.contractsCounter={year:new Date().getFullYear(), mainSeq:0, tripSeq:{}};
  }
  if(!state.contractsCounter.tripSeq||typeof state.contractsCounter.tripSeq!=='object') state.contractsCounter.tripSeq={};
}
function contractsCounterYear(){
  ensureContractsState();
  const y=new Date().getFullYear();
  if(state.contractsCounter.year!==y){
    state.contractsCounter.year=y;
    state.contractsCounter.mainSeq=0;
    state.contractsCounter.tripSeq={};
  }
  return y;
}
/** 14.12: счётчик исходящих договоров мог отстать/обнулиться (после переноса, staging) — поднимаем по уже существующим номерам. */
function syncContractMainCounterFromExisting(){
  ensureContractsState();
  const y=contractsCounterYear();
  (state.contracts||[]).forEach(c=>{
    if(!c||c.orderId||c.parentContractId) return;
    const m=/^(\d+)\/(\d{4})$/.exec(String(c.contractNumber||'').trim());
    if(m&&+m[2]===y&&+m[1]>(state.contractsCounter.mainSeq||0)) state.contractsCounter.mainSeq=+m[1];
  });
}
function nextMainContractNumber(){
  contractsCounterYear();
  syncContractMainCounterFromExisting();
  state.contractsCounter.mainSeq=(state.contractsCounter.mainSeq||0)+1;
  const n=state.contractsCounter.mainSeq;
  const y=state.contractsCounter.year;
  return `${String(n).padStart(3,'0')}/${y}`;
}
function nextTripContractNumber(parentContract){
  if(!parentContract||!parentContract.id) return nextMainContractNumber();
  contractsCounterYear();
  const pid=parentContract.id;
  const tripSeq=state.contractsCounter.tripSeq;
  tripSeq[pid]=(tripSeq[pid]||0)+1;
  const n=tripSeq[pid];
  const base=String(parentContract.contractNumber||'').trim()||nextMainContractNumber();
  return `${base}-${String(n).padStart(2,'0')}`;
}
function bumpContractCounterFromNumber(contractNumber, isTrip){
  if(!contractNumber) return;
  const y=contractsCounterYear();
  const main=String(contractNumber).split('-')[0];
  const m=/^(\d+)\/(\d{4})$/.exec(main);
  if(m){
    const seq=+m[1];
    const yr=+m[2];
    if(yr===y&&seq>state.contractsCounter.mainSeq) state.contractsCounter.mainSeq=seq;
  }
  if(isTrip){
    const tm=/-(\d{2})$/.exec(String(contractNumber));
    if(tm){
      const tripN=+tm[1];
      const parent=state.contracts.find(c=>c.contractNumber===main);
      if(parent){
        const cur=state.contractsCounter.tripSeq[parent.id]||0;
        if(tripN>cur) state.contractsCounter.tripSeq[parent.id]=tripN;
      }
    }
  }
}
function findContractById(id){
  if(!id) return null;
  return (state.contracts||[]).find(c=>c.id===id)||null;
}
function upsertContract(raw){
  ensureContractsState();
  const c=normalizeContract(raw);
  const i=(state.contracts||[]).findIndex(x=>x.id===c.id);
  c.updatedAt=new Date().toISOString();
  if(i>=0) state.contracts[i]=Object.assign({}, state.contracts[i], c);
  else state.contracts.push(c);
  enforceSingleActiveCarriageContract(c);
  bumpContractCounterFromNumber(c.contractNumber, !!c.orderId);
  state.contracts.sort((a,b)=>String(b.contractDate).localeCompare(String(a.contractDate))||String(a.contractNumber).localeCompare(String(b.contractNumber),'ru'));
  return findContractById(c.id);
}
function contractsForCounterparty(companyId){
  if(!companyId) return [];
  return (state.contracts||[]).filter(c=>c.counterpartyId===companyId&&!c.orderId);
}
function contractsForOrder(orderId){
  return (state.contracts||[]).filter(c=>c.orderId===orderId);
}
function contractStatusLabel(st){
  if(st==='active') return 'Действует';
  if(st==='terminated') return 'Расторгнут';
  if(st==='sent') return 'На подписании';
  return 'Черновик';
}
function contractTypeLabel(t){
  if(t==='services') return 'Услуги';
  if(t==='agency') return 'Агентский';
  return 'Перевозка';
}
/** Дата в виде ГГГГ-ММ-ДД (принимает и ДД.ММ.ГГГГ); '' — не дата. */
function contractDateOnly(raw){
  const s=String(raw||'').trim();
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m=/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(s);
  if(m) return `${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;
  return '';
}
function contractDateRu(iso){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
  return m?`${m[3]}.${m[2]}.${m[1]}`:(iso||'');
}
function addYearsToContractDate(iso, years){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
  if(!m) return '';
  const d=new Date(Date.UTC(+m[1]+(years||0), +m[2]-1, +m[3]));
  return isNaN(d.getTime())?'':d.toISOString().slice(0,10);
}
/** Срок действия договора: none (бессрочный) / ok / expiring (≤30 дн.) / expired. */
function contractExpiryInfo(c, now){
  if(!c) return {state:'none', daysLeft:null, validUntil:''};
  const vu=contractDateOnly(c.validUntil);
  if(!vu) return {state:'none', daysLeft:null, validUntil:''};
  const t=now?new Date(now):new Date();
  const today=Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  const end=Date.parse(vu+'T00:00:00Z');
  if(isNaN(end)) return {state:'none', daysLeft:null, validUntil:''};
  const daysLeft=Math.round((end-today)/86400000);
  return {state:daysLeft<0?'expired':(daysLeft<=30?'expiring':'ok'), daysLeft, validUntil:vu};
}
/** Короткая пометка срока для списков/карточек ('' — бессрочный). */
function contractExpiryShort(c, now){
  const i=contractExpiryInfo(c, now);
  if(i.state==='none') return 'бессрочный';
  if(i.state==='expired') return `срок истёк ${contractDateRu(i.validUntil)}`;
  if(i.state==='expiring') return i.daysLeft===0?'истекает сегодня':`истекает через ${i.daysLeft} дн.`;
  return `действует до ${contractDateRu(i.validUntil)}`;
}
/** Статус для показа: действующий, но просроченный — «Истёк». */
function contractEffectiveLabel(c){
  if(!c) return '';
  if(c.status==='active'&&contractExpiryInfo(c).state==='expired') return 'Истёк';
  return contractStatusLabel(c.status);
}
/** 14.12 (Евгений): у заказчика одновременно — только ОДИН действующий договор перевозки.
 *  Новый действующий договор перевозки автоматически закрывает прежний («Расторгнут»). */
function enforceSingleActiveCarriageContract(c){
  if(!c||c.type!=='carriage'||c.status!=='active'||c.parentContractId||c.orderId||!c.counterpartyId) return;
  (state.contracts||[]).forEach(x=>{
    if(!x||x.id===c.id||x.counterpartyId!==c.counterpartyId) return;
    if(x.type!=='carriage'||x.status!=='active'||x.parentContractId||x.orderId) return;
    if(c.ourCompanyId&&x.ourCompanyId&&c.ourCompanyId!==x.ourCompanyId) return;
    x.status='terminated';
    x.updatedAt=new Date().toISOString();
  });
}
/** Договоры, требующие внимания (истекают ≤30 дн. или уже истекли) — для напоминаний логисту/руководителю. */
function contractsExpiringSoon(days, now){
  ensureContractsState();
  const lim=days==null?30:+days;
  return (state.contracts||[]).filter(c=>{
    if(!c||c.status!=='active'||c.orderId) return false;
    const i=contractExpiryInfo(c, now);
    return i.state==='expired'||(i.state==='expiring'&&i.daysLeft<=lim);
  }).sort((a,b)=>String(a.validUntil).localeCompare(String(b.validUntil)));
}
function resolveOurCompanyIdForSpace(spaceId){
  if(typeof ownCompanyForSpaceId==='function'&&spaceId){
    const co=ownCompanyForSpaceId(spaceId);
    if(co) return co.id;
  }
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  return my&&my.id||null;
}
function resolveExecutorOurCompanyIdForOrder(order){
  if(!order) return null;
  if(order.ownCompanyId) return order.ownCompanyId;
  const sid=order.partnerSpaceId||order.spaceId||null;
  return resolveOurCompanyIdForSpace(sid);
}
function mainCarrierContractsForOurCompany(carrierId, ourCompanyId){
  if(!carrierId) return [];
  return contractsForCounterparty(carrierId).filter(c=>!c.parentContractId&&(!ourCompanyId||c.ourCompanyId===ourCompanyId));
}
function findOrCreateMainCarrierContract(carrierId, ourCompanyId, spaceId){
  if(!carrierId||!ourCompanyId) return null;
  const list=mainCarrierContractsForOurCompany(carrierId, ourCompanyId);
  let parent=list.find(c=>c.status==='active')||list[0]||null;
  if(!parent) parent=createMainContractDraft({counterpartyId:carrierId, ourCompanyId, spaceId});
  return parent;
}
function frameworkStatusToContract(st){
  if(st==='signed') return 'active';
  if(st==='pending'||st==='pending_sign') return 'draft';
  return 'draft';
}
