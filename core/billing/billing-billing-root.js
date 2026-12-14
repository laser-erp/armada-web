/* Функции из billing.js (billingRoot, billingPlan, isOperatorSpace, addDaysIso …) — перенесено без изменений, фаза 7.4. Грузится ДО billing.js. */

function billingRoot(){
  if(!state.billing || typeof state.billing!=='object') state.billing={spaces:{}};
  if(!state.billing.spaces || typeof state.billing.spaces!=='object') state.billing.spaces={};
  return state.billing;
}

function billingPlan(planId){
  return BILLING_PLANS[planId] || BILLING_PLANS.start;
}

function isOperatorSpace(space){
  if(!space) return false;
  const nm=(space.name||'').trim().toLowerCase();
  return BILLING_OPERATOR_SPACE_NAMES.has(nm);
}

function addDaysIso(fromIso, days){
  const d=new Date(fromIso||Date.now());
  d.setDate(d.getDate()+days);
  return d.toISOString();
}

function normalizeSpaceBilling(raw, space){
  const planId=raw&&raw.planId && BILLING_PLANS[raw.planId] ? raw.planId : 'start';
  const plan=billingPlan(planId);
  const created=space&&space.createdAt || raw&&raw.createdAt || new Date().toISOString();
  const trialEndsAt=raw&&raw.trialEndsAt || addDaysIso(created, BILLING_TRIAL_DAYS);
  const subscriptionEndsAt=raw&&raw.subscriptionEndsAt || null;
  const graceEndsAt=raw&&raw.graceEndsAt || null;
  const commissionRate=raw&&raw.commissionRate!=null ? +raw.commissionRate : plan.commissionRate;
  return {
    planId,
    trialEndsAt,
    subscriptionEndsAt,
    graceEndsAt,
    status:raw&&raw.status || 'trial',
    balance:Number(raw&&raw.balance)||0,
    commissionRate,
    commissionMin:Number(raw&&raw.commissionMin)||BILLING_COMMISSION_MIN,
    commissionCap:Number(raw&&raw.commissionCap)||BILLING_COMMISSION_CAP,
    exchangeEnabled:raw&&raw.exchangeEnabled!=null ? !!raw.exchangeEnabled : plan.exchange,
    etrnEnabled:raw&&raw.etrnEnabled!=null ? !!raw.etrnEnabled : !!plan.etrn,
    addonDrivers:Number(raw&&raw.addonDrivers)||0,
    addonVehicles:Number(raw&&raw.addonVehicles)||0,
    manualPayments:Array.isArray(raw&&raw.manualPayments)?raw.manualPayments:[],
    ledger:Array.isArray(raw&&raw.ledger)?raw.ledger:[],
    paymentProvider:raw&&raw.paymentProvider || 'manual',
    lastPaymentAt:raw&&raw.lastPaymentAt || null,
    createdAt:created
  };
}

function getBillingForSpace(spaceId){
  if(!spaceId) return null;
  const root=billingRoot();
  const space=findSpaceById(spaceId);
  if(!root.spaces[spaceId]){
    root.spaces[spaceId]=normalizeSpaceBilling(null, space);
  } else {
    root.spaces[spaceId]=normalizeSpaceBilling(root.spaces[spaceId], space);
  }
  return root.spaces[spaceId];
}

function migrateBilling(){
  billingRoot();
  let changed=false;
  (state.spaces||[]).forEach(sp=>{
    const before=JSON.stringify(state.billing.spaces[sp.id]);
    getBillingForSpace(sp.id);
    if(JSON.stringify(state.billing.spaces[sp.id])!==before) changed=true;
  });
  return changed;
}

function billingLimitsForSpace(spaceId){
  const b=getBillingForSpace(spaceId);
  const plan=billingPlan(b.planId);
  const drivers=(plan.drivers!=null?plan.drivers:999)+(b.addonDrivers||0);
  const vehicles=(plan.vehicles!=null?plan.vehicles:999)+(b.addonVehicles||0);
  const admins=plan.admins!=null?plan.admins:999;
  return {drivers, vehicles, admins, plan, billing:b};
}

function billingUsageForSpace(spaceId){
  const drivers=(state.drivers||[]).filter(d=>d.spaceId===spaceId).length;
  const vehicles=(state.vehicles||[]).filter(v=>v.spaceId===spaceId).length;
  /* Решение 18.11 (Евгений «да делай»): лимит тарифа — только логисты. Руководитель кабинета (space.adminId) — бесплатно;
     механик, медик, бухгалтер (штатные или по договору) — без лимита. admins = логисты (имя поля прежнее — для проверок тарифа). */
  const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  const headId=sp&&sp.adminId;
  const staff=(state.admins||[]).filter(a=>a&&a.spaceId===spaceId&&!a.isSuper);
  const isLogist=a=>a.id!==headId&&!['mechanic','medical','accountant'].includes(String(a.staffRole||'logist').toLowerCase());
  const admins=staff.filter(isLogist).length;
  return {drivers, vehicles, admins, logists:admins, staffTotal:staff.length};
}

function resolveBillingStatus(spaceId){
  const b=getBillingForSpace(spaceId);
  const now=Date.now();
  const trialEnd=new Date(b.trialEndsAt).getTime();
  const subEnd=b.subscriptionEndsAt ? new Date(b.subscriptionEndsAt).getTime() : null;
  const graceEnd=b.graceEndsAt ? new Date(b.graceEndsAt).getTime() : null;
  if(b.status==='suspended') return 'suspended';
  if(subEnd && subEnd>now) return 'active';
  if(now<=trialEnd) return 'trial';
  if(graceEnd && graceEnd>now) return 'grace';
  if(b.status==='active' && subEnd && subEnd<=now){
    if(!b.graceEndsAt) b.graceEndsAt=addDaysIso(new Date().toISOString(), BILLING_GRACE_DAYS);
    if(new Date(b.graceEndsAt).getTime()>now) return 'grace';
  }
  return 'readonly';
}

function billingCanWrite(spaceId){
  if(!spaceId) return {ok:true};
  const st=resolveBillingStatus(spaceId);
  if(st==='trial' || st==='active' || st==='grace') return {ok:true, status:st};
  if(st==='suspended') return {ok:false, status:st, message:'Подписка приостановлена. Свяжитесь с оператором платформы.'};
  return {ok:false, status:st, message:'Период оплаты истёк — режим только просмотра. Оплатите подписку или продлите пилот.'};
}

function billingCanUseExchange(spaceId){
  const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  if(sp&&typeof cabinetModuleEnabledForUi==='function'&&!cabinetModuleEnabledForUi('exchange',sp)){
    return {ok:false, message:'Модуль «Биржа» выключен для этого кабинета.'};
  }
  if(sp&&typeof isOwnerDriverProductSpace==='function'&&isOwnerDriverProductSpace(sp)){
    if(typeof spaceModuleEnabled==='function'&&!spaceModuleEnabled(sp,'exchange')){
      return {ok:false, message:'Биржа доступна на тарифе «Средний». Чтобы сменить тариф, обратитесь к администратору.'};
    }
    if(typeof ownerSubscriptionStatusForSpace==='function'){
      const sub=ownerSubscriptionStatusForSpace(sp);
      if(sub.phase==='expired'){
        return {ok:false, message:'Подписка закончилась. Обратитесь к администратору для продления.'};
      }
    }
    return {ok:true};
  }
  const b=getBillingForSpace(spaceId);
  const st=resolveBillingStatus(spaceId);
  if(st==='readonly' || st==='suspended') return {ok:false, message:'Биржа отключена — оплатите подписку или продлите пилот.'};
  if(!b.exchangeEnabled) return {ok:false, message:'Биржа не включена в тариф. Перейдите на «Бизнес» или «Биржа Lite».'};
  return {ok:true};
}

function billingCanExport(spaceId){
  const st=resolveBillingStatus(spaceId);
  if(st==='grace') return {ok:false, message:'Экспорт отключён в период grace — оплатите подписку.'};
  if(st==='readonly' || st==='suspended') return {ok:false, message:'Экспорт недоступен — оплатите подписку.'};
  return {ok:true};
}

/** ЭТрН обязателен в рейсе (подписи T1–T4): только если в тарифе включён etrnEnabled (тариф «Старт» — нет). */
function billingEtrnMandatoryForSpace(spaceId){
  if(!spaceId||typeof getBillingForSpace!=='function') return false;
  const b=getBillingForSpace(spaceId);
  return !!(b&&b.etrnEnabled);
}

function billingCanUseTnPrint(spaceId){
  const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  if(sp&&typeof cabinetFunctionEnabledForUi==='function'&&!cabinetFunctionEnabledForUi('docs','tn_print',sp)){
    return {ok:false, message:'Функция «Печать ТН» выключена для этого кабинета.'};
  }
  return {ok:true};
}

function billingCanUseDocsExport1c(spaceId){
  const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  if(sp&&typeof cabinetFunctionEnabledForUi==='function'&&!cabinetFunctionEnabledForUi('docs','export_1c',sp)){
    return {ok:false, message:'Функция «Выгрузка в 1С» выключена для этого кабинета.'};
  }
  const ex=billingCanExport(spaceId);
  if(!ex.ok) return ex;
  return {ok:true};
}

function billingCanUseEtrn(spaceId){
  const sp=typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  if(sp&&typeof cabinetFunctionEnabledForUi==='function'&&!cabinetFunctionEnabledForUi('docs','etrn_flow',sp)){
    return {ok:false, message:'Функция «ЭТрН» выключена для этого кабинета.'};
  }
  const b=getBillingForSpace(spaceId);
  const st=resolveBillingStatus(spaceId);
  if(st==='trial') return {ok:true};
  if(st==='readonly' || st==='suspended') return {ok:false, message:'ЭТрН недоступен — оплатите подписку.'};
  if(st==='grace') return {ok:false, message:'ЭТрН отключён в grace — оплатите подписку.'};
  if(!b.etrnEnabled) return {ok:false, message:'ЭТрН в тарифе «Бизнес» и выше (оператор ЭПД — отдельно).'};
  return {ok:true};
}

function normalizePortalBillingRaw(billingSpace, space){
  const raw=billingSpace&&typeof billingSpace==='object'?{...billingSpace}:{};
  const planId=raw.planId&&BILLING_PLANS[raw.planId]?raw.planId:'start';
  if(!raw.planId) raw.planId=planId;
  const created=space&&space.createdAt||raw.createdAt||new Date().toISOString();
  if(!raw.trialEndsAt) raw.trialEndsAt=addDaysIso(created, BILLING_TRIAL_DAYS);
  if(!raw.status||raw.status==='readonly'){
    const st=resolveBillingStatus(Object.assign({}, raw, {planId}));
    if(st==='readonly'&&!raw.subscriptionEndsAt) raw.status='trial';
  }
  return raw;
}
