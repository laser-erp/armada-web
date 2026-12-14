import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs';

const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.match(html,/id="detail-unpublish-exchange"[^>]*>Снять с биржи<\/button>/);
const src=movedFullSource('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js'); // пачка 21: части + остаток
const body=src.slice(src.indexOf('  const detailUnpublish='),src.indexOf('  const detailReturn='));
for(const [name,own,superMode,onExchange,expected] of [
  ['своя заявка на бирже',true,false,true,''],
  ['чужая заявка',false,false,true,'none'],
  ['не на бирже',true,false,false,'none'],
  ['суперадмин',false,true,true,''],
]){
  const el={style:{display:'none'},onclick:null};let wired=null;
  const context={id:'order-176',$:id=>id==='detail-unpublish-exchange'?el:null,o:{onExchange},isMyFirmOrder:()=>own,adminSuperUiActive:()=>superMode,unpublishFromExchange:id=>{wired=id;}};
  vm.runInNewContext(body,context);
  assert.equal(el.style.display,expected,name);
  el.onclick();assert.equal(wired,'order-176',name);
}
console.log('detail-unpublish-exchange: OK');
