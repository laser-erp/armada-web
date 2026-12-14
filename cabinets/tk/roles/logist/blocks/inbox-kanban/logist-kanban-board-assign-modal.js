/* АРМАДА logist / inbox-kanban — модальное окно назначения и блоки назначения. Фаза 7.4: деление logist-kanban-board.js, перенос без изменений. */
function closeKanbanAssignModal(){
  const el=document.getElementById('kanban-assign-overlay');
  if(el) el.hidden=true;
  document.body.classList.remove('kanban-assign-open');
  kanbanAssignOrderId=null;
}
function ensureKanbanAssignOverlay(){
  let el=document.getElementById('kanban-assign-overlay');
  if(el) return el;
  el=document.createElement('div');
  el.id='kanban-assign-overlay';
  el.className='kanban-assign-overlay';
  el.hidden=true;
  el.innerHTML=`<div class="kanban-assign-modal" role="dialog" aria-modal="true" aria-labelledby="kanban-assign-title">
    <header class="kanban-assign-modal-head">
      <h2 id="kanban-assign-title">Назначение</h2>
      <button type="button" class="kanban-assign-close" aria-label="Закрыть">×</button>
    </header>
    <div id="kanban-assign-body" class="kanban-assign-modal-body"></div>
  </div>`;
  document.body.appendChild(el);
  el.querySelector('.kanban-assign-close').onclick=()=>closeKanbanAssignModal();
  el.onclick=e=>{ if(e.target===el) closeKanbanAssignModal(); };
  return el;
}
function openKanbanAssignModal(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o||!adminKanbanOrderHasAssignFleet(o)) return;
  const reassign=adminKanbanAssignReassignMode(o);
  const bodyHtml=adminKanbanAssignControlsHtml(o, {reassign});
  if(!bodyHtml) return;
  kanbanAssignOrderId=id;
  const overlay=ensureKanbanAssignOverlay();
  const title=$('kanban-assign-title');
  if(title) title.textContent=`№ ${o.sequentialNumber||'—'} · ${o.customer||'назначение'}`;
  const host=$('kanban-assign-body');
  if(host) host.innerHTML=bodyHtml;
  const firmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(currentOwnCompany()&&currentOwnCompany().id);
  if(firmId) wireAssignDriverPlateSync(o.id, firmId);
  overlay.hidden=false;
  document.body.classList.add('kanban-assign-open');
  overlay.querySelectorAll('.ex-assign').forEach(btn=>{
    btn.onclick=e=>{
      e.stopPropagation();
      assignExchangeToOwn(btn.dataset.id);
    };
  });
}
function wireKanbanAssignModal(){
  document.querySelectorAll('#admin-list .kanban-assign-open').forEach(b=>{
    b.onclick=e=>{ e.stopPropagation(); openKanbanAssignModal(b.dataset.id); };
  });
}
function adminKanbanLegacyInlineAssign(){
  return armadaDocHtmlHasClass('adm-kanban-shot-legacy');
}
function adminKanbanAssignBlockHtml(o){
  if(!adminKanbanLegacyInlineAssign()) return '';
  if(typeof isLogistInboxOrder==='function'&&isLogistInboxOrder(o)) return adminKanbanAssignControlsHtml(o,{reassign:false});
  return '';
}
function adminKanbanReassignBlockHtml(o){
  if(!adminKanbanLegacyInlineAssign()) return '';
  if(adminKanbanAssignReassignMode(o)) return adminKanbanAssignControlsHtml(o,{reassign:true});
  return '';
}
