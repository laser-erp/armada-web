/* Парк: тип кузова, фильтры, прицеп, госномер — перенесено из admin.js без изменений, фаза 7.4. */
function fleetBodyTypeOptionsHtml(selectedId){
  const sel=selectedId?String(selectedId):'';
  const list=(typeof ATI_BODY_TYPES!=='undefined'&&ATI_BODY_TYPES.length)?ATI_BODY_TYPES
    :((typeof BODY_TYPES!=='undefined')?BODY_TYPES:[]);
  return ['<option value="">— тип кузова —</option>']
    .concat(list.map(t=>`<option value="${esc(t.id)}"${t.id===sel?' selected':''}>${esc(t.label||t.id)}</option>`))
    .join('');
}
function wireFleetBodyTypeSearch(selectId, inputId){
  const sel=typeof selectId==='string'?$(selectId):selectId;
  const inp=typeof inputId==='string'?$(inputId):inputId;
  if(!sel||!inp||inp._bodyTypeSearchWired) return;
  inp._bodyTypeSearchWired=true;
  const all=[...sel.options].map(o=>({v:o.value,t:o.textContent||''}));
  inp.oninput=()=>{
    const q=inp.value.trim().toLowerCase();
    const cur=sel.value;
    sel.innerHTML=all.filter(x=>!q||x.t.toLowerCase().includes(q)).map(x=>`<option value="${esc(x.v)}">${esc(x.t)}</option>`).join('');
    if([...sel.options].some(o=>o.value===cur)) sel.value=cur;
  };
}
function wireCatalogVehicleFilters(root){
  const box=root||$('catalogs-form');
  if(!box) return;
  const search=$('veh-search');
  const typeF=$('veh-type-filter');
  const apply=()=>{
    const q=(search&&search.value||'').trim().toLowerCase();
    const body=typeF&&typeF.value||'';
    box.querySelectorAll('.catalog-veh-row').forEach(row=>{
      const blob=(row.getAttribute('data-veh-search')||'').toLowerCase();
      const bt=row.getAttribute('data-veh-body')||'';
      const ok=(!q||blob.includes(q))&&(!body||bt===body);
      row.style.display=ok?'':'none';
    });
  };
  if(search&&!search._vehFilterWired){ search._vehFilterWired=true; search.oninput=apply; }
  if(typeF&&!typeF._vehFilterWired){ typeF._vehFilterWired=true; typeF.onchange=apply; }
}
function readFleetTrailerFromDom(checkboxEl, plateEl){
  const has=!!(checkboxEl&&checkboxEl.checked);
  const plate=has&&plateEl?String(plateEl.value||'').trim():'';
  return { hasTrailer:has, trailerPlate:has?plate:'' };
}
function parseRuPlateFromForm(raw, label){
  const api=typeof globalThis!=='undefined'?globalThis.armadaPlateRu:null;
  const src=String(raw||'').trim();
  if(!src) return {ok:false, message:(label||'Госномер')+': укажите номер'};
  if(!api||typeof api.parseRuPlateInput!=='function') return {ok:true, plate:src};
  return api.parseRuPlateInput(src, {label:label||'Госномер'});
}
function validateFleetTrailer(trailer){
  if(trailer&&trailer.hasTrailer){
    if(!trailer.trailerPlate){
      alert('Укажите госномер прицепа');
      return false;
    }
    const r=parseRuPlateFromForm(trailer.trailerPlate, 'Прицеп');
    if(!r.ok){ alert(r.message); return false; }
    trailer.trailerPlate=r.plate;
  }
  return true;
}
