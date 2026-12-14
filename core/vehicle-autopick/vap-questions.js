/* Наводящие вопросы вместо веса и объёма (Евгений 24.11: «может нужно ему задавать наводящие вопросы?»).
 * Дерево: ответ ведёт к следующему вопросу; каждый ответ добавляет к грузу типовые грузы (vap-presets) или поля.
 * vapQuestionNext(answers) → { q, options:[{id,label}] } | null (вопросы кончились);
 * vapCargoFromAnswers(answers) → груз для vapPick (approx:true). answers = [{ q:id, a:id }]. */
const VAP_Q={
  what:{ q:'Что везёте?', options:[['move','Переезд'],['build','Стройматериалы'],['pallets','Товар на паллетах'],['boxes','Коробки'],['things','Мебель, техника'],['long','Длинное (трубы, доски)'],['bulk','Сыпучее (песок, щебень)'],['food','Продукты']] },
  rooms:{ q:'Сколько комнат?', options:[['room','Одна комната'],['flat1','1-комнатная'],['flat2','2-комнатная'],['flat3','3-комнатная и больше']] },
  heavy:{ q:'Есть пианино, сейф или большой шкаф?', options:[['piano','Пианино / сейф'],['wardrobe','Большой шкаф'],['none','Нет']] },
  buildWhat:{ q:'Что именно?', options:[['brickpal','Кирпич / блоки на поддонах'],['cement','Цемент, смеси в мешках'],['gkl','Гипсокартон, листы'],['rebar','Арматура, профиль'],['bigbag','Песок, щебень в биг-бэгах']] },
  qtyPal:{ q:'Сколько поддонов?', options:[['1','1'],['2','2'],['4','3–4'],['8','5–8'],['16','больше 8']] },
  qtyBags:{ q:'Сколько мешков?', options:[['10','до 10'],['30','до 30'],['60','до 60'],['120','больше 60']] },
  qtySheets:{ q:'Сколько листов?', options:[['20','до 20'],['50','до 50'],['100','до 100'],['200','больше 100']] },
  palWeight:{ q:'Сколько весит одна паллета?', options:[['300','До 300 кг — одежда, пластик, тара'],['600','До 600 кг — продукты, бытовая химия, посуда'],['1000','До 1 т — напитки, плитка, цемент']] },
  palSize:{ q:'Паллеты какие?', options:[['euro','Обычные (евро 1,2×0,8)'],['fin','Финские (1,2×1,0)'],['euro','Не знаю']] },
  qtyBoxes:{ q:'Сколько коробок примерно?', options:[['10','до 10'],['30','до 30'],['80','до 80'],['200','больше 80']] },
  boxSize:{ q:'Какого размера коробки?', options:[['s','Как из-под обуви'],['m','Как из-под микроволновки'],['l','Большие, как из-под телевизора']] },
  thingsWhat:{ q:'Что из вещей? (можно по одной)', options:[['fridge','Холодильник'],['washer','Стиральная машина'],['sofa','Диван'],['wardrobe','Шкаф'],['done','Всё, больше ничего']], multi:true },
  longLen:{ q:'Длина самого длинного?', options:[['3','до 3 м'],['6','до 6 м'],['12','до 12 м']] },
  tons:{ q:'Сколько примерно весит всё вместе?', options:VAP_WEIGHT_RANGES.map(([l,kg])=>[String(kg),l]) },
  cubes:{ q:'Сколько кубов или тонн?', options:[['5000','до 5 т (3 куба)'],['10000','до 10 т (6 кубов)'],['20000','до 20 т (12 кубов)'],['30000','до 30 т (18 кубов)']] },
  cold:{ q:'Нужен холод?', options:[['cold','Да, охлаждение / заморозка'],['plus','Только чтобы не замёрзло'],['none','Нет']] },
  crane:{ q:'Есть погрузчик или кран на загрузке и выгрузке?', options:[['both','Есть и там, и там'],['load','Только на загрузке'],['unload','Только на выгрузке'],['none','Нигде нет']] },
  craneNeed:{ q:'Где нечем — что нужно?', options:[['lift','Гидроборт'],['kmu','Манипулятор'],['hands','Справимся руками']] }
};
const VAP_FLOW={ move:['rooms','heavy'], build:['buildWhat','QTY','crane'], pallets:['qtyPal','palSize','palWeight','crane'], boxes:['qtyBoxes','boxSize'],
  things:['thingsWhat'], long:['longLen','tons','crane'], bulk:['cubes'], food:['qtyPal','palSize','palWeight','cold','crane'] };
const VAP_BUILD_QTY={ brickpal:'qtyPal', cement:'qtyBags', gkl:'qtySheets', rebar:'tons', bigbag:'qtyPal' };
function vapAns(answers,q){ const a=(answers||[]).filter(x=>x.q===q); return a.length?a[a.length-1].a:null; }
/** Погрузчик спрашиваем только для тяжёлого: паллеты, кирпич, биг-бэги, длинное от 1 т; руками — не спрашиваем. */
function vapNeedsCraneQ(answers){
  const w=vapAns(answers,'what');
  if(w==='pallets'||w==='food') return true;
  if(w==='build') return ['brickpal','bigbag','rebar'].includes(vapAns(answers,'buildWhat'));
  if(w==='long') return (+vapAns(answers,'tons')||0)>=1000;
  return false;
}
function vapQuestionNext(answers){
  const what=vapAns(answers,'what'); if(!what) return vapQ('what');
  const flow=VAP_FLOW[what]||[];
  for(const step of flow){
    const q=step==='QTY'?VAP_BUILD_QTY[vapAns(answers,'buildWhat')]:step;
    if(!q) continue;
    if(q==='crane'){
      if(!vapNeedsCraneQ(answers)) continue;
      const c=vapAns(answers,'crane'); if(!c) return vapQ('crane');
      if(c!=='both'&&!vapAns(answers,'craneNeed')) return vapQ('craneNeed');
      continue;
    }
    if(VAP_Q[q].multi){ if(vapAns(answers,q)!=='done') return vapQ(q); continue; }
    if(!vapAns(answers,q)) return vapQ(q);
  }
  return null;
}
function vapQ(id){ return { id, q:VAP_Q[id].q, options:VAP_Q[id].options.map(([v,l])=>({ id:v, label:l })) }; }
function vapCargoFromAnswers(answers){
  const what=vapAns(answers,'what'); const items=[]; const a=q=>vapAns(answers,q);
  let extra={};
  if(what==='move'){ items.push({ id:a('rooms')||'flat1', qty:1 }); if(a('heavy')&&a('heavy')!=='none') items.push({ id:a('heavy'), qty:1 }); }
  if(what==='build'){ const w=a('buildWhat'); const q=VAP_BUILD_QTY[w];
    if(w==='rebar') extra={ packaging:'long', maxL:6, weightKg:+a('tons')||1500, longKind:'арматура' };
    else items.push({ id:w==='bigbag'?'bigbag':w, qty:+a(q)||1 }); }
  if(what==='pallets'||what==='food'){ const n=+a('qtyPal')||1; extra={ packaging:'pallets', pallets:{ [a('palSize')==='fin'?'fin':'euro']:n }, weightKg:n*(+a('palWeight')||600) }; }
  if(what==='boxes'){ const m3={ s:0.02, m:0.06, l:0.2 }[a('boxSize')||'m']; const n=+a('qtyBoxes')||10; extra={ packaging:'boxes', volumeM3:+(n*m3).toFixed(2), weightKg:Math.round(n*m3*150) }; }
  if(what==='things') (answers||[]).filter(x=>x.q==='thingsWhat'&&x.a!=='done').forEach(x=>items.push({ id:x.a, qty:1 }));
  if(what==='long') extra={ packaging:'long', maxL:+a('longLen')||6, weightKg:+a('tons')||1500 };
  if(what==='bulk') extra={ packaging:'bulk', loading:'self', weightKg:+a('cubes')||10000 };
  const g=Object.assign(vapCargoFromPresets(items), extra, { approx:true });
  /* Вес из ответа «до …» (паллеты по весу, тонны, кубы) — верхняя граница. */
  if(['pallets','food','long','bulk'].includes(what)||(what==='build'&&vapAns(answers,'buildWhat')==='rebar')) g.weightIsMax=true;
  if(what==='food') g.temp=a('cold')||'none';
  const cr=a('crane');
  if(cr&&cr!=='both'&&vapNeedsCraneQ(answers)){
    const need=a('craneNeed');
    if(need==='kmu') g.needCrane=true;
    if(need==='lift') g.loading='tailLift';
    g.craneWhere={ load:'на выгрузке', unload:'на загрузке', none:'на загрузке и выгрузке' }[cr];
  }
  return g;
}
