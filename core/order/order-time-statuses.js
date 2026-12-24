/* Время по статусам (макет 21.12, вариант A): хронология рейса и итоги по времени.
   Чистые функции по заказу — данные из фактов рейса (createdAt/departAt/arrivedAt/loadedAt/endAt/closedAt)
   и точек кругорейса (routePoints[].doneAt). */
function otsTs(v){ const t=Date.parse(String(v||'')); return Number.isFinite(t)?t:null; }
function otsClock(ts){ if(ts==null) return '—'; const d=new Date(ts); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function otsDur(min){
  if(min==null||!Number.isFinite(min)) return '—';
  const m=Math.max(0,Math.round(min)); const h=Math.floor(m/60); const r=m%60;
  return h?(r?h+' ч '+r+' мин':h+' ч'):r+' мин';
}
function otsMinutes(a,b){ const x=otsTs(a), y=otsTs(b); if(x==null||y==null) return null; return Math.max(0,(y-x)/60000); }
function otsRoundPoints(o){ return (o&&Array.isArray(o.routePoints)&&o.routePoints.length>2)?o.routePoints:[]; }

/** Хронология рейса: [{key,label,short,address,ts,state,sub,point,cancelled}] по порядку. */
function orderTimeChronology(o){
  if(!o) return [];
  const rp=otsRoundPoints(o);
  const rows=[];
  const add=(key,label,short,val)=>rows.push({key,label,short,address:'',ts:otsTs(val),point:false,cancelled:false});
  add('created','Заказ создан','создания',o.createdAt);
  if(o.acceptedAt) add('accepted','Принял заказ','принятия заказа',o.acceptedAt); // факт из оболочки (бот / /v)
  add('depart','Выехал','выезда',o.departAt);
  add('arrive','Прибыл на загрузку','прибытия на загрузку',o.arrivedAt);
  if(rp.length){
    rp.forEach((p,i)=>{
      const kind=p&&p.kind==='unloading'?'Выгрузка':'Загрузка';
      const cancelled=!!(p&&(p.status==='cancelled'||p.cancelledAt));
      rows.push({key:'pt'+i,label:'Точка '+(i+1)+' · '+kind,short:'точки '+(i+1),address:String((p&&p.address)||''),
        ts:otsTs(p&&p.doneAt),point:true,cancelled:cancelled});
    });
  }else{
    add('loaded','Загрузился и выехал с погрузки','загрузки',o.loadedDepartAt||o.loadedAt);
    add('unload','Прибыл на выгрузку','прибытия на выгрузку',o.endAt);
  }
  add('closed','Закрыт','закрытия',o.closedAt);
  let nextSeen=false;
  rows.forEach((r,i)=>{
    r.sub='';
    if(r.cancelled){ r.state='future'; r.sub='отменена'; return; }
    if(r.ts!=null){
      let nx=null; for(let k=i+1;k<rows.length;k++){ if(rows[k].ts!=null&&!rows[k].cancelled){ nx=rows[k]; break; } }
      r.state='done';
      if(nx) r.sub=otsDur((nx.ts-r.ts)/60000)+' до '+nx.short;
      else { const f=rows.slice(i+1).find(x=>!x.cancelled); if(f) r.sub='ожидается '+f.short; }
    }else{
      if(!nextSeen){ r.state='next'; nextSeen=true; } else r.state='future';
    }
  });
  return rows;
}

/** Итоги по времени: [{label, minutes}] (минуты или null). */
function orderTimeTotals(o){
  if(!o) return [];
  const rp=otsRoundPoints(o);
  const out=[];
  const add=(label,min)=>out.push({label,minutes:min});
  add(o.acceptedAt?'Принял → Выехал':'Создан → Выехал', otsMinutes(o.acceptedAt||o.createdAt,o.departAt));
  add('До загрузки', otsMinutes(o.departAt,o.arrivedAt));
  add('На загрузке', otsMinutes(o.arrivedAt,o.loadedDepartAt||o.loadedAt));
  add('С грузом', otsMinutes(o.loadedDepartAt||o.loadedAt,o.endAt));
  if(rp.length){
    const done=rp.filter(p=>p&&otsTs(p.doneAt)!=null);
    let between=null;
    if(done.length>1) between=(otsTs(done[done.length-1].doneAt)-otsTs(done[0].doneAt))/60000;
    add('Между точками ('+done.length+' из '+rp.length+')',between);
  }
  add('Всего', otsMinutes(o.createdAt,o.closedAt));
  return out;
}
