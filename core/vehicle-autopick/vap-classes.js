/* Автоподбор ТС по грузу (ТЗ Евгения 23.11: docs/ТЗ/АВТОПОДБОР_ТС_ПО_ГРУЗУ.md), часть 1 — классификатор кузовов.
 * Класс = тип кузова + типовой размер. «Газель» — размер 1,5 т, а не кузов: бывает фургон ЦМФ, тент, борт, реф (Евгений 24.11). Габариты — ориентиры из ТЗ (м), pallets — евро-паллет 1.2×0.8.
 * body — id типа в приложении (tent/board/reefer/dump/shalanda/manipulator/tral), чтобы подбор совпадал с заявкой и тарифами.
 * load: какие способы погрузки допускает кузов; temp: none | plus (изотерма) | cold (реф). */
const VAP_CLASSES=[
  // А. Закрытые
  { id:'kab07', label:'Каблук 0,7 т (Ларгус, ВИС, Кангу, Кадди)', group:'closed', body:'tent', t:0.7, L:1.8, W:1.4, H:1.2, pallets:1, load:['rear'] },
  { id:'cmf15', label:'Фургон ЦМФ 1,5 т (Газель)', group:'closed', body:'tent', t:1.5, L:3.0, W:1.8, H:1.8, pallets:4, load:['rear'], tailLift:true },
  { id:'prom3', label:'Промтоварный 3 т', group:'closed', body:'tent', t:3, L:4.2, W:2.1, H:2.2, pallets:6, load:['rear'], tailLift:true },
  { id:'prom5', label:'Промтоварный 5 т', group:'closed', body:'tent', t:5, L:6.2, W:2.45, H:2.4, pallets:15, load:['rear'], tailLift:true },
  { id:'tent15', label:'Тент 1,5 т (Газель)', group:'closed', body:'tent', t:1.5, L:3.0, W:2.0, H:2.0, pallets:4, load:['rear','side','top'], tailLift:true },
  { id:'tent3', label:'Тент 3 т', group:'closed', body:'tent', t:3, L:4.2, W:2.2, H:2.2, pallets:6, load:['rear','side','top'], tailLift:true },
  { id:'tent5', label:'Тент 5 т', group:'closed', body:'tent', t:5, L:6.2, W:2.45, H:2.4, pallets:15, load:['rear','side','top'], tailLift:true },
  { id:'tent10', label:'Тент 10 т', group:'closed', body:'tent', t:10, L:7.5, W:2.45, H:2.6, pallets:18, load:['rear','side','top'], tailLift:true },
  { id:'tent20', label:'Еврофура (тент 20 т)', group:'closed', body:'tent', t:20, L:13.6, W:2.45, H:2.7, pallets:33, load:['rear','side','top'] },
  { id:'iso3', label:'Изотерма 3 т', group:'closed', body:'tent', t:3, L:4.2, W:2.1, H:2.2, pallets:6, load:['rear'], temp:'plus', tailLift:true },
  { id:'iso5', label:'Изотерма 5 т', group:'closed', body:'tent', t:5, L:6.2, W:2.45, H:2.4, pallets:15, load:['rear'], temp:'plus', tailLift:true },
  { id:'iso20', label:'Изотерма 20 т', group:'closed', body:'tent', t:20, L:13.6, W:2.45, H:2.6, pallets:33, load:['rear'], temp:'plus' },
  { id:'ref15', label:'Рефрижератор 1,5 т (Газель)', group:'closed', body:'reefer', t:1.5, L:3.0, W:2.0, H:2.0, pallets:4, load:['rear'], temp:'cold', tailLift:true },
  { id:'ref3', label:'Рефрижератор 3 т', group:'closed', body:'reefer', t:3, L:4.2, W:2.1, H:2.2, pallets:6, load:['rear'], temp:'cold', tailLift:true },
  { id:'ref5', label:'Рефрижератор 5 т', group:'closed', body:'reefer', t:5, L:6.2, W:2.45, H:2.4, pallets:15, load:['rear'], temp:'cold', tailLift:true },
  { id:'ref20', label:'Рефрижератор 20 т', group:'closed', body:'reefer', t:20, L:13.6, W:2.45, H:2.6, pallets:33, load:['rear'], temp:'cold' },
  // Б. Открытые
  { id:'board15', label:'Бортовой 1,5 т (Газель)', group:'open', body:'board', t:1.5, L:3.0, W:2.0, H:2.5, pallets:4, load:['rear','side','top'] },
  { id:'board5', label:'Бортовой 5 т', group:'open', body:'board', t:5, L:6.2, W:2.4, H:2.5, pallets:14, load:['rear','side','top'] },
  { id:'board10', label:'Бортовой 10 т', group:'open', body:'board', t:10, L:8.0, W:2.45, H:2.5, pallets:18, load:['rear','side','top'], tailLift:true },
  { id:'shal20', label:'Длинномер / шаланда 20 т', group:'open', body:'shalanda', t:20, L:13.6, W:2.45, H:2.5, pallets:33, load:['rear','side','top'] },
  { id:'dump10', label:'Самосвал 10 т (8 м³)', group:'open', body:'dump', t:10, m3:8, load:['self'], bulkOnly:true },
  { id:'dump20', label:'Самосвал 20 т (16 м³)', group:'open', body:'dump', t:20, m3:16, load:['self'], bulkOnly:true },
  { id:'dump30', label:'Самосвал-тонар 30 т (25 м³)', group:'open', body:'dump', t:30, m3:25, load:['self'], bulkOnly:true },
  { id:'tral40', label:'Трал 40 т', group:'open', body:'tral', t:40, L:13.6, W:3.0, H:3.5, deck:0.8, load:['rear','side','top'], oversize:true },
  // В. Спецтехника
  { id:'kmu5', label:'Кран-манипулятор (КМУ) 5 т', group:'special', body:'manipulator', t:5, L:6.0, W:2.4, H:2.5, pallets:12, load:['rear','side','top'], crane:true }
];
/** Евро-паллет в одной паллете другого вида (по площади пола). */
const VAP_PALLET_EURO={ euro:1, fin:1.25, us:1.5 };
const VAP_GROUP_LABEL={ closed:'Все закрытые', open:'Все открытые', special:'Спецтехника' };
/** Объём кузова, м³ (у самосвала задан, у остальных — Д×Ш×В). */
function vapClassVolume(c){ return c.m3!=null?c.m3:+(c.L*c.W*c.H).toFixed(1); }
