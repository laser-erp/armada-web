/* АРМАДА billing: тарифы, лимиты, комиссия биржи, ручная оплата (M0) */
const BILLING_TRIAL_DAYS=30;
const BILLING_GRACE_DAYS=7;
const BILLING_COMMISSION_MIN=500;
const BILLING_COMMISSION_CAP=15000;
const BILLING_ADDON_PRICE=990;
const BILLING_ADDON_UNITS=5;

const BILLING_PLANS={
  start:{
    id:'start', name:'Старт', priceMonthly:2990, priceYearly:30600,
    drivers:3, vehicles:3, admins:1, exchange:false, etrn:false, commissionRate:0
  },
  business:{
    id:'business', name:'Бизнес', priceMonthly:7990, priceYearly:81500,
    drivers:10, vehicles:10, admins:2, exchange:true, etrn:true, commissionRate:0.04
  },
  pro:{
    id:'pro', name:'Профи', priceMonthly:14990, priceYearly:153000,
    drivers:25, vehicles:25, admins:5, exchange:true, etrn:true, commissionRate:0.04
  },
  corporate:{
    id:'corporate', name:'Корпорат', priceMonthly:25000, priceYearly:null,
    drivers:null, vehicles:null, admins:null, exchange:true, etrn:true, commissionRate:0.03
  },
  exchange_lite:{
    id:'exchange_lite', name:'Биржа Lite', priceMonthly:1990, priceYearly:null,
    drivers:0, vehicles:0, admins:1, exchange:true, etrn:false, commissionRate:0.05
  }
};

/** Оператор платформы — 0% комиссии на свои сделки в экосистеме */
const BILLING_OPERATOR_SPACE_NAMES=new Set(['ооо «армада»','ооо армада','армада']);

if(typeof migrateBilling==='function') migrateBilling();
