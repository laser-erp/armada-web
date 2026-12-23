/* Состояние точек маршрута (кругорейс, 23.12.2026): порядок массива routePoints — истина, kind — атрибут.
   Точка: выгружена (done — фиксируется в истории), отменена (cancelled — логист убрал в рейсе), иначе запланирована. */
function routePointIsDone(p){ return !!(p&&(p.doneAt||p.status==='done')); }
function routePointIsCancelled(p){ return !!(p&&(p.status==='cancelled'||p.cancelledAt)); }
function routePointPlanned(p){ return !!p&&!routePointIsDone(p)&&!routePointIsCancelled(p); }
function routePointsPlanned(pts){ return (pts||[]).filter(routePointPlanned); }
function routePointIndex(pts, id){ return (pts||[]).findIndex(p=>p&&String(p.id||'')===String(id||'')); }
function routePointCurrent(pts){ return routePointsPlanned(pts)[0]||null; }
function routePointAfter(pts, id){ const arr=pts||[]; const i=routePointIndex(arr,id); if(i<0) return null; for(let k=i+1;k<arr.length;k++) if(routePointPlanned(arr[k])) return arr[k]; return null; }
function routePointMarkDone(pts,id,at){ const p=(pts||[])[routePointIndex(pts,id)]; if(p){ p.doneAt=at||new Date().toISOString(); p.status='done'; } return p||null; }
function routePointUnmarkDone(pts,id){ const p=(pts||[])[routePointIndex(pts,id)]; if(p&&routePointIsDone(p)){ delete p.doneAt; if(p.status==='done') p.status='planned'; } return p||null; }
function routePointCancel(pts,id,at){ const p=(pts||[])[routePointIndex(pts,id)]; if(p&&!routePointIsDone(p)){ p.cancelledAt=at||new Date().toISOString(); p.status='cancelled'; } return p||null; }
function routePointsMove(pts,id,delta){ const arr=pts||[]; const i=routePointIndex(arr,id); if(i<0) return false; const j=i+delta; if(j<0||j>=arr.length) return false; if(!routePointPlanned(arr[i])||!routePointPlanned(arr[j])) return false; const t=arr[j]; arr[j]=arr[i]; arr[i]=t; return true; }
function routePointsProgress(pts){ const all=pts||[]; const planned=routePointsPlanned(all); return {total:all.length,done:all.filter(routePointIsDone).length,cancelled:all.filter(routePointIsCancelled).length,left:planned.length,current:planned[0]||null}; }
function routePointKindLabel(kind){ return kind==='unloading'?'выгрузка':'загрузка'; }
