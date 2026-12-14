/* Кабинет ТК (admin): finFilterNum, finTariffRuleFromDomBox, finTariffRuleMatchesFilter … — перенесено из admin.js без изменений, фаза 7.4. */
function finFilterNum(raw){
  const v=String(raw||'').trim().replace(',','.');
  if(v==='') return null;
  const n=+v;
  return Number.isNaN(n)?null:n;
}
function finTariffRuleFromDomBox(box){
  const num=sel=>{
    const el=box.querySelector(sel);
    const raw=(el&&el.value||'').trim().replace(',','.');
    if(raw==='') return 0;
    const n=+raw;
    return Number.isNaN(n)?0:n;
  };
  const bodyEl=box.querySelector('[data-fin-body]');
  const len=num('[data-fin-len]');
  const lto=num('[data-fin-lto]');
  return {
    id:box.dataset.ruleId||'',
    bodyTypeId:(bodyEl&&bodyEl.value||'').trim(),
    payloadFromTons:num('[data-fin-from]'),
    payloadToTons:num('[data-fin-to]'),
    lengthFromM:len,
    lengthToM:lto>0?lto:len,
    widthM:num('[data-fin-w]'),
    heightM:num('[data-fin-h]')
  };
}
function finTariffRuleMatchesFilter(rule, f){
  if(!f) return true;
  if(f.group&&typeof tariffRuleUiGroup==='function'){
    if(tariffRuleUiGroup(rule.bodyTypeId).key!==f.group) return false;
  }
  const len=+(rule.lengthFromM||0)||+(rule.lengthToM||0);
  if(f.lenMin!=null&&len<f.lenMin) return false;
  if(f.lenMax!=null&&len>f.lenMax) return false;
  if(f.wMin!=null&&(+(rule.widthM||0)||0)<f.wMin) return false;
  if(f.wMax!=null&&+(rule.widthM||0)>f.wMax) return false;
  if(f.hMin!=null&&(+(rule.heightM||0)||0)<f.hMin) return false;
  if(f.hMax!=null&&+(rule.heightM||0)>f.hMax) return false;
  const tons=+(rule.payloadToTons||0)||+(rule.payloadFromTons||0);
  if(f.tMin!=null&&tons<f.tMin) return false;
  if(f.tMax!=null&&+(rule.payloadToTons||rule.payloadFromTons||0)>f.tMax) return false;
  if(f.q){
    const title=(typeof tariffRuleDisplayTitle==='function'?tariffRuleDisplayTitle(rule):'').toLowerCase();
    if(!title.includes(f.q)) return false;
  }
  return true;
}
function applyFinTariffFilter(){
  const wrap=$('fin-rules-wrap');
  if(!wrap) return;
  const f=finTariffFilterState;
  const hint=$('fin-filter-active-hint');
  if(hint){
    if(f&&Object.keys(f).some(k=>f[k]!=null&&f[k]!=='')) hint.textContent='Фильтр включён';
    else hint.textContent='';
  }
  wrap.querySelectorAll('.fin-rule-group').forEach(sec=>{
    let visible=0;
    sec.querySelectorAll('.fin-rule-row').forEach(box=>{
      const ok=finTariffRuleMatchesFilter(finTariffRuleFromDomBox(box), f);
      box.style.display=ok?'':'none';
      if(ok) visible++;
    });
    sec.style.display=visible? '':'none';
  });
}
function finRulesGroupsInnerHtml(rules, fin, openIds){
  const grouped=typeof groupTariffRulesForUi==='function'?groupTariffRulesForUi(rules):[{key:'other', label:'Тариф', rules:rules||[]}];
  if(!grouped.length) return '';
  let firstDefaultOpen=!openIds||!openIds.size;
  return grouped.map(g=>`
    <section class="fin-rule-group" data-fin-group="${esc(g.key)}">
      <h4 class="fin-rule-group-title">${esc(g.label)}</h4>
      ${(g.rules||[]).map(r=>{
        let collapsed=true;
        if(openIds&&openIds.size) collapsed=!openIds.has(r.id);
        else if(firstDefaultOpen){ collapsed=false; firstDefaultOpen=false; }
        return cabinetTariffRuleRowHtml(r, fin, {collapsed});
      }).join('')}
    </section>`).join('');
}
function reorganizeFinRulesFromDom(fin){
  const wrap=$('fin-rules-wrap');
  if(!wrap) return;
  const openIds=new Set();
  wrap.querySelectorAll('.fin-rule-row[open]').forEach(el=>openIds.add(el.dataset.ruleId));
  const rules=readCabinetTariffRulesFromDom();
  const inner=finRulesGroupsInnerHtml(rules, fin, openIds);
  wrap.innerHTML=inner||'<p class="hint">Нет правил — нажмите «+ правило тарифа».</p>';
  wireFinRuleButtons();
}
function ensureFinTariffFilterOverlay(){
  let el=$('fin-filter-overlay');
  if(el) return el;
  el=document.createElement('div');
  el.id='fin-filter-overlay';
  el.className='fin-filter-overlay';
  el.hidden=true;
  el.innerHTML=`<div class="fin-filter-modal" role="dialog" aria-modal="true" aria-labelledby="fin-filter-title">
    <header class="fin-filter-modal-head">
      <strong id="fin-filter-title">Фильтр карточек тарифа</strong>
      <button type="button" class="icon-btn" id="fin-filter-close" aria-label="Закрыть">×</button>
    </header>
    <div class="fin-grid fin-filter-grid">
      <label class="svc-full">Группа<select id="fin-filter-group">
        <option value="">Все</option>
        <option value="board">Бортовые</option>
        <option value="tent">Тент</option>
        <option value="van">Фургоны</option>
        <option value="reefer">Рефрижераторы</option>
        <option value="dump">Самосвалы</option>
        <option value="other">Прочее</option>
      </select></label>
      <label>Длина от, м<input id="fin-filter-lmin" inputmode="decimal" placeholder="0" /></label>
      <label>Длина до, м<input id="fin-filter-lmax" inputmode="decimal" placeholder="∞" /></label>
      <label>Ширина от, м<input id="fin-filter-wmin" inputmode="decimal" /></label>
      <label>Ширина до, м<input id="fin-filter-wmax" inputmode="decimal" /></label>
      <label>Высота от, м<input id="fin-filter-hmin" inputmode="decimal" /></label>
      <label>Высота до, м<input id="fin-filter-hmax" inputmode="decimal" /></label>
      <label>Тоннаж от, т<input id="fin-filter-tmin" inputmode="decimal" /></label>
      <label>Тоннаж до, т<input id="fin-filter-tmax" inputmode="decimal" /></label>
      <label class="svc-full">Текст в названии<input id="fin-filter-q" placeholder="борт, 3 м, 1,5 т…" /></label>
    </div>
    <div class="row fin-filter-actions">
      <button type="button" class="primary" id="fin-filter-apply" style="width:auto">Применить</button>
      <button type="button" class="secondary" id="fin-filter-reset" style="width:auto">Сбросить</button>
    </div>
  </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', ev=>{ if(ev.target===el) closeFinTariffFilterModal(); });
  $('fin-filter-close').onclick=()=>closeFinTariffFilterModal();
  $('fin-filter-apply').onclick=()=>{
    finTariffFilterState={
      group:(($('fin-filter-group')||{}).value||'').trim()||null,
      lenMin:finFilterNum(($('fin-filter-lmin')||{}).value),
      lenMax:finFilterNum(($('fin-filter-lmax')||{}).value),
      wMin:finFilterNum(($('fin-filter-wmin')||{}).value),
      wMax:finFilterNum(($('fin-filter-wmax')||{}).value),
      hMin:finFilterNum(($('fin-filter-hmin')||{}).value),
      hMax:finFilterNum(($('fin-filter-hmax')||{}).value),
      tMin:finFilterNum(($('fin-filter-tmin')||{}).value),
      tMax:finFilterNum(($('fin-filter-tmax')||{}).value),
      q:(($('fin-filter-q')||{}).value||'').trim().toLowerCase()||null
    };
    if(!finTariffFilterState.group&&!finTariffFilterState.q
      &&finTariffFilterState.lenMin==null&&finTariffFilterState.lenMax==null
      &&finTariffFilterState.wMin==null&&finTariffFilterState.wMax==null
      &&finTariffFilterState.hMin==null&&finTariffFilterState.hMax==null
      &&finTariffFilterState.tMin==null&&finTariffFilterState.tMax==null){
      finTariffFilterState=null;
    }
    applyFinTariffFilter();
    closeFinTariffFilterModal();
  };
  $('fin-filter-reset').onclick=()=>{
    finTariffFilterState=null;
    ['fin-filter-group','fin-filter-lmin','fin-filter-lmax','fin-filter-wmin','fin-filter-wmax','fin-filter-hmin','fin-filter-hmax','fin-filter-tmin','fin-filter-tmax','fin-filter-q'].forEach(id=>{
      const n=$(id); if(!n) return;
      if(n.tagName==='SELECT') n.value=''; else n.value='';
    });
    applyFinTariffFilter();
    closeFinTariffFilterModal();
  };
  return el;
}
function openFinTariffFilterModal(){
  ensureFinTariffFilterOverlay();
  const f=finTariffFilterState||{};
  const set=(id,v)=>{ const n=$(id); if(n) n.value=v==null?'':String(v); };
  set('fin-filter-group', f.group||'');
  set('fin-filter-lmin', f.lenMin); set('fin-filter-lmax', f.lenMax);
  set('fin-filter-wmin', f.wMin); set('fin-filter-wmax', f.wMax);
  set('fin-filter-hmin', f.hMin); set('fin-filter-hmax', f.hMax);
  set('fin-filter-tmin', f.tMin); set('fin-filter-tmax', f.tMax);
  set('fin-filter-q', f.q||'');
  const el=$('fin-filter-overlay');
  if(el) el.hidden=false;
}
function closeFinTariffFilterModal(){
  const el=$('fin-filter-overlay');
  if(el) el.hidden=true;
}
function duplicateFinTariffRule(sourceRuleId){
  const finCo=typeof catalogFinanceCompany==='function'?catalogFinanceCompany():null;
  const fin=finCo?financeForCompanyId(finCo.id):normalizeFinance(state.finance);
  const wrap=$('fin-rules-wrap');
  if(!wrap) return;
  const rules=readCabinetTariffRulesFromDom();
  const src=rules.find(r=>r.id===sourceRuleId);
  if(!src) return;
  const copy=Object.assign({}, src, {id:typeof uuid==='function'?uuid():String(Date.now())});
  rules.push(copy);
  const empty=wrap.querySelector('.hint');
  if(empty) empty.remove();
  wrap.innerHTML=finRulesGroupsInnerHtml(rules, fin, new Set([copy.id]));
  wireFinRuleButtons();
}
