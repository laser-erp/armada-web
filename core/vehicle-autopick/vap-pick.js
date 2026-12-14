/* Автоподбор ТС по грузу, часть 1 — алгоритм из ТЗ (раздел 3) по шагам; чистая функция, без экрана.
 * cargo: { weightKg, volumeM3, maxL, maxW, maxH, packaging, pallets:{euro,fin,us}, temp, loading, bodyGroup, longKind }
 *   packaging: pallets | boxes | bigbag | long | bulk | machinery | liquid
 *   temp: none | plus | cold;  loading: rear | side | top | self | tailLift;  bodyGroup: closed | open | special | <id класса>
 *   approx: true — вес/объём примерные (типовые грузы или «до … т»): запас 20% и предупреждение
 *   needCrane: true — на точке нет крана/погрузчика, грузит перевозчик (тогда КМУ)
 * Ответ: { ok, best, byBody:[класс на каждый тип кузова], excluded:[{id,label,reason}], warnings:[], split, error } */
function vapEuroPallets(p){
  if(!p) return 0;
  return Object.keys(VAP_PALLET_EURO).reduce((s,k)=>s+(+p[k]||0)*VAP_PALLET_EURO[k],0);
}
/** Шаги 1–3: почему класс не годится по виду груза (или '' — годится). */
function vapRuleReason(c, g){
  const t=g.temp||'none';
  if(t==='cold'&&c.temp!=='cold') return 'нужен холод — только рефрижератор';
  if(t==='plus'&&!c.temp) return 'нужна температура — реф или изотерма';
  if(g.packaging==='bulk'&&!c.bulkOnly) return 'сыпучий груз — только самосвал';
  if(g.packaging!=='bulk'&&c.bulkOnly) return 'самосвал — только для сыпучего с саморазгрузкой';
  if(g.oversize&&!c.oversize) return 'негабарит — нужен трал';
  if(c.id==='shal20'&&!(g.maxL>=6.5||g.weightKg>10000)) return 'шаланда — для длины от 6,5 м или веса больше 10 т';
  if(!g.oversize&&c.oversize&&g.packaging!=='machinery') return 'трал — только для негабарита и техники';
  if(c.crane&&!g.needCrane&&g.bodyGroup!=='special'&&g.bodyGroup!==c.body) return 'манипулятор — только если на точке нет крана/погрузчика';
  if(g.needCrane&&!c.crane) return 'на точке нет крана — нужен манипулятор';
  const ld=g.loading||'rear';
  if(ld==='tailLift'){ if(!c.tailLift) return 'нужен гидроборт'; }
  else if(ld!=='self'&&!c.load.includes(ld)) return ld==='top'?'верхняя погрузка невозможна':'боковая погрузка невозможна';
  if(g.bodyGroup){
    if(VAP_GROUP_LABEL[g.bodyGroup]){ if(c.group!==g.bodyGroup) return 'не из выбранной категории'; }
    else if(c.body!==g.bodyGroup&&c.id!==g.bodyGroup) return 'не выбранный тип кузова';
  }
  return '';
}
/** Шаг 4: помещается ли груз (вес, габариты, паллеты, объём). */
function vapFitReason(c, g){
  const tons=(+g.weightKg||0)/1000;
  if(tons>c.t) return `вес ${tons} т больше ${c.t} т`;
  if(c.L!=null){
    if(g.maxL>c.L) return `длина ${g.maxL} м больше кузова ${c.L} м`;
    if(g.maxW>c.W) return `ширина ${g.maxW} м больше кузова ${c.W} м`;
    if(g.maxH>c.H) return `высота ${g.maxH} м больше кузова ${c.H} м`;
  }
  const pal=vapEuroPallets(g.pallets);
  if(pal>0&&c.pallets!=null&&pal>c.pallets) return `паллет ${pal} больше ${c.pallets}`;
  if(!pal&&g.volumeM3>0&&g.volumeM3*1.15>vapClassVolume(c)) return `объём ${g.volumeM3} м³ (+15%) не входит`;
  return '';
}
function vapNormalize(cargo){
  const g=Object.assign({}, cargo||{});
  g.weightKg=+g.weightKg||0;
  ['volumeM3','maxL','maxW','maxH'].forEach(k=>{ g[k]=+g[k]||0; });
  /* «Примерно» (заказчик не знает точно): запас 20% по весу и объёму. */
  /* weightIsMax — вес из ответа «до … кг/т» уже верхняя граница: запас по весу не добавляем (Евгений 24.11: «8 палет не мало для 10 тонн?»). */
  if(g.approx){ if(!g.weightIsMax) g.weightKg=Math.round(g.weightKg*1.2); g.volumeM3=+(g.volumeM3*1.2).toFixed(2); }
  if(g.packaging==='machinery'||g.maxH>2.7||g.maxW>2.55||(g.packaging!=='bulk'&&g.weightKg>22000)) g.oversize=true;
  if(g.packaging==='long'&&g.maxL>=6.5&&!g.bodyGroup) g.bodyGroup='open';
  return g;
}
function vapPick(cargo){
  const g=vapNormalize(cargo);
  if(g.packaging==='liquid') return { ok:false, error:'Наливной груз — нужна цистерна, в автоподбор не входит', byBody:[], excluded:[], warnings:[] };
  const excluded=[], fit=[], heavy=[];
  VAP_CLASSES.forEach(c=>{
    const r=vapRuleReason(c,g); if(r){ excluded.push({id:c.id,label:c.label,reason:r}); return; }
    const f=vapFitReason(c,g); if(f){ excluded.push({id:c.id,label:c.label,reason:f}); if(/^вес/.test(f)) heavy.push(c); return; }
    fit.push(c);
  });
  /* Шаг 5: минимально достаточный класс — по тоннажу; при равном — привычный кузов для этого груза, затем меньший объём. */
  const pref=c=>{ const openFirst=g.packaging==='long'||g.packaging==='machinery'||g.loading==='side'||g.loading==='top'; return ((openFirst?c.group!=='open':c.group!=='closed')?1:0)+(c.temp&&(g.temp||'none')==='none'?2:0); };
  fit.sort((a,b)=>a.t-b.t||pref(a)-pref(b)||vapClassVolume(a)-vapClassVolume(b));
  const byBody=[]; const seen=new Set();
  /* Без требования к температуре реф и изотерма — в конце списка с пометкой (Евгений 24.11: не исключать — часто свободны). */
  const plain=(g.temp||'none')==='none'&&fit.some(c=>!c.temp);
  fit.forEach(c=>{ const k=c.group+':'+(c.temp||'')+':'+c.body+':'+(c.id.replace(/\d+$/,'')); if(!seen.has(k)){ seen.add(k); byBody.push(c); } });
  let split=null;
  if(!fit.length&&heavy.length){
    const big=heavy.slice().sort((a,b)=>b.t-a.t)[0];
    const n=Math.ceil(g.weightKg/1000/big.t);
    split={ count:n, cls:big, text:`Одна машина не вмещает — ${n} × ${big.label}` };
  }
  const list=plain?byBody.filter(c=>!c.temp).concat(byBody.filter(c=>c.temp).map(c=>Object.assign({},c,{ note:'можно, если свободен (обычно дороже)' }))):byBody;
  return { ok:fit.length>0||!!split, best:fit[0]||null, byBody:list, excluded, warnings:vapWarnings(g, fit[0]||split&&split.cls, byBody), split, error:'' };
}
/** Краевые случаи ТЗ (раздел 4). */
function vapWarnings(g, c, list){
  const hasTent=(list||[]).some(x=>x.body==='tent');
  const w=[];
  if(g.approx) w.push((g.weightIsMax?'Вес — по верхней границе ответа, объём ориентировочно':'Вес и объём ориентировочно (взят запас 20%)')+' — уточнить на погрузке, цена может измениться');
  if(!c) return w;
  const tons=g.weightKg/1000;
  if(c.t===20&&tons>=18&&tons<=22) w.push('18–22 т на 20-тонной машине — проверить распределение веса по осям');
  if(g.packaging==='long'&&c.group==='open'&&/труб|лес|брус|пилом/i.test(g.longKind||'')) w.push('Трубы / лес на открытой машине — нужны коники и ремни');
  if(g.loading==='tailLift') w.push('Нужен гидроборт'+(g.craneWhere?' (нечем '+g.craneWhere.replace('на ','грузить на ').replace('грузить на выгрузке','выгружать')+')':'')+' — указать в заявке перевозчику');
  if(g.needCrane&&g.craneWhere) w.push('Манипулятор: погрузчика нет '+g.craneWhere);
  if(g.loading==='top'&&hasTent) w.push('Верхняя погрузка в тент — только растентовка или сдвижная крыша');
  if(g.loading==='side'&&hasTent) w.push('Боковая погрузка в тент — только штора');
  return w;
}
