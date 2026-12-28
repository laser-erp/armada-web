/** «Авансовые отчёты»: вкладка, мобильные карточки и десктопные таблицы, модалка, детали, API-вызовы. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=(rel)=>fs.readFileSync(new URL(rel,import.meta.url),'utf8');
const view=read('../core/payroll/payroll-advance-reports-view.js');
const main=read('../core/payroll/payroll-advance-reports.js');
const accounting=read('../core/payroll/payroll-accounting.js');
const boot=read('../boot-loader.js');
const esc=(s)=>String(s==null?'':s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const money=(n)=>`${Math.round(Number(n)||0).toLocaleString('ru-RU')} ₽`.replace(/\u00a0|\u202f/g,' ');

const report=()=>({
  today:'2026-12-28',
  people:[
    {key:'admin:a1',personKind:'admin',personId:'a1',personName:'Наволоцкий Е.Н.',issued:10000,confirmed:7400,balance:2600,remainder:2600,reimburse:0,status:'open',advances:['adv-1'],checkIds:['e1','e2']},
    {key:'driver:d1',personKind:'driver',personId:'d1',personName:'Кузнецов А.',issued:15000,confirmed:15000,balance:0,remainder:0,reimburse:0,status:'closed',advances:['adv-2'],checkIds:['e4']},
    {key:'admin:a9',personKind:'admin',personId:'a9',personName:'Без аванса',issued:0,confirmed:520,balance:-520,remainder:0,reimburse:520,status:'reimburse',advances:[],checkIds:['e3']},
  ],
  advances:[
    {id:'adv-1',personKind:'admin',personId:'a1',personName:'Наволоцкий Е.Н.',amount:10000,date:'2026-12-27',comment:'на бензин',createdAt:'2026-12-27T10:00:00.000Z'},
    {id:'adv-2',personKind:'driver',personId:'d1',personName:'Кузнецов А.',amount:15000,date:'2026-12-27',comment:'',createdAt:'2026-12-27T10:00:00.000Z'},
    {id:'adv-3',personKind:'admin',personId:'a1',personName:'Наволоцкий Е.Н.',amount:500,date:'2026-12-26',comment:'ошибочная выдача',createdAt:'2026-12-26T10:00:00.000Z',cancelledAt:'2026-12-26T11:00:00.000Z'},
  ],
  checks:[
    {expenseId:'e1',section:'expenses',index:0,title:'АЗС № 2041',amount:4500,date:'2026-12-28',receiptDate:'2026-12-28',paymentMethod:'bank',bankLinked:true,linked:true,personKind:'admin',personId:'a1',personName:'Наволоцкий Е.Н.'},
    {expenseId:'e2',section:'sheetExpenses',index:0,title:'Парнас',amount:2900,date:'2026-12-28',receiptDate:'2026-12-28',paymentMethod:'cash',bankLinked:false,linked:true,personKind:'admin',personId:'a1',personName:'Наволоцкий Е.Н.'},
    {expenseId:'e3',section:'sheetExpenses',index:1,title:'Почта России',amount:520,date:'2026-12-28',receiptDate:'2026-12-28',paymentMethod:'cash',bankLinked:false,linked:false,personKind:'',personId:'',personName:''},
  ],
  summary:{issued:25000,confirmed:18400,remainder:6600},
});
const people=()=>[
  {kind:'admin',id:'a1',name:'Наволоцкий Е.Н.',role:'руководитель'},
  {kind:'driver',id:'d1',name:'Кузнецов А.',role:'водитель'},
];
function makeCtx(extra={}){
  const ctx={
    console, Date, Math, JSON, String, Number, Array, Object, RegExp, Set, Map, Promise, encodeURIComponent,
    esc, payrollMoney:money, payrollAcctSpaceId:()=> 'sp1',
    state:{admins:[{id:'a1',name:'Наволоцкий Е.Н.',spaceId:'sp1'},{id:'a2',name:'Логист',staffRole:'logist',spaceId:'sp1'}],drivers:[{id:'d1',name:'Кузнецов А.',spaceId:'sp1'}],spaces:[{id:'sp1',adminId:'a1'}]},
    ...extra,
  };
  ctx.document={getElementById:()=>null,createElement:()=>({textContent:''}),head:{appendChild:()=>{}},addEventListener:()=>{}};
  vm.createContext(ctx);
  return ctx;
}

test('вкладка «Авансовые отчёты» добавлена, «Авансы» клиентов остались', () => {
  assert.match(accounting,/'advances','Авансы'/);
  assert.match(accounting,/'advanceReports','Авансовые отчёты'/);
  assert.match(accounting,/payrollAcctTab==='advanceReports'/);
  assert.match(boot,/payroll-advance-reports-view\.js/);
  assert.match(boot,/payroll-advance-reports\.js/);
});

test('страница: сводка, карточки и десктопные таблицы, чеки за сегодня, кнопка выдачи', () => {
  const ctx=makeCtx();
  vm.runInContext(view,ctx);
  const html=ctx.payrollArPageHtml(report(),'admin:a1',{open:true,person:'',amount:'',date:'2026-12-28',comment:'',err:''},people());
  assert.match(html,/class="pr-ar"/);
  assert.match(html,/Подотчёт/);
  assert.match(html,/25 000 ₽/);
  assert.match(html,/выдано авансом · подтверждено чеками 18 400 ₽ · остаток 6 600 ₽/);
  assert.match(html,/pr-ar-cards3/);
  assert.match(html,/Подотчёт — выдано/);
  assert.match(html,/Подтверждено чеками/);
  assert.match(html,/Остаток подотчёта/);
  assert.match(html,/pr-ar-people-cards/);
  assert.match(html,/pr-ar-table-wrap/);
  assert.match(html,/Наволоцкий Е\.Н\./);
  assert.match(html,/Кузнецов А\./);
  assert.match(html,/остаток 2 600 ₽/);
  assert.match(html,/закрыт/);
  assert.match(html,/к возмещению 520 ₽/);
  assert.match(html,/Открыть авансовый отчёт/);
  assert.match(html,/Открыть отчёт/);
  assert.match(html,/Чеки за сегодня/);
  assert.match(html,/Чек: АЗС № 2041 · 4 500 ₽/);
  assert.match(html,/Чек: Парнас · 2 900 ₽/);
  assert.match(html,/привязан к расходу|расход от 28\.12/);
  assert.match(html,/подтверждён/);
  assert.match(html,/в расход/);
  assert.match(html,/data-pr-ar-new="1">Выдать аванс/);
  assert.match(html,/из существующего списка расходов/);
});

test('модалка «Выдать аванс»: люди из админов/водителей, сумма, дата, комментарий', () => {
  const ctx=makeCtx();
  vm.runInContext(view,ctx);
  const html=ctx.payrollArPageHtml(report(),'',{open:true,person:'admin:a1',amount:'5000',date:'2026-12-28',comment:'тест',err:''},people());
  assert.match(html,/data-pr-ar-modal/);
  assert.match(html,/role="dialog"/);
  assert.match(html,/aria-label="Выдать аванс"/);
  assert.match(html,/id="pr-ar-person"/);
  assert.match(html,/value="admin:a1" selected/);
  assert.match(html,/Наволоцкий Е\.Н\. · руководитель/);
  assert.match(html,/Кузнецов А\. · водитель/);
  assert.match(html,/id="pr-ar-amount" inputmode="decimal" value="5000"/);
  assert.match(html,/id="pr-ar-date" type="date" value="2026-12-28"/);
  assert.match(html,/id="pr-ar-comment" value="тест"/);
  assert.match(html,/data-pr-ar-save="1">Выдать/);
  assert.match(html,/data-pr-ar-modal-close="1">Отмена/);
});

test('статус в десктопной таблице — короткая плашка без суммы', () => {
  const ctx=makeCtx();
  vm.runInContext(view,ctx);
  assert.match(ctx.payrollArPillShort({status:'open',remainder:2600}), />остаток</);
  assert.doesNotMatch(ctx.payrollArPillShort({status:'open',remainder:2600}), /2[\s\u00a0]?600/);
  assert.match(ctx.payrollArPillShort({status:'reimburse',reimburse:520}), />к возмещению</);
  assert.match(ctx.payrollArPillShort({status:'closed'}), />закрыт</);
});

test('детали отчёта: выдачи, чеки, привязка/отвязка, закрытие', () => {
  const ctx=makeCtx();
  vm.runInContext(view,ctx);
  const html=ctx.payrollArDetailHtml(report().people[0],report(),'admin:a1');
  assert.match(html,/Авансовый отчёт · Наволоцкий Е\.Н\./);
  assert.match(html,/Выдачи аванса/);
  assert.match(html,/data-pr-ar-cancel="adv-1">Отменить/);
  assert.match(html,/Чеки, привязанные к отчёту/);
  assert.match(html,/data-pr-ar-unlink="e1"/);
  assert.match(html,/data-pr-ar-unlink="e2"/);
  assert.match(html,/Свободные чеки/);
  assert.match(html,/data-pr-ar-link="e3"/);
  assert.match(html,/data-pr-ar-close="admin:a1">Закрыть авансовый отчёт/);
  assert.match(html,/data-pr-ar-delete="adv-3">Удалить/);
  assert.match(html,/ошибочная выдача · отменён/);
});

test('действия уходят в /finance/advance-reports с spaceId, ответ обновляет сводку', async () => {
  const calls=[];
  const ctx=makeCtx({
    fetchArmadaApi:async (url,opts)=>{ calls.push({url,opts}); return {ok:true,json:async()=>({report:report()})}; },
    armadaApiJsonHeaders:()=>({'Content-Type':'application/json'}),
    payrollAcctSpaceId:()=> 'sp1',
  });
  vm.runInContext(main,ctx);
  const res=await ctx.payrollArAction('PATCH',{action:'link',expenseId:'e1',section:'expenses'});
  assert.equal(res.ok,true);
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'/finance/advance-reports');
  assert.equal(calls[0].opts.method,'PATCH');
  const body=JSON.parse(calls[0].opts.body);
  assert.equal(body.spaceId,'sp1');
  assert.equal(body.action,'link');
  assert.equal(body.expenseId,'e1');
  assert.match(body.date,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(vm.runInContext('payrollArCache.summary.issued',ctx),25000);
});
