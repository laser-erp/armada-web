/* Автоподбор ТС → поля заявки заказчика (Евгений 24.11: автоподбор — для заказчика, цена по тарифу перевозчика).
 * Класс записывается кодами кабинета заказчика (CUST_*_VEHICLE_TYPES, CUST_PACKAGING_TYPES, CUST_LOAD_METHODS),
 * дальше цену считает существующий suggestCustomerOrderPrice → findTariffRuleForOrder (правило «тип кузова + тоннаж»). */
const VAP_CUST_TYPE={ kab07:'van', cmf15:'metal', prom3:'van', prom5:'van', tent15:'tent', tent3:'tent', tent5:'tent', tent10:'tent', tent20:'tent',
  iso3:'isotherm', iso5:'isotherm', iso20:'isotherm', ref15:'reefer', ref3:'reefer', ref5:'reefer', ref20:'reefer',
  board15:'board', board5:'board', board10:'board', shal20:'shalanda', dump10:'dump', dump20:'dump', dump30:'dump', tral40:'platform', kmu5:'manipulator' };
const VAP_CUST_PACK={ pallets:'pallets', boxes:'boxes', bigbag:'other', long:'other', bulk:'bulk', machinery:'oversize' };
const VAP_CUST_LOAD={ rear:'rear', side:'side', top:'top', tailLift:'tail_lift' };
/** Поля черновика заявки по выбранному классу и грузу. */
function vapOrderFields(cls, cargo){
  if(!cls) return {};
  const g=cargo||{};
  const pallets=typeof vapEuroPallets==='function'?vapEuroPallets(g.pallets):0;
  const f={
    vehicleTypeIds:[VAP_CUST_TYPE[cls.id]||cls.body],
    reqPayloadTons:cls.t,
    reqLengthM:cls.L||null, reqWidthM:cls.W||null, reqHeightM:cls.H||null,
    cargoPackaging:VAP_CUST_PACK[g.packaging]||'other',
    loadingMethods:g.loading&&VAP_CUST_LOAD[g.loading]?[VAP_CUST_LOAD[g.loading]]:[],
    unloadingMethods:g.loading==='tailLift'?['tail_lift']:[],
    cargoWeightKg:+g.weightKg||null,
    cargoVolumeM3:+g.volumeM3||null,
    cargoPlaces:pallets?Math.ceil(pallets):null,
    vehicleAutopick:{ classId:cls.id, label:cls.label, approx:!!g.approx, at:new Date().toISOString() }
  };
  /* Температура — полями формы заказчика (cargoTempFromC/ToC), диапазоны из ТЗ. */
  if(g.temp==='cold'){ f.cargoTempFromC=-25; f.cargoTempToC=5; } else if(g.temp==='plus'){ f.cargoTempFromC=2; f.cargoTempToC=15; }
  if(g.needCrane) f.needCrane=true;
  return f;
}
