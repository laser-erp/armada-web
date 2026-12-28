/* 28.12.2026: телефон — обзор заказа /a: секции «Рейс», «Заказчик», «Груз и ТС» одной строкой;
   тап раскрывает плитки и «Открыть раздел →». DOM карточки/модалки и обработчики не меняются. */
function logistOrderOverviewCompactMobile(){
  return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 900px)').matches;
}
function logistOrderOverviewCompactValues(card){
  const out={};
  card.querySelectorAll('.metric-strip .m').forEach(m=>{
    const label=m.querySelector('span'), value=m.querySelector('b');
    if(label&&value) out[String(label.textContent||'').trim()]=String(value.textContent||'').trim();
  });
  return out;
}
function logistOrderOverviewCompactShortDate(v){
  const s=String(v||'').trim();
  if(!s||s==='—') return s;
  return s.replace(/^(\d{2})\.(\d{2})\.\d{4}\s+к\s+/, '$1.$2 ');
}
function logistOrderOverviewCompactValuesOf(vals, keys){
  return keys.map(k=>String(vals[k]||'').trim()).filter(v=>v&&v!=='—');
}
function logistOrderOverviewCompactSummary(group, vals){
  if(group==='route'){
    const parts=[];
    const when=logistOrderOverviewCompactShortDate(vals['Подача']);
    if(when) parts.push('подача '+when);
    const free=logistOrderOverviewCompactShortDate(vals['Освобождение']);
    if(free&&free!=='—') parts.push('освобождение '+free);
    parts.push(...logistOrderOverviewCompactValuesOf(vals, ['Водитель','ТС']));
    return parts.join(' · ');
  }
  if(group==='customer') return logistOrderOverviewCompactValuesOf(vals, ['Заказчик','Оплата']).join(' · ');
  if(group==='cargo'){
    const parts=logistOrderOverviewCompactValuesOf(vals, ['Груз']);
    const places=String(vals['Мест']||'').trim();
    if(places&&places!=='—') parts.push(places+' мест');
    return parts.join(' · ');
  }
  return '';
}
function logistOrderOverviewCompactHead(title, sub){
  const sum=document.createElement('summary'); sum.className='ota-acc-head';
  const row=document.createElement('span'); row.className='ota-acc-title-row';
  const t=document.createElement('span'); t.className='ota-acc-title'; t.textContent=title; row.appendChild(t);
  if(sub){ const s=document.createElement('span'); s.className='ota-card-sum'; s.textContent=sub; row.appendChild(s); }
  const chev=document.createElement('span'); chev.className='ota-acc-chev'; chev.setAttribute('aria-hidden','true'); chev.textContent='›';
  row.appendChild(chev); sum.appendChild(row);
  return sum;
}
function logistOrderOverviewCompactEtrn(strip){
  const multi=strip.querySelector(':scope > .etrn-checklist--multi');
  if(!multi||multi.querySelector(':scope > .ota-etrn-row')) return;
  const legs=multi.querySelectorAll(':scope > .etrn-leg-check').length;
  if(!legs) return;
  const row=document.createElement('span'); row.className='ota-etrn-row';
  const title=document.createElement('span'); title.className='ota-etrn-title'; title.textContent='ЭТрН'; row.appendChild(title);
  const count=document.createElement('span'); count.className='ota-etrn-count'; count.textContent=legs+' '+(legs===1?'плечо':'плеча'); row.appendChild(count);
  multi.appendChild(row);
}
function logistOrderOverviewCompactInit(){
  if(!logistOrderOverviewCompactMobile()) return;
  const root=document.querySelector('#detail-form'); if(!root) return;
  const cards=[...root.querySelectorAll('.ota-cards-grid > .ota-card')];
  if(!cards.length) return;
  let wrapped=0;
  cards.forEach(card=>{
    const group=String(card.getAttribute('data-ota-group')||'');
    if(group==='money'||card.classList.contains('ota-card--money-brief')||card.querySelector(':scope > details.ota-card-fold')) return;
    const h2=card.querySelector(':scope > .form-section-title');
    const title=h2?String(h2.textContent||'').trim():'';
    if(!title) return;
    const vals=logistOrderOverviewCompactValues(card);
    const det=document.createElement('details');
    det.className='ota-card-fold'; // отдельный класс: не пересекаемся с guard money-compact (details.ota-acc)
    det.setAttribute('data-ota-card-fold', group);
    const sum=logistOrderOverviewCompactHead(title, logistOrderOverviewCompactSummary(group, vals));
    sum.addEventListener('click', e=>e.stopPropagation());
    sum.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' ') e.stopPropagation(); });
    det.appendChild(sum);
    [...card.children].forEach(ch=>det.appendChild(ch));
    card.appendChild(det); card.classList.add('ota-card--folded'); wrapped++;
  });
  const strip=root.querySelector('.ota-rich-facts');
  if(strip){
    logistOrderOverviewCompactEtrn(strip);
    strip.classList.add('ota-rich-facts--compact');
    if(!strip.querySelector('.etrn-checklist, .ezz-facts')) strip.classList.add('ota-rich-facts--only-facts');
  }
  if(wrapped) root.classList.add('ota-overview-compact');
}
