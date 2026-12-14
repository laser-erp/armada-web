/* АРМАДА customer / orders-chat — история адресов, парсинг, миграция data (фаза 4.1c) */
function customerChatOffsetDate(days){
  const d=new Date();
  d.setDate(d.getDate()+days);
  const pad=n=>String(n).padStart(2,'0');
  return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()}`;
}
function customerChatWhenLabel(){
  const d=customerChat.data.date||'';
  const t=customerChat.data.time||'';
  return d?(t?`${d}, ${t}`:d):'';
}
function customerChatShortLabel(text, max=34){
  const s=String(text||'').trim();
  if(s.length<=max) return s;
  return s.slice(0, max-1)+'…';
}
function customerChatHistoryAddresses(kind, limit=5){
  const out=[];
  const seen=new Set();
  const push=addr=>{
    const a=String(addr||'').trim();
    if(a.length<4) return;
    const key=a.toLowerCase();
    if(seen.has(key)) return;
    seen.add(key);
    out.push(a);
  };
  const co=currentCustomer&&findCompanyById(currentCustomer.companyId);
  if(co){
    const arr=kind==='unload'?(co.unloadingAddresses||[]):(co.loadingAddresses||[]);
    arr.forEach(push);
  }
  customerOrders().forEach(o=>{
    if(kind==='unload') push(o.unloadingAddress||o.unloading);
    else push(o.loadingAddress||o.loading);
  });
  return out.slice(0, limit);
}
function customerChatHistoryContacts(kind, limit=5){
  const out=[];
  const seen=new Set();
  const push=(name, phone)=>{
    const n=String(name||'').trim();
    const p=formatPhone(String(phone||'').trim());
    if(!n && !p) return;
    const key=(n+'|'+p).toLowerCase();
    if(seen.has(key)) return;
    seen.add(key);
    out.push({name:n, phone:p});
  };
  const co=currentCustomer&&findCompanyById(currentCustomer.companyId);
  if(co && (co.contacts||[]).length){
    co.contacts.forEach(ct=>{
      const ph=typeof contactPhone==='function'?contactPhone(ct):'';
      push(ct.name, ph);
    });
  }
  customerOrders().forEach(o=>{
    if(kind==='unload') push(o.unloadingContactName, o.unloadingContactPhone);
    else push(o.loadingContactName, o.loadingContactPhone);
  });
  if(kind==='load'){
    const person=customerChatContactPerson();
    if(person) push(person.name, typeof contactPhone==='function'?contactPhone(person):'');
  }
  return out.slice(0, limit);
}
function customerChatHistoryAddrChipsHtml(kind){
  const addrs=customerChatHistoryAddresses(kind);
  if(!addrs.length) return '';
  return `<div class="chat-chips chat-history-chips"><span class="chat-history-label">Недавние адреса</span>${
    addrs.map(a=>`<button type="button" class="chat-chip muted chat-history-addr" data-chat-addr="${esc(a)}" title="${esc(a)}">${esc(customerChatShortLabel(a))}</button>`).join('')
  }</div>`;
}
function customerChatHistoryContactChipsHtml(kind){
  const contacts=customerChatHistoryContacts(kind);
  if(!contacts.length) return '';
  return `<div class="chat-chips chat-history-chips"><span class="chat-history-label">Недавние контакты</span>${
    contacts.map(c=>{
      const label=customerChatContactLine(c.name, c.phone);
      return `<button type="button" class="chat-chip muted chat-history-contact" data-chat-contact-name="${esc(c.name)}" data-chat-contact-phone="${esc(c.phone)}" title="${esc(label)}">${esc(customerChatShortLabel(label, 28))}</button>`;
    }).join('')
  }</div>`;
}
function customerChatVtypeMatches(q){
  const nq=String(q||'').trim().toLowerCase();
  if(!nq){
    return CUST_CHAT_VTYPE_POPULAR.map(id=>typeof ATI_BODY_TYPES!=='undefined'?ATI_BODY_TYPES.find(t=>t.id===id):null).filter(Boolean);
  }
  const matches=typeof filterCustVehicleTypesByQuery==='function'?filterCustVehicleTypesByQuery(nq):[];
  return matches.sort((a,b)=>{
    const ha=((a.ati||'')+' '+(a.label||'')).toLowerCase();
    const hb=((b.ati||'')+' '+(b.label||'')).toLowerCase();
    const rank=t=>{
      if(t===nq) return 0;
      if(t.startsWith(nq)) return 1;
      if(t.includes(nq)) return 2;
      return 3;
    };
    const d=rank(ha)-rank(hb);
    if(d) return d;
    return ha.localeCompare(hb, 'ru');
  }).slice(0,12);
}
function customerChatDimensionsLabel(){
  const d=customerChat.data;
  const l=d.reqLengthM, w=d.reqWidthM, h=d.reqHeightM;
  const parts=[l,w,h].filter(v=>v!=null&&v!=='');
  if(!parts.length) return '';
  return parts.map(v=>String(v).replace('.', ',')).join(' × ')+' м';
}
function customerChatParseDimensions(raw){
  const s=String(raw||'').trim().replace(/[хx×*]/gi,' ').replace(/,/g,'.').replace(/\s+/g,' ').trim();
  if(!s) return null;
  const m=s.match(/^([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if(!m) return null;
  const nums=m.slice(1).map(x=>+x).filter(n=>n>0);
  if(nums.length!==3) return null;
  return {l:nums[0], w:nums[1], h:nums[2]};
}
function customerChatMigrateData(d){
  if(!d) return d;
  if(!Array.isArray(d.cargoItems)) d.cargoItems=[];
  if(!d.cargoItems.length && (d.cargoText||d.weightValue)){
    d.cargoItems.push({
      id:typeof uuid==='function'?uuid():'c'+Date.now(),
      text:String(d.cargoText||'').trim(),
      weightValue:d.weightValue!=null?d.weightValue:'',
      weightUnit:d.weightUnit||'t',
      reqLengthM:d.reqLengthM||null,
      reqWidthM:d.reqWidthM||null,
      reqHeightM:d.reqHeightM||null,
      places:d.places||null,
      volume:d.volume||null,
    });
  }
  return d;
}
function customerChatNum(val){
  const n=+String(val||'').replace(',','.').trim();
  return n>0?n:null;
}
