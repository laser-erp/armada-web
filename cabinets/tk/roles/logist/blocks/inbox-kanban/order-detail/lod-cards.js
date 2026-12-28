/* Карточный вид заявки: 4 карточки + компактные модалки. Поля остаются теми же DOM-элементами,
   поэтому сохранение, блокировки и обработчики не меняются. */
function logistOrderDetailCardsInit(o,id){
  const root=[...document.querySelectorAll('.admin-order-wide-root')].find(r=>r.getBoundingClientRect().width>0);
  if(!root||root.dataset.otaCards==='1') return;
  const main=root.querySelector('.admin-order-wide-main');
  const aside=root.querySelector('.admin-order-wide-aside');
  const cols=root.querySelector(':scope > .admin-order-wide-cols');
  const head=root.querySelector('.admin-order-head-bar');
  if(!main||!head) return;
  root.dataset.otaCards='1';

  const titleOf=s=>((s&&s.querySelector(':scope > summary, :scope > h2')||{}).textContent||'').trim();
  const cleanTitle=s=>titleOf(s).replace(/^\d+\.\s*/,'');
  const mkCard=(title,nodes,extraClass)=>{
    const sec=document.createElement('section');
    sec.className='form-section'+(extraClass?' '+extraClass:'');
    sec.innerHTML=`<h2 class="form-section-title">${esc(title)}</h2><div class="form-fields"></div>`;
    const dst=sec.querySelector(':scope > .form-fields');
    nodes.forEach(n=>{ if(n) dst.appendChild(n); });
    return sec;
  };
  const asSection=s=>{
    if(!s||s.tagName!=='DETAILS') return s;
    const sec=document.createElement('section');
    sec.className=String(s.className||'').replace(/\badmin-order-fold\b/g,'').trim();
    sec.id=s.id||'';
    sec.innerHTML=`<h2 class="form-section-title">${esc(titleOf(s))}</h2>`;
    [...s.children].forEach(ch=>{ if(ch.tagName!=='SUMMARY') sec.appendChild(ch); });
    return sec;
  };

  // Собираем ВСЕ секции формы (main + aside, включая вложенные advanced-блоки), без дублей.
  const collectSections=container=>{
    if(!container) return [];
    const all=[...container.querySelectorAll('.form-section')];
    return all.filter(s=>{
      const ancestor=s.parentElement&&s.parentElement.closest('.form-section');
      return !ancestor;
    });
  };
  let all=[...collectSections(main),...collectSections(aside)];
  const seen=new Set();
  all=all.filter(s=>{
    const key=s.id?('id:'+s.id):('t:'+titleOf(s));
    if(seen.has(key)){ s.remove(); return false; }
    seen.add(key); return true;
  });

  const lockBar=main.querySelector('#closed-order-lock-bar');
  const driverWarn=main.querySelector('.drv-docs-warn');
  const etrnCheck=aside?aside.querySelector(':scope > .etrn-checklist'):root.querySelector('.etrn-checklist');

  // Разбиваем длинные секции на две/три карточки, как в макете.
  const replaceSection=(oldSec,newSecs)=>{
    if(!oldSec) return;
    all=all.filter(s=>s!==oldSec);
    oldSec.remove();
    newSecs.filter(Boolean).forEach(s=>all.push(s));
  };

  let routeLeft=null,routeRight=null,customerLeft=null,customerMid=null;
  const route=all.find(s=>titleOf(s).includes('Маршрут'));
  if(route){
    const ff=route.querySelector(':scope > .form-fields');
    if(ff){
      const kids=[...ff.children];
      const cg=ff.querySelector('#d-consignee-name');
      let idx=cg&&cg.closest('.form-pair')?kids.indexOf(cg.closest('.form-pair')):-1;
      if(idx<0) idx=Math.ceil(kids.length/2);
      routeLeft=mkCard('Рейс',kids.slice(0,idx));
      routeRight=mkCard('Грузополучатель',kids.slice(idx));
      replaceSection(route,[routeLeft,routeRight]);
    }
  }
  const customer=all.find(s=>titleOf(s).includes('Заказчик')&&!titleOf(s).includes('Тип'));
  if(customer){
    const ff=customer.querySelector(':scope > .form-fields');
    if(ff){
      const kids=[...ff.children];
      const innWrap=ff.querySelector('#d-customer-inn-wrap');
      let idx=innWrap?kids.indexOf(innWrap)+1:-1;
      if(idx<0) idx=Math.ceil(kids.length/2);
      customerLeft=mkCard('Заказчик',kids.slice(0,idx));
      customerMid=mkCard('Контакт и перевозчик',kids.slice(idx));
      replaceSection(customer,[customerLeft,customerMid]);
    }
  }
  // Остальные details → обычные секции-карточки.
  all=all.map(s=>{
    if(s.tagName!=='DETAILS') return s;
    const sec=asSection(s);
    s.remove();
    return sec;
  });

  let remaining=all.slice();
  const take=s=>{ if(!s)return null; remaining=remaining.filter(x=>x!==s); return s; };
  const takeTitle=(t,exact)=>{
    const s=remaining.find(x=>{const xT=titleOf(x); return exact?xT===t:xT.includes(t);});
    return take(s);
  };
  const takeId=(idv)=>{
    const s=remaining.find(x=>x.id===idv);
    return take(s);
  };

  const routeL=take(routeLeft), routeR=take(routeRight);
  const custL=take(customerLeft), custM=take(customerMid);
  const contracts=takeId('order-contracts-section')||takeTitle('Договоры');
  const cargo=takeTitle('Груз');
  const carrier=takeTitle('Перевозчик / водитель / авто');
  const money=takeTitle('Деньги');
  const drvText=takeId('order-drv-docs-text');
  const drvFiles=takeId('order-drv-docs-files');
  const tariff=takeTitle('Тариф клиенту');
  const rates=takeTitle('Ставки и ЗП');
  const totals=takeTitle('Итоги');
  const svodka=takeTitle('Сводка рейса');
  const docs=takeId('order-docs-section');
  let invoicePayments=takeTitle('Оплаты по счёту');
  try{
    const hasInv=(typeof findInvoiceByOrderId==='function'&&findInvoiceByOrderId(o.id))||(typeof findSupplementInvoiceByOrderId==='function'&&findSupplementInvoiceByOrderId(o.id));
    if(invoicePayments&&!hasInv&&invoicePayments.textContent.trim()==='Оплаты по счёту'){ invoicePayments.remove(); invoicePayments=null; }
  }catch(_){}
  const invoiceBlock=takeTitle('Счёт заказчику');
  const etrn=takeId('etrn-section');
  let ezzNode=null;
  if(o.ezz){ ezzNode=document.createElement('section'); ezzNode.className='form-section'; ezzNode.id='ezz-section'; ezzNode.innerHTML=typeof orderEzzBlockHtml==='function'?orderEzzBlockHtml(o):''; }
  const crew=takeTitle('Замены водителя и машины');

  // Всё, что не попало в известные группы, не теряем: уйдёт в «Дополнительно».
  const extra=remaining.slice();
  remaining=[];

  // --- Верхняя полоса фактов ---
  const pricePair=typeof adminOrderLogistPricePair==='function'?adminOrderLogistPricePair(o):null;
  const priceClient=(typeof orderClientPayable==='function'&&(o.priceForClient!=null||o.price!=null))?orderClientPayable(o):(o.priceForClient??o.price??(pricePair?pricePair.client:null)); const econ=typeof orderDayEconFor==='function'?orderDayEconFor(o.id):null;
  const priceCarrier=o.priceForCarrier??o.carrierPrice??(pricePair?pricePair.carrier:null);
  const inn=o.customerInn||((findCompanyById(o.customerId)||{}).inn)||'';
  const cargoRaw=String(o.cargoDescription||(typeof orderCargoPlain==='function'?orderCargoPlain(o):'')||'');
  const cargoText=cargoRaw.split(',')[0].trim();
  const cargoPlaces=o.cargoPlaces!=null?String(o.cargoPlaces):((cargoRaw.match(/(\d+)\s*мест/i)||[])[1]||'');
  const cargoLabel=[cargoText,cargoPlaces&&(cargoPlaces+' мест')].filter(Boolean).join(' · ')||'—';
  const driverName=typeof adminDetailDisplayDriver==='function'?adminDetailDisplayDriver(o):(o.driverName||'');
  const plate=typeof adminDetailDisplayPlate==='function'?adminDetailDisplayPlate(o):(o.vehiclePlate||'');
  const driverDocs=typeof orderDriverDocsStatus==='function'?orderDriverDocsStatus(o):'—'; // 24.12: по заказу, а не по DOM-полю (закрытый заказ давал «неполные»)
  let docsStatus='—';
  try{
    if(typeof ensureOrderDocs==='function') ensureOrderDocs(o);
    const kinds=typeof DOC_KINDS!=='undefined'?DOC_KINDS:[];
    if(kinds.length){
      const list=kinds.map(k=>o.docs&&o.docs[k.id]||{status:'draft'});
      docsStatus=list.every(d=>d.status==='signed')?'готовы':'неполные';
    }
  }catch(_){}
  const m=(k,v,warn)=>`<div class="m${warn?' warn':''}"><span>${esc(k)}</span><b>${esc(v||'—')}</b></div>`;
  const fmtMoney=v=>(v==null||v===''||Number.isNaN(Number(v)))?'—':(Number(v).toLocaleString('ru-RU')+' ₽');
  const strip=document.createElement('div');
  strip.className='metric-strip ota-rich-facts'+(etrnCheck?'':' ota-rich-facts--no-etrn');
  strip.innerHTML=m('Заказчик',o.customer)+m('Груз',cargoLabel)+m('Документы водителя',driverDocs,driverDocs==='неполные')+
    m('Оплата',fmtMoney(priceClient)+(o.executorType==='own'?'':(priceCarrier!=null?' / '+fmtMoney(priceCarrier):'')));
  if(etrnCheck){
    // original checklist becomes the fifth tile, right of Оплата
    const step=etrnCheck.querySelector('.etrn-check-step');
    if(step) step.textContent='ЭТрН: '+(step.textContent||'закрыт').trim();
    etrnCheck.classList.add('etrn-checklist--compact');
    etrnCheck.setAttribute('role','button'); etrnCheck.tabIndex=0; etrnCheck.title='Открыть ЭТрН';
    strip.appendChild(etrnCheck);
  }
  if(o.ezz&&typeof orderEzzChecklistHtml==='function'){
    const ezzTmp=document.createElement('div'); ezzTmp.innerHTML=orderEzzChecklistHtml(o);
    const ezzStripEl=ezzTmp.firstElementChild; if(ezzStripEl) strip.appendChild(ezzStripEl);
  }
  const hint=head.querySelector('.admin-order-head-warn, .admin-order-head-hint');
  head.insertBefore(strip,hint||null);

  // --- Модалка: группы/табы ---
  const orderNo=typeof adminOrderNumberTitle==='function'?adminOrderNumberTitle(o):'';
  const subBase=orderNo?('Заказ '+orderNo):'Заявка';
  const groups={
    route:{title:'Рейс',sub:subBase+' · маршрут, время, водитель и авто',tabs:[]},
    customer:{title:'Заказчик',sub:subBase+' · заказчик и договор',tabs:[]},
    cargo:{title:'Груз и ТС',sub:subBase+' · груз и требования к ТС',tabs:[]},
    money:{title:'Деньги и документы',sub:subBase+' · оплата и документы',tabs:[]},
    ezz:{title:'ЭЗЗ',sub:subBase+' · заказ-заявка и подписи',tabs:[]},
    etrn:{title:'ЭТрН',sub:subBase+' · титулы и подписание',tabs:[]}
  };
  const addTab=(g,label,cols)=>{ const clean=cols.map(c=>({cls:c.cls,nodes:c.nodes.filter(Boolean)})).filter(c=>c.nodes.length); if(clean.length) groups[g].tabs.push({label,cols:clean}); };

  addTab('route','Рейс',[
    {cls:'admin-order-wide-main',nodes:[routeL]},
    {cls:'admin-order-wide-main',nodes:[routeR]}
  ]);
  if(carrier) addTab('route','Водитель и авто',[
    {cls:'admin-order-wide-main',nodes:[carrier]}
  ]);
  if(svodka||crew) addTab('route','Сводка и смены',[
    {cls:'admin-order-wide-main',nodes:[svodka]},
    {cls:'admin-order-wide-main',nodes:[crew]}
  ]);
  addTab('customer','Заказчик',[
    {cls:'admin-order-wide-main',nodes:[custL]},
    {cls:'admin-order-wide-main',nodes:[custM]},
    {cls:'admin-order-wide-main',nodes:[contracts]}
  ]);
  addTab('cargo','Груз',[
    {cls:'admin-order-wide-main',nodes:[cargo]}
  ]);
  if(drvText||drvFiles) addTab('cargo','Документы водителя',[
    {cls:'admin-order-wide-main',nodes:[drvText]},
    {cls:'admin-order-wide-main',nodes:[drvFiles]}
  ]);
  addTab('money','Оплата и документы',[
    {cls:'admin-order-wide-main',nodes:[money,invoiceBlock,invoicePayments]},
    {cls:'admin-order-wide-aside',nodes:[docs]}
  ]);
  if(tariff||rates||totals) addTab('money','Тариф и ставки',[
    {cls:'admin-order-wide-main',nodes:[tariff]},
    {cls:'admin-order-wide-main',nodes:[rates]},
    {cls:'admin-order-wide-main',nodes:[totals]}
  ]);
  if(typeof logistOrderMoneyCheckNode==='function') addTab('money','Итоги',[{cls:'admin-order-wide-main',nodes:[logistOrderMoneyCheckNode(o)]}]);
  if(typeof logistOrderTimeStatusesNode==='function') addTab('money','Время по статусам',[{cls:'admin-order-wide-main',nodes:[logistOrderTimeStatusesNode(o)]}]);
  if(extra.length) addTab('money','Дополнительно',[{cls:'admin-order-wide-main',nodes:extra}]);
  addTab('ezz','ЭЗЗ',[{cls:'admin-order-wide-main',nodes:[ezzNode]}]);
  addTab('etrn','Титулы',[{cls:'admin-order-wide-main',nodes:[etrn]}]);

  // --- Собираем модалку ---
  const overlay=document.createElement('div'); overlay.className='ota-modal-overlay'; overlay.hidden=true;
  const modal=document.createElement('div'); modal.className='ota-modal';
  modal.innerHTML=`<div class="ota-modal-head"><div><h2 id="ota-modal-title"></h2><p id="ota-modal-sub"></p></div><button type="button" class="ota-modal-close" aria-label="Закрыть">×</button></div><div class="ota-modal-body"><div class="ota-modal-panes"></div></div><div class="ota-modal-foot"><button type="button" class="primary" id="ota-modal-save">Сохранить</button><button type="button" class="secondary" id="ota-modal-done">Закрыть</button></div>`;
  overlay.appendChild(modal);
  const panes=modal.querySelector('.ota-modal-panes');
  const groupEls={};
  Object.keys(groups).forEach(kind=>{
    const g=groups[kind]; if(!g.tabs.length) return;
    const pane=document.createElement('div'); pane.className='ota-pane'; pane.dataset.group=kind; pane.hidden=true;
    if(g.tabs.length>1){
      const tabs=document.createElement('div'); tabs.className='ota-tabs';
      g.tabs.forEach((t,ti)=>{
        const b=document.createElement('button'); b.type='button'; b.className='ota-tab'+(ti===0?' on':''); b.dataset.otaTab=String(ti);
        b.innerHTML=`<span class="ota-tab-full">${esc(t.label)}</span><span class="ota-tab-short">${esc(String(t.label).split(' ')[0])}</span>`; // 24.12: на телефоне — сегменты в ряд, короткая подпись
        tabs.appendChild(b);
      });
      pane.appendChild(tabs);
    }
    g.tabs.forEach((t,ti)=>{
      const tp=document.createElement('div'); tp.className='ota-tab-pane'; tp.dataset.otaTabPane=String(ti); tp.hidden=ti!==0;
      const grid=document.createElement('div'); grid.className='ota-grid admin-order-blocks cols-'+t.cols.length+((kind==='money'&&t.label==='Оплата и документы')?' ota-grid-money':'');
      t.cols.forEach(c=>{
        const col=document.createElement('div'); col.className='ota-col '+c.cls;
        c.nodes.forEach(n=>col.appendChild(n));
        grid.appendChild(col);
      });
      tp.appendChild(grid); pane.appendChild(tp);
    });
    panes.appendChild(pane); groupEls[kind]=pane;
  });
  // tabs wiring inside each group
  panes.querySelectorAll('.ota-pane').forEach(pane=>{
    pane.querySelectorAll('.ota-tab').forEach(btn=>{
      btn.onclick=()=>{
        const idx=btn.dataset.otaTab;
        pane.querySelectorAll('.ota-tab').forEach(x=>x.classList.toggle('on',x===btn));
        pane.querySelectorAll(':scope > .ota-tab-pane').forEach(tp=>{ tp.hidden=tp.dataset.otaTabPane!==idx; });
      };
    });
  });
  const openGroup=kind=>{
    const pane=groupEls[kind]; if(!pane) return;
    const g=groups[kind];
    modal.classList.toggle('ota-modal--ezz', kind==='ezz');
    const titleEl=modal.querySelector('#ota-modal-title'); if(titleEl) titleEl.textContent=g.title;
    const subEl=modal.querySelector('#ota-modal-sub'); if(subEl) subEl.textContent=g.sub;
    panes.querySelectorAll('.ota-pane').forEach(p=>{ p.hidden=p!==pane; });
    const first=pane.querySelector('.ota-tab'); if(first) first.click();
    const saveBtn=modal.querySelector('#ota-modal-save');
    const save=$('detail-save');
    if(saveBtn) saveBtn.style.display=(save&&save.style.display!=='none')?'':'none';
    overlay.hidden=false;
  };
  const closeModal=()=>{ overlay.hidden=true; };
  modal.querySelector('.ota-modal-close').onclick=closeModal;
  modal.querySelector('#ota-modal-done').onclick=closeModal;
  modal.querySelector('#ota-modal-save').onclick=()=>{ const s=$('detail-save'); if(s) s.click(); };
  overlay.addEventListener('click',e=>{ if(e.target===overlay) closeModal(); });
  if(window._otaCardsEsc) document.removeEventListener('keydown',window._otaCardsEsc);
  window._otaCardsEsc=e=>{ if(e.key==='Escape'&&!overlay.hidden) closeModal(); };
  document.addEventListener('keydown',window._otaCardsEsc,{passive:true});
  if(etrnCheck){
    const openEtrn=()=>openGroup('etrn');
    etrnCheck.addEventListener('click',openEtrn);
    etrnCheck.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openEtrn(); } });
  }
  const ezzCheckEl=root.querySelector('.ezz-facts');
  if(ezzCheckEl){
    const openEzz=()=>openGroup('ezz');
    ezzCheckEl.addEventListener('click',openEzz);
    ezzCheckEl.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openEzz(); } });
  }
  if(ezzNode&&typeof orderEzzWire==='function') orderEzzWire(ezzNode, o, { reload: ()=>{ if(typeof openDetail==='function') openDetail(o.id); } });

  // --- Карточки ---
  const cards=document.createElement('div'); cards.className='ota-cards-grid admin-order-wide-main';
  const card=(title,group,metrics,hint)=>`<section class="form-section ota-card" data-ota-group="${esc(group)}" role="button" tabindex="0"><h2 class="form-section-title">${esc(title)}</h2><div class="metric-strip">${metrics}</div><p class="form-section-hint">${hint} <span style="color:var(--accent)">Открыть раздел →</span></p></section>`;
  const vehicleAt=o.vehicleAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.vehicleAt):'—';
  const freeAt=typeof orderFreeAtText==='function'?orderFreeAtText(o):(o.freeAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.freeAt):'—');
  const routeTxt=typeof routeText==='function'?routeText(o):'—';
  let contractTxt=o.ezzContract||'';
  if(!contractTxt){try{const sel=$('d-main-contract'); if(sel&&sel.selectedOptions&&sel.selectedOptions[0]) contractTxt=sel.selectedOptions[0].textContent.trim()||'';}catch(_){}}
  contractTxt=contractTxt||'—';
  const paymentTxt=o.paymentTerms?String(o.paymentTerms):(typeof paymentFormLabel==='function'?paymentFormLabel(o):'—');
  const bodyTxt=(o.reqBodyType&&typeof bodyTypeLabel==='function'?bodyTypeLabel(o.reqBodyType):'')||'';
  const dims=[o.reqPayloadTons,o.reqLengthM,o.reqWidthM,o.reqHeightM].filter(x=>x!=null&&x!=='').join(' × ');
  cards.innerHTML=
    card('Рейс','route',m('Подача',vehicleAt)+m('Освобождение',freeAt)+m('Водитель',driverName)+m('ТС',plate),esc(routeTxt))+
    card('Заказчик','customer',m('Заказчик',o.customer)+m('ИНН',inn)+m('Договор',contractTxt)+m('Оплата',paymentTxt),'Основной договор: '+esc(contractTxt))+
    card('Груз и ТС','cargo',m('Груз',cargoText||'—')+m('Мест',cargoPlaces||'—')+m('Вес',o.cargoWeightKg!=null?Number(o.cargoWeightKg).toLocaleString('ru-RU')+' кг':'—')+m('Кузов',bodyTxt||'—'),dims?('Требования: '+esc(dims)):'Требования к ТС')+
    card('Деньги и документы','money',(o.executorType==='own'?m('Клиенту',fmtMoney(priceClient))+m('Расходы',fmtMoney(econ?econ.expenses:(typeof metrics==='function'&&metrics(o)||{}).totalCost))+m('Прибыль',fmtMoney(econ?econ.profit:(typeof metrics==='function'&&metrics(o)||{}).netProfit)):m('Клиенту',fmtMoney(priceClient))+m('Перевозчику',fmtMoney(priceCarrier))+m('Наценка',priceClient!=null&&priceCarrier!=null?fmt(Math.round((Number(priceClient)-Number(priceCarrier))*100)/100)+' ₽':'—'))+m('Документы',docsStatus,docsStatus==='неполные'),'Счёт/акт и документы');
  // lock-bar: оставляем возможность «Открыть для исправления», но компактно и в карточном виде
  if(lockBar){
    const note=lockBar.querySelector('p'); if(note) note.textContent='Заявка закрыта — только просмотр.';
    lockBar.classList.add('ota-lock-note');
    root.insertBefore(lockBar,cols||null);
  }
  root.insertBefore(cards,cols||null);
  root.appendChild(overlay);
  cards.querySelectorAll('.ota-card').forEach(c=>{
    c.addEventListener('click',()=>openGroup(c.dataset.otaGroup));
    c.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openGroup(c.dataset.otaGroup); } });
  });
  if(cols) cols.classList.add('ota-legacy-hidden');
}
