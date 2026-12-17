/* Функции из contracts-ui.js (contractCatalogSpaceId, contractInCatalogScope, contractsInCatalogScope, catalogContractsJournalHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО contracts-ui.js. */

function contractCatalogSpaceId(){
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f==='all') return null;
    if(f==='_none') return '_none';
    return f;
  }
  return typeof currentSpaceId==='function'?currentSpaceId():null;
}
/** Договор в журнале справочника: супер «Все кабинеты» — все; иначе spaceId договора или кабинет контрагента/нашей фирмы. */
function contractInCatalogScope(c){
  if(!c||!c.id) return false;
  const view=contractCatalogSpaceId();
  if(view===null) return true;
  if(view==='_none') return !c.spaceId;
  if(c.spaceId===view) return true;
  const cp=c.counterpartyId&&typeof findCompanyById==='function'?findCompanyById(c.counterpartyId):null;
  if(cp&&cp.spaceId===view) return true;
  const our=c.ourCompanyId&&typeof findCompanyById==='function'?findCompanyById(c.ourCompanyId):null;
  if(our&&our.spaceId===view) return true;
  return false;
}
function contractsInCatalogScope(){
  ensureContractsState();
  return (state.contracts||[]).filter(contractInCatalogScope);
}

function catalogContractsJournalHtml(){
  const list=contractsInCatalogScope();
  const rows=list.map(c=>{
    const cp=findCompanyById(c.counterpartyId);
    const our=findCompanyById(c.ourCompanyId);
    const exp=contractExpiryInfo(c);
    const fileTag=c.fileUrl?(/^data:application\/pdf/i.test(String(c.fileUrl))?'PDF':'скан'):null;
    const meta=[
      contractTypeLabel(c.type),
      contractEffectiveLabel(c),
      cp?cp.name:'—',
      our?`наша: ${our.name}`:null,
      c.validUntil?contractExpiryShort(c):null,
      c.autorenew?'автопродление':null,
      c.edo?'ЭДО':null,
      fileTag,
      c.orderId?'заявка':null
    ].filter(Boolean).join(' · ');
    return `<div class="dense-row" data-contract-row="${esc(c.id)}">
      <button type="button" class="grow" data-open-contract="${esc(c.id)}">
        <div class="name">${esc(c.contractNumber||'—')} · ${esc(c.contractDate||'')}</div>
        <div class="meta">${esc(meta)}</div>
      </button>
    </div>`;
  }).join('')||'<div class="hint">Пока нет договоров — нажмите «+ Создать договор»</div>';
  // 14.12 (Евгений): напоминание логисту/руководителю — договоры, у которых срок истекает или уже истёк
  const soon=typeof contractsExpiringSoon==='function'?contractsExpiringSoon(30):[];
  const soonHtml=soon.length?`<div class="dense-row" id="contracts-expiring-soon" style="border-left:3px solid #d97706;padding-left:8px;margin-bottom:8px">
      <div class="name">⚠️ Договоры с истекающим сроком (${soon.length})</div>
      <div class="meta">${soon.slice(0,8).map(c=>{
        const cp=findCompanyById(c.counterpartyId);
        return `${esc(c.contractNumber||'—')}${cp?' · '+esc(cp.name):''} — ${esc(contractExpiryShort(c))}`;
      }).join('<br>')}</div>
    </div>`:'';
  const canTpl=typeof canManageContractTemplates==='function'&&canManageContractTemplates();
  return `<p class="cat-panel-hint">Журнал всех договоров в выбранном кабинете. Рамочные и договоры-заявки на рейсы. «Договор по шаблону» — сформировать договор перевозки с подстановкой реквизитов.</p>
    ${soonHtml}
    <div class="row" style="gap:6px;flex-wrap:wrap">
      <input class="cat-search" id="contracts-journal-search" placeholder="Поиск: номер, контрагент…" style="flex:1;margin:0;min-width:140px" />
      <select id="contracts-journal-status" style="flex:0 0 auto">
        <option value="">Все статусы</option>
        <option value="draft">Черновик</option>
        <option value="sent">На подписании</option>
        <option value="active">Действует</option>
        <option value="terminated">Расторгнут</option>
      </select>
      <button type="button" class="secondary" id="contracts-journal-new-template" style="width:auto;flex:0 0 auto;padding:8px 12px!important" title="Создать договор по шаблону перевозки грузов">Договор по шаблону</button>
      ${canTpl?'<button type="button" class="secondary" id="contracts-journal-template" style="width:auto;flex:0 0 auto;padding:8px 12px!important" title="Редактировать шаблон договора">Шаблон договора</button>':''}
      <button type="button" class="primary cat-add-btn" id="contracts-journal-new" style="width:auto;flex:0 0 auto;padding:8px 12px!important">+ Создать</button>
    </div>
    <div class="cat-list" id="contracts-journal-list">${rows}</div>
    <div id="contract-editor" class="co-editor-box"></div>`;
}

function wireCatalogContractsJournal(){
  const filter=()=>{
    const q=(($('contracts-journal-search')||{}).value||'').trim().toLowerCase();
    const st=(($('contracts-journal-status')||{}).value||'');
    document.querySelectorAll('#contracts-journal-list [data-contract-row]').forEach(row=>{
      const id=row.dataset.contractRow;
      const c=findContractById(id);
      const cp=c&&findCompanyById(c.counterpartyId);
      const text=`${c&&c.contractNumber||''} ${cp&&cp.name||''}`.toLowerCase();
      const okSt=!st||(c&&c.status===st);
      row.style.display=okSt&&(!q||text.includes(q))?'':'none';
    });
  };
  const search=$('contracts-journal-search');
  if(search) search.oninput=filter;
  const sel=$('contracts-journal-status');
  if(sel) sel.onchange=filter;
  const neu=$('contracts-journal-new');
  if(neu) neu.onclick=()=>{
    const list=(state.companies||[]).filter(c=>c&&c.id&&typeof companyHasRole==='function'&&!companyHasRole(c,'own')&&typeof companyInMySpace==='function'&&companyInMySpace(c));
    const cp=list[0];
    if(!cp){ alert('Сначала выберите кабинет и добавьте контрагента'); return; }
    openContractEditor(createMainContractDraft({counterpartyId:cp.id, spaceId:cp.spaceId}),{fromJournal:true});
  };
  const neuTpl=$('contracts-journal-new-template');
  if(neuTpl) neuTpl.onclick=()=>{
    if(typeof openContractTemplateCreateFlow==='function') openContractTemplateCreateFlow({fromJournal:true});
  };
  const tplBtn=$('contracts-journal-template');
  if(tplBtn) tplBtn.onclick=()=>{
    if(typeof openContractTemplateEditor==='function') openContractTemplateEditor();
  };
  document.querySelectorAll('[data-open-contract]').forEach(b=>{
    b.onclick=()=>openContractEditor(findContractById(b.dataset.openContract),{fromJournal:true});
  });
}

function counterpartyContractsTabHtml(companyId){
  const list=contractsForCounterparty(companyId);
  const cards=list.map(c=>`<div class="dense-row">
    <button type="button" class="grow" data-co-contract-open="${esc(c.id)}">
      <div class="name">${esc(c.contractNumber)} · ${esc(contractEffectiveLabel(c))}${c.validUntil?' · '+esc(contractExpiryShort(c)):''}</div>
      <div class="meta">${esc(c.subject||'')}</div>
    </button>
  </div>`).join('')||'<p class="hint">Нет договоров с этим контрагентом.</p>';
  return `<div id="co-contracts-tab">
    <h4>Договоры</h4>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">
      <button type="button" class="secondary" id="co-contract-new" style="width:auto;margin:0">+ Создать договор</button>
      <button type="button" class="secondary" id="co-contract-new-template" style="width:auto;margin:0">Договор по шаблону</button>
    </div>
    <div class="cat-list">${cards}</div>
  </div>`;
}

function wireCounterpartyContractsTab(companyId){
  const neu=$('co-contract-new');
  if(neu) neu.onclick=()=>{
    const co=findCompanyById(companyId);
    openContractEditor(createMainContractDraft({counterpartyId:companyId, spaceId:co&&co.spaceId}),{companyId});
  };
  const neuTpl=$('co-contract-new-template');
  if(neuTpl) neuTpl.onclick=()=>{
    const co=findCompanyById(companyId);
    if(typeof openContractTemplateCreateFlow==='function') openContractTemplateCreateFlow({companyId, spaceId:co&&co.spaceId, fromCounterparty:true});
  };
  document.querySelectorAll('[data-co-contract-open]').forEach(b=>{
    b.onclick=()=>openContractEditor(findContractById(b.dataset.coContractOpen),{companyId});
  });
}
