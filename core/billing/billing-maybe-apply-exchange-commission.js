/* Функции из billing.js (maybeApplyExchangeCommission, onOrderClosedBilling, recordManualPayment, setSpaceBillingPlan …) — перенесено без изменений, фаза 7.4. Грузится ДО billing.js. */

function maybeApplyExchangeCommission(order){
  if(!order || !isExchangeDealOrder(order)) return false;
  if(!orderClosedForBilling(order)) return false;
  const spaceId=exchangeCommissionSpaceId(order);
  if(!spaceId) return false;
  const space=findSpaceById(spaceId);
  if(isOperatorSpace(space)) {
    order.exchangeCommissionApplied=true;
    order.exchangeCommissionAmount=0;
    order.exchangeCommissionSpaceId=spaceId;
    return true;
  }
  const billing=getBillingForSpace(spaceId);
  const amount=calcExchangeCommissionAmount(order, billing);
  if(amount<=0){
    order.exchangeCommissionApplied=true;
    return true;
  }
  billing.balance=(Number(billing.balance)||0)-amount;
  const entry={
    id:uuid(),
    type:'exchange_commission',
    amount:-amount,
    at:order.closedAt || new Date().toISOString(),
    orderId:order.id,
    orderSeq:order.sequentialNumber,
    base:billingOrderCommissionBase(order),
    rate:billing.commissionRate,
    note:`Комиссия биржи №${order.sequentialNumber||'—'}`
  };
  billing.ledger=(billing.ledger||[]).concat([entry]);
  order.exchangeCommissionApplied=true;
  order.exchangeCommissionAmount=amount;
  order.exchangeCommissionSpaceId=spaceId;
  bumpDataEpoch('exchange-commission');
  return true;
}

function onOrderClosedBilling(order){
  if(!order) return false;
  let changed=false;
  if(maybeApplyExchangeCommission(order)) changed=true;
  if(typeof reconcileCustomerSupplementInvoice==='function'&&reconcileCustomerSupplementInvoice(order)) changed=true;
  return changed;
}

function recordManualPayment(spaceId, amountRub, note, recordedBy){
  const b=getBillingForSpace(spaceId);
  const amt=Math.round(+amountRub);
  if(!(amt>0)) return false;
  const at=new Date().toISOString();
  const pay={
    id:uuid(), amount:amt, at, note:String(note||'').trim(),
    recordedBy:recordedBy||null, provider:'manual'
  };
  b.manualPayments=(b.manualPayments||[]).concat([pay]);
  b.balance=(Number(b.balance)||0)+amt;
  b.lastPaymentAt=at;
  b.ledger=(b.ledger||[]).concat([{
    id:uuid(), type:'manual_payment', amount:amt, at, note:pay.note||'Ручная оплата', paymentId:pay.id
  }]);
  const months=Math.round(amt/(billingPlan(b.planId).priceMonthly||2990));
  if(months>=1){
    const base=b.subscriptionEndsAt && new Date(b.subscriptionEndsAt).getTime()>Date.now()
      ? b.subscriptionEndsAt : new Date().toISOString();
    b.subscriptionEndsAt=addDaysIso(base, months*30);
    b.status='active';
    b.graceEndsAt=null;
  }
  bumpDataEpoch('manual-payment');
  return true;
}

function setSpaceBillingPlan(spaceId, planId, opts){
  const b=getBillingForSpace(spaceId);
  if(!BILLING_PLANS[planId]) return false;
  b.planId=planId;
  const plan=billingPlan(planId);
  b.exchangeEnabled=plan.exchange;
  b.etrnEnabled=!!plan.etrn;
  if(plan.commissionRate!=null) b.commissionRate=plan.commissionRate;
  if(opts&&opts.trialEndsAt) b.trialEndsAt=opts.trialEndsAt;
  if(opts&&opts.subscriptionEndsAt) b.subscriptionEndsAt=opts.subscriptionEndsAt;
  if(opts&&opts.status) b.status=opts.status;
  bumpDataEpoch('billing-plan');
  return true;
}

/** Пилот: тариф «Бизнес», биржа и ЭТрН на время trial. */
function bootstrapPilotSpace(spaceId, opts){
  opts=opts||{};
  if(!spaceId) return false;
  const planId=opts.planId||'business';
  if(!BILLING_PLANS[planId]) return false;
  const extendDays=opts.extendDays!=null?opts.extendDays:BILLING_TRIAL_DAYS;
  setSpaceBillingPlan(spaceId, planId, {status:'trial'});
  const b=getBillingForSpace(spaceId);
  if(b){
    b.exchangeEnabled=true;
    b.etrnEnabled=true;
  }
  if(extendDays>0) extendSpaceTrial(spaceId, extendDays);
  bumpDataEpoch('bootstrap-pilot');
  return true;
}

function extendSpaceTrial(spaceId, days){
  const b=getBillingForSpace(spaceId);
  const base=new Date(b.trialEndsAt).getTime()>Date.now() ? b.trialEndsAt : new Date().toISOString();
  b.trialEndsAt=addDaysIso(base, days||BILLING_TRIAL_DAYS);
  b.status='trial';
  bumpDataEpoch('billing-trial-extend');
  return true;
}

function formatRub(n){
  const v=Math.round(+n||0);
  return v.toLocaleString('ru-RU')+' ₽';
}
function formatBillingDate(iso){
  if(!iso) return '—';
  try{
    return new Date(iso).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'});
  }catch(_){ return String(iso); }
}

function billingStatusLabel(st){
  if(st==='trial') return 'Пилот';
  if(st==='active') return 'Активна';
  if(st==='grace') return 'Grace (7 дн.)';
  if(st==='readonly') return 'Только просмотр';
  if(st==='suspended') return 'Приостановлена';
  return st||'—';
}

function billingBannerForAdmin(){
  const sid=currentSpaceId();
  if(!sid || (currentAdmin&&currentAdmin.isSuper)) return '';
  const st=resolveBillingStatus(sid);
  const b=getBillingForSpace(sid);
  const lim=billingLimitsForSpace(sid);
  const use=billingUsageForSpace(sid);
  const parts=[];
  parts.push(`Тариф: ${lim.plan.name} · ${billingStatusLabel(st)}`);
  if(st==='trial') parts.push(`пилот до ${formatBillingDate(b.trialEndsAt)}`);
  if(b.subscriptionEndsAt && st==='active') parts.push(`оплачено до ${formatBillingDate(b.subscriptionEndsAt)}`);
  if(b.balance<0) parts.push(`комиссия биржи: ${formatRub(-b.balance)}`);
  if(use.drivers>=lim.drivers || use.vehicles>=lim.vehicles) parts.push('лимит парка');
  if(st==='readonly' || st==='grace') parts.push('создание заказов ограничено');
  const et=billingCanUseEtrn(sid);
  if(et.ok && typeof epdSpaceForSpaceId==='function'){
    const epd=epdSpaceForSpaceId(sid);
    const epdLbl=typeof epdSpaceStatusLabel==='function'?epdSpaceStatusLabel(epd.status):'';
    parts.push(`ЭТрН Контур: ${epdLbl||'ждём boxId'}`);
  }
  return parts.join(' · ');
}

/** M3 stub: webhook ЮKassa / Тинькофф → обновление planId (см. docs/PAYMENT_INTEGRATION.md) */
function processPaymentWebhook(payload){
  if(typeof currentAdmin==='undefined' || !currentAdmin || !currentAdmin.isSuper){
    return {ok:false, error:'stub: только супер-админ до P1 server webhook'};
  }
  if(!payload||typeof payload!=='object') return {ok:false, error:'empty payload'};
  const spaceId=payload.spaceId || payload.metadata&&payload.metadata.spaceId;
  const amount=+(payload.amount||payload.object&&payload.object.amount&&payload.object.amount.value)||0;
  const provider=payload.provider || 'yukassa';
  if(!spaceId) return {ok:false, error:'spaceId required'};
  const b=getBillingForSpace(spaceId);
  const pay={
    id:payload.id||uuid(),
    amount:Math.round(amount),
    at:payload.at||new Date().toISOString(),
    note:`Автооплата (${provider})`,
    recordedBy:'webhook',
    provider
  };
  if(!(pay.amount>0)) return {ok:false, error:'amount required'};
  b.manualPayments=(b.manualPayments||[]).concat([pay]);
  b.balance=(Number(b.balance)||0)+pay.amount;
  b.lastPaymentAt=pay.at;
  b.paymentProvider=provider;
  b.ledger=(b.ledger||[]).concat([{
    id:uuid(), type:'payment_webhook', amount:pay.amount, at:pay.at, note:pay.note, paymentId:pay.id
  }]);
  if(payload.planId && BILLING_PLANS[payload.planId]) setSpaceBillingPlan(spaceId, payload.planId);
  const months=Math.max(1, Math.round(pay.amount/(billingPlan(b.planId).priceMonthly||2990)));
  const base=b.subscriptionEndsAt && new Date(b.subscriptionEndsAt).getTime()>Date.now()
    ? b.subscriptionEndsAt : new Date().toISOString();
  b.subscriptionEndsAt=addDaysIso(base, months*30);
  b.status='active';
  b.graceEndsAt=null;
  bumpDataEpoch('payment-webhook');
  return {ok:true, spaceId, amount:pay.amount, subscriptionEndsAt:b.subscriptionEndsAt};
}
