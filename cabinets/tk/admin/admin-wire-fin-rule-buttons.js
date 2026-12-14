/* Кабинет ТК (admin): wireFinRuleButtons, readCabinetTariffRulesFromDom, readCabinetTypeTariffs … — перенесено из admin.js без изменений, фаза 7.4. */
function wireFinRuleButtons(){
  const finRulesWrap=$('fin-rules-wrap');
  if(!finRulesWrap) return;
  finRulesWrap.querySelectorAll('.fin-rule-copy').forEach(btn=>{
    btn.onclick=()=>{
      const row=btn.closest('.fin-rule-row');
      if(row&&row.dataset.ruleId) duplicateFinTariffRule(row.dataset.ruleId);
    };
  });
  finRulesWrap.querySelectorAll('.fin-rule-del').forEach(btn=>{
    btn.onclick=()=>{ const row=btn.closest('.fin-rule-row'); if(row) row.remove(); };
  });
  finRulesWrap.querySelectorAll('input,select').forEach(inp=>{
    inp.oninput=()=>{ refreshFinRuleTitles(); applyFinTariffFilter(); };
    inp.onchange=()=>{
      refreshFinRuleTitles();
      if(inp.matches('[data-fin-body]')){
        const finCo=typeof catalogFinanceCompany==='function'?catalogFinanceCompany():null;
        const fin=finCo?financeForCompanyId(finCo.id):normalizeFinance(state.finance);
        reorganizeFinRulesFromDom(fin);
      }else applyFinTariffFilter();
    };
  });
  refreshFinRuleTitles();
  applyFinTariffFilter();
}
function readCabinetTariffRulesFromDom(){
  const rules=[];
  const root=$('fin-rules-wrap')||document;
  root.querySelectorAll('.fin-rule-row').forEach(box=>{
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
    rules.push({
      id:box.dataset.ruleId||'',
      bodyTypeId:(bodyEl&&bodyEl.value||'').trim(),
      payloadFromTons:num('[data-fin-from]'),
      payloadToTons:num('[data-fin-to]'),
      lengthFromM:len,
      lengthToM:lto>0?lto:len,
      widthM:num('[data-fin-w]'),
      heightM:num('[data-fin-h]'),
      ratePerHour:num('[data-fin-hour]'),
      minWorkHours:num('[data-fin-work]'),
      podachaHours:num('[data-fin-podacha]'),
      podachaEmptyKmLimit:num('[data-fin-empty]'),
      cityKmThreshold:num('[data-fin-km]'),
      ratePerKm:num('[data-fin-kmrate]'),
      ratePerKmKad:num('[data-fin-kad]')
    });
  });
  return rules;
}
function readCabinetTypeTariffs(){
  const byType={};
  readCabinetTariffRulesFromDom().forEach(r=>{
    if(!r.bodyTypeId||!(+r.ratePerHour>0)) return;
    byType[r.bodyTypeId]=r;
  });
  return byType;
}
function cabinetTariffRuleRowHtml(rule, fin, opts){
  const row=rule||{};
  const o=opts||{};
  const lenVal=(row.lengthFromM??'')!==''&&row.lengthFromM!=null?row.lengthFromM:(row.lengthToM??'');
  const lenToDiff=(+row.lengthToM>0&&+row.lengthFromM>0&&Math.abs(+row.lengthToM-+row.lengthFromM)>0.001)?row.lengthToM:'';
  const title=typeof tariffRuleDisplayTitle==='function'?tariffRuleDisplayTitle(row):'Правило тарифа';
  const bodyOpts=typeof fleetBodyTypeOptionsHtml==='function'?fleetBodyTypeOptionsHtml(row.bodyTypeId||''):'';
  const uiGrp=typeof tariffRuleUiGroup==='function'?tariffRuleUiGroup(row.bodyTypeId):{key:'other'};
  const openAttr=o.collapsed?'':' open';
  return `<details class="fin-rule-row fin-type-row" data-rule-id="${esc(row.id||'')}" data-fin-ui-group="${esc(uiGrp.key||'other')}" style="margin-top:10px;border:1px solid var(--border,#ddd);border-radius:10px;padding:0 10px 10px"${openAttr}>
    <summary class="fin-rule-summary" style="cursor:pointer;padding:10px 0;list-style:none;font-weight:600;font-size:.88rem;line-height:1.35">
      <span class="fin-rule-title">${esc(title)}</span>
    </summary>
    <div class="fin-rule-body">
      <div class="row fin-rule-actions" style="justify-content:flex-end;gap:8px;margin-bottom:6px;align-items:center">
        <button type="button" class="icon-btn fin-rule-copy chat-icon-copy" title="Копировать тариф" aria-label="Копировать тариф">${typeof copySheetsIconHtml==='function'?copySheetsIconHtml(16):'⧉'}</button>
        <button type="button" class="secondary fin-rule-del" style="width:auto;padding:4px 10px">Удалить</button>
      </div>
      <div class="fin-grid">
        <label class="svc-full">Тип ТС<select data-fin-body>${bodyOpts}</select></label>
        <label>Длина, м<input data-fin-len inputmode="decimal" value="${lenVal??''}" placeholder="3" /></label>
        <label>Длина до, м <span class="hint" title="Пусто — как «Длина»">опц.</span><input data-fin-lto inputmode="decimal" value="${lenToDiff??''}" placeholder="—" /></label>
        <label>Ширина, м<input data-fin-w inputmode="decimal" value="${row.widthM??''}" placeholder="2" /></label>
        <label>Высота, м<input data-fin-h inputmode="decimal" value="${row.heightM??''}" placeholder="0,4" /></label>
        <label>Грузоподъёмность от, т<input data-fin-from inputmode="decimal" value="${row.payloadFromTons??''}" placeholder="0" /></label>
        <label>Грузоподъёмность до, т<input data-fin-to inputmode="decimal" value="${row.payloadToTons??''}" placeholder="1,5" /></label>
        <label>₽/час<input data-fin-hour inputmode="decimal" value="${row.ratePerHour||''}" placeholder="${esc(String(fin.defaultRatePerHourWork||''))}" /></label>
        <label>Часы работы, ч<input data-fin-work inputmode="decimal" value="${row.minWorkHours??''}" placeholder="${esc(String(fin.minWorkHours??4))}" /></label>
        <label>Подача, ч<input data-fin-podacha inputmode="decimal" value="${row.podachaHours??''}" placeholder="${esc(String(fin.podachaHours??1))}" /></label>
        <label>Нулевой до, км<input data-fin-empty inputmode="numeric" value="${row.podachaEmptyKmLimit??''}" placeholder="${esc(String(fin.podachaEmptyKmLimit??20))}" /></label>
        <label>Км в пакете<input data-fin-km inputmode="numeric" value="${row.cityKmThreshold??''}" placeholder="${esc(String(fin.cityKmThreshold??100))}" /></label>
        <label>₽/км сверх<input data-fin-kmrate inputmode="decimal" value="${row.ratePerKm||''}" placeholder="${esc(String(fin.defaultRatePerKmCash||80))}" /></label>
        <label>₽/км КАД<input data-fin-kad inputmode="decimal" value="${row.ratePerKmKad||''}" placeholder="${esc(String(fin.ratePerKmOutsideKad||''))}" /></label>
      </div>
    </div>
  </details>`;
}
function cabinetTariffRulesForEdit(fin, companyId){
  const rules=Array.isArray(fin.tariffRules)&&fin.tariffRules.length?fin.tariffRules.slice():[];
  if(rules.length) return rules;
  const by=fin.byType||{};
  (typeof cabinetTariffTypes==='function'?cabinetTariffTypes(companyId):[]).forEach(t=>{
    rules.push(Object.assign({bodyTypeId:t.id, id:t.id}, by[t.id]||{}));
  });
  if(!rules.length&&(fin.defaultRatePerHourWork>0||fin.payloadToTons>0)){
    rules.push({
      id:typeof uuid==='function'?uuid():'legacy-light',
      bodyTypeId:'board',
      payloadFromTons:fin.payloadFromTons||0,
      payloadToTons:fin.payloadToTons||5,
      lengthFromM:fin.lengthFromM||0,
      lengthToM:fin.lengthToM||0,
      ratePerHour:fin.defaultRatePerHourWork||0,
      minWorkHours:fin.minWorkHours,
      podachaHours:fin.podachaHours,
      podachaEmptyKmLimit:fin.podachaEmptyKmLimit,
      cityKmThreshold:fin.cityKmThreshold,
      ratePerKm:fin.defaultRatePerKmCash,
      ratePerKmKad:fin.ratePerKmOutsideKad||0
    });
  }
  return rules;
}
function cabinetTypeTariffRowsHtml(fin, companyId){
  const rules=cabinetTariffRulesForEdit(fin, companyId);
  const inner=finRulesGroupsInnerHtml(rules, fin, null);
  return `<h3 class="form-section-title" style="margin-top:14px;font-size:1rem">Карточки тарифа</h3>
    <p class="cat-panel-hint">Карточки сгруппированы: бортовые, тент, фургоны… «Копировать» — новая карточка с теми же ставками (измените габариты). Пустой ₽/час — тариф не применится.</p>
    <div class="row fin-rules-toolbar" style="align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap">
      <button type="button" class="secondary" id="fin-filter-open" style="width:auto;padding:6px 14px">Фильтр</button>
      <span class="hint" id="fin-filter-active-hint"></span>
    </div>
    <div id="fin-rules-wrap">${inner||'<p class="hint">Нет правил — нажмите «+ правило тарифа».</p>'}</div>
    <button type="button" class="secondary cat-add-btn" id="fin-add-rule" style="margin-top:8px;width:auto">+ правило тарифа</button>`;
}
function setCatalogEditorOpen(on){
  const screen=$('admin-catalogs-screen');
  if(screen) screen.classList.toggle('adm-catalog-editor-open',!!on);
}
