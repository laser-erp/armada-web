/* Автоподбор ТС, когда заказчик не знает вес и объём (Евгений 24.11): типовые грузы и «примерно».
 * Вес — кг, объём — м³ на одну штуку/единицу; цифры — ориентиры (переезды: с упаковкой, без разборки мебели). */
const VAP_PRESETS=[
  { id:'room', group:'Переезд', label:'Комната', kg:300, m3:6, packaging:'boxes' },
  { id:'flat1', group:'Переезд', label:'1-комнатная квартира', kg:800, m3:12, packaging:'boxes' },
  { id:'flat2', group:'Переезд', label:'2-комнатная квартира', kg:1500, m3:20, packaging:'boxes' },
  { id:'flat3', group:'Переезд', label:'3-комнатная квартира', kg:2500, m3:30, packaging:'boxes' },
  { id:'office', group:'Переезд', label:'Офис, рабочее место', kg:120, m3:1.5, packaging:'boxes' },
  { id:'fridge', group:'Вещи', label:'Холодильник', kg:80, m3:1.0, packaging:'boxes', maxH:1.9 },
  { id:'washer', group:'Вещи', label:'Стиральная машина', kg:70, m3:0.4, packaging:'boxes' },
  { id:'sofa', group:'Вещи', label:'Диван', kg:70, m3:2.0, packaging:'boxes', maxL:2.2 },
  { id:'wardrobe', group:'Вещи', label:'Шкаф (в сборе)', kg:100, m3:1.8, packaging:'boxes', maxH:2.2 },
  { id:'piano', group:'Вещи', label:'Пианино', kg:250, m3:1.2, packaging:'boxes' },
  { id:'cement', group:'Стройка', label:'Мешок цемента 50 кг', kg:50, m3:0.035, packaging:'boxes' },
  { id:'brickpal', group:'Стройка', label:'Поддон кирпича', kg:1300, m3:1.2, packaging:'pallets', pallet:'euro' },
  { id:'gkl', group:'Стройка', label:'Лист гипсокартона 2,5 м', kg:25, m3:0.03, packaging:'long', maxL:2.5 },
  { id:'bigbag', group:'Стройка', label:'Биг-бэг (песок, щебень)', kg:1000, m3:0.8, packaging:'bigbag' },
  { id:'box', group:'Места', label:'Коробка средняя 60×40×40', kg:15, m3:0.1, packaging:'boxes' },
  { id:'pallet', group:'Места', label:'Паллета с грузом (вес не знаю)', kg:500, m3:1.5, packaging:'pallets', pallet:'euro' }
];
/** Вес «примерно» — кнопки; берём верхнюю границу. */
const VAP_WEIGHT_RANGES=[['до 300 кг',300],['до 700 кг',700],['до 1,5 т',1500],['до 3 т',3000],['до 5 т',5000],['до 10 т',10000],['до 20 т',20000]];
/** Объём «понятными словами» — по самому вместительному кузову в этом размере, м³. */
const VAP_VOLUME_WORDS=[['Влезет в легковую',1],['Влезет в каблук',2.6],['Влезет в Газель',9],['Влезет в пятитонник',30],['Нужна фура',80]];
/** Сложить типовые грузы: items = [{id, qty}] → груз для vapPick с пометкой approx. */
function vapCargoFromPresets(items){
  const g={ weightKg:0, volumeM3:0, maxL:0, maxW:0, maxH:0, pallets:{ euro:0 }, approx:true, packaging:'boxes' };
  const kinds=new Set();
  (items||[]).forEach(it=>{
    const p=VAP_PRESETS.find(x=>x.id===it.id); const n=Math.max(0,+it.qty||0); if(!p||!n) return;
    g.weightKg+=p.kg*n; kinds.add(p.packaging);
    if(p.pallet) g.pallets.euro+=n; else g.volumeM3+=p.m3*n;
    if(p.maxL>g.maxL) g.maxL=p.maxL; if(p.maxH>g.maxH) g.maxH=p.maxH;
  });
  if(kinds.size===1) g.packaging=[...kinds][0];
  else if(kinds.has('pallets')) g.packaging='pallets';
  g.volumeM3=+g.volumeM3.toFixed(2);
  return g;
}
