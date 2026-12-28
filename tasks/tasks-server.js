/* Задачи из серверного GET /tasks: клиент только отображает; локальная сборка — только fallback при недоступности API. */
let tasksServerList = null;

async function tasksServerLoad(){
  if(typeof paycalApiJson!=='function') throw new Error('API задач недоступен');
  const data=await paycalApiJson('/tasks');
  tasksServerList=Array.isArray(data&&data.tasks)?data.tasks:[];
  return tasksServerList;
}
function tasksAll(orders, invoices, rows, today){
  return Array.isArray(tasksServerList)?tasksServerList:tasksBuild(orders,invoices,rows,today);
}
/** Убрать оптимистично задачу расчёта после ввода стоимости (сервер подтвердит при следующем /tasks). */
function tasksServerDropCalc(orderId){
  if(!Array.isArray(tasksServerList)) return;
  tasksServerList=tasksServerList.filter(t=>!(t&&t.orderId===orderId&&t.type==='calc'));
}
