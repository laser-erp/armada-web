/* Телефоны в карточке заказа: кнопка «📞 Позвонить» с tel: и нормализация номеров (Евгений, 28.12.2026). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(path.join(WP, 'core/order/order-phone-links.js'), 'utf8');

class FakeEl {
  constructor(tag){
    this.tagName=String(tag).toUpperCase();
    this.id=''; this.value=''; this.className=''; this.textContent='';
    this.children=[]; this.parentNode=null; this._attrs=Object.create(null);
  }
  get nextSibling(){
    if(!this.parentNode) return null;
    const i=this.parentNode.children.indexOf(this);
    return this.parentNode.children[i+1]||null;
  }
  get nextElementSibling(){ return this.nextSibling; }
  get classList(){
    const el=this;
    return {
      contains:c=>String(el.className||'').split(/\s+/).includes(c),
      add:c=>{ if(!String(el.className||'').split(/\s+/).includes(c)) el.className=(el.className?el.className+' ':'')+c; },
    };
  }
  setAttribute(k,v){ this._attrs[k]=String(v); }
  getAttribute(k){ return Object.prototype.hasOwnProperty.call(this._attrs,k)?this._attrs[k]:null; }
  appendChild(child){ child.parentNode=this; this.children.push(child); return child; }
  insertBefore(newNode, ref){
    newNode.parentNode=this;
    const i=ref?this.children.indexOf(ref):-1;
    if(i<0) this.children.push(newNode); else this.children.splice(i,0,newNode);
    return newNode;
  }
  removeChild(child){
    const i=this.children.indexOf(child);
    if(i>=0) this.children.splice(i,1);
    child.parentNode=null;
    return child;
  }
}

function makeWorld(defs){
  const form=new FakeEl('div');
  const inputs=[];
  const wraps=[];
  for(const [id,val] of defs){
    const wrap=new FakeEl('div');
    const input=new FakeEl('input');
    input.id=id;
    input.value=val;
    wrap.appendChild(input);
    form.appendChild(wrap);
    inputs.push(input);
    wraps.push(wrap);
  }
  const listeners={};
  const selectors=[];
  const document={
    _listeners:listeners,
    addEventListener(type,fn){ (listeners[type]=listeners[type]||[]).push(fn); },
    createElement(tag){ return new FakeEl(tag); },
    getElementById(id){ return id==='detail-form'?form:null; },
    querySelectorAll(sel){ selectors.push(sel); return inputs.slice(); },
  };
  const window={};
  const sandbox={ window, document, console, requestAnimationFrame:(fn)=>fn(), setTimeout:(fn)=>fn() };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { sandbox, window, document, form, inputs, wraps, listeners, selectors };
}

const FIELDS=[
  ['d-contact-phone', '+7 999 000-00-01', 'tel:+79990000001'],
  ['d-loading-contact-phone', '8 (999) 000-00-02', 'tel:+79990000002'],
  ['d-unloading-contact-phone', '9990000003', 'tel:+79990000003'],
  ['d-driver-phone', '+7 999 000 00 04', 'tel:+79990000004'],
  ['d-shipper-phone', '', ''],
  ['d-consignee-phone', 'не телефон', ''],
];

// 1. Нормализация номеров: пробелы/+7/8/10 цифр; мусор — без tel:.
{
  const { sandbox }=makeWorld(FIELDS);
  assert.equal(sandbox.orderPhoneTelHref('8 (999) 123-45-67'), 'tel:+79991234567');
  assert.equal(sandbox.orderPhoneTelHref('+7 999 123 45 67'), 'tel:+79991234567');
  assert.equal(sandbox.orderPhoneTelHref('9991234567'), 'tel:+79991234567');
  assert.equal(sandbox.orderPhoneTelHref('8 999 123 45 67'), 'tel:+79991234567');
  assert.equal(sandbox.orderPhoneTelHref('12345'), '');
  assert.equal(sandbox.orderPhoneTelHref('не телефон'), '');
  assert.equal(sandbox.orderPhoneTelHref(''), '');
}

// 2. Рядом с каждым телефонным полем карточки — своя tel:-кнопка; пустое/не телефон — без ссылки.
{
  const { sandbox, window, inputs, selectors }=makeWorld(FIELDS);
  window.orderPhoneLinksInit();
  assert.ok(selectors.some(s=>s.includes('#detail-form') && s.includes('inputmode="tel"')), 'ссылки только в карточке');
  for(const [i,[id,val,expectedHref]] of FIELDS.entries()){
    assert.equal(inputs[i].value, val, 'значение поля не меняется: '+id);
    const a=inputs[i].nextElementSibling;
    if(!expectedHref){
      assert.ok(!a || !a.classList.contains('order-phone-call'), 'пусто/не телефон — ссылки нет: '+id);
      continue;
    }
    assert.ok(a, 'ссылка рядом с полем: '+id);
    assert.equal(a.tagName, 'A');
    assert.ok(a.classList.contains('order-phone-call'));
    assert.equal(a.getAttribute('href'), expectedHref);
    assert.match(a.textContent, /Позвонить/);
  }
}

// 3. Ввод/очистка/повторный ввод: href обновляется, пустое значение убирает ссылку.
{
  const { sandbox, window, document, inputs }=makeWorld(FIELDS);
  window.orderPhoneLinksInit();
  const input=inputs[0];
  const fire=()=>document._listeners.input.forEach(fn=>fn({type:'input', target:input}));
  input.value='8 999 111 22 33';
  fire();
  assert.equal(input.nextElementSibling.getAttribute('href'), 'tel:+79991112233');
  input.value='';
  fire();
  assert.ok(!input.nextElementSibling || !input.nextElementSibling.classList.contains('order-phone-call'), 'очистка убирает кнопку');
  input.value='+7 (999) 444-55-66';
  fire();
  assert.equal(input.nextElementSibling.getAttribute('href'), 'tel:+79994445566');
}

// 4. Обновление после перерисовки карточки (openDetail вызывает refresh) и изменение через change.
{
  const { sandbox, window, document, inputs }=makeWorld(FIELDS);
  window.orderPhoneLinksInit();
  const input=inputs[3];
  const link=input.nextElementSibling;
  input.parentNode.removeChild(link); // имитация перерисовки: ссылки нет
  window.orderPhoneLinksRefresh();
  assert.ok(input.nextElementSibling, 'refresh возвращает ссылку после перерисовки');
  input.value='8 999 777 88 99';
  document._listeners.change.forEach(fn=>fn({type:'change', target:input}));
  assert.equal(input.nextElementSibling.getAttribute('href'), 'tel:+79997778899');
}

// 5. Текстовые телефоны (карточка водителя/клиента) — та же tel:-ссылка, мусор не оборачиваем.
{
  const { sandbox }=makeWorld(FIELDS);
  const html=sandbox.orderPhoneTextLinkHtml('8 999 123-45-67', '+7 999 123-45-67');
  assert.match(html, /^<a class="order-phone-text-link" href="tel:\+79991234567">\+7 999 123-45-67<\/a>$/);
  assert.equal(sandbox.orderPhoneTextLinkHtml('12345', '12345'), '');
  assert.match(sandbox.orderPhoneContactLineHtml('Иван', '8 999 123-45-67'), /Иван, <a class="order-phone-text-link" href="tel:\+79991234567">/);
  assert.equal(sandbox.orderPhoneContactLineHtml('', ''), '');
}

// 6. Подключение модуля: boot-loader, вызов после рендера карточки, CSS-импорт.
{
  const boot=readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
  const detail=readFileSync(path.join(WP, 'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js'), 'utf8');
  const theme=readFileSync(path.join(WP, 'redesign-cabinet-theme.css'), 'utf8');
  assert.match(boot, /order-phone-links\.js/);
  assert.match(detail, /orderPhoneLinksRefresh\(\)/);
  // css-preload разворачивает @import: стили новой кнопки должны попасть в тему карточки
  assert.match(theme, /\.order-phone-call\{/);
  assert.match(theme, /\.order-phone-text-link\{/);
}

console.log('order-phone-links.test.mjs: passed');
