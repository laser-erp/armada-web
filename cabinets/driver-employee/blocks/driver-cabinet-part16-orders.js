/* АРМАДА driver-cabinet — свайп списка заказов и сборка истории по дням. Фаза 7.4: деление driver-cabinet-part16.js, перенос без изменений. */
function wireOrdersSwipe(){
  const ACTION_W=118;
  document.querySelectorAll('#orders-list .swipe-item').forEach(item=>{
    const front=item.querySelector('.swipe-front');
    if(!front || item.dataset.canStart!=='1') return;
    let startX=0, startY=0, dx=0, tracking=false, horizontal=false;
    const setX=(x)=>{ front.style.transform=`translateX(${x}px)`; };
    const closeOthers=()=>{
      document.querySelectorAll('#orders-list .swipe-item').forEach(other=>{
        if(other===item) return;
        const f=other.querySelector('.swipe-front');
        if(f){ f.style.transform='translateX(0)'; other.dataset.open='0'; }
      });
    };
    front.addEventListener('touchstart',e=>{
      const t=e.changedTouches[0]; startX=t.clientX; startY=t.clientY; dx=0; tracking=true; horizontal=false;
    },{passive:true});
    front.addEventListener('touchmove',e=>{
      if(!tracking) return;
      const t=e.changedTouches[0];
      const adx=t.clientX-startX, ady=t.clientY-startY;
      if(!horizontal){
        if(Math.abs(adx)<8 && Math.abs(ady)<8) return;
        if(Math.abs(ady)>Math.abs(adx)){ tracking=false; return; }
        horizontal=true; closeOthers();
      }
      dx=Math.min(0, Math.max(-ACTION_W, adx));
      setX(dx);
    },{passive:true});
    front.addEventListener('touchend',()=>{
      if(!tracking && !horizontal) return;
      tracking=false;
      const open=dx<-ACTION_W*0.4;
      setX(open?-ACTION_W:0);
      item.dataset.open=open?'1':'0';
      dx=open?-ACTION_W:0;
    });
    // mouse (desktop preview)
    front.addEventListener('mousedown',e=>{
      startX=e.clientX; startY=e.clientY; dx=0; tracking=true; horizontal=false;
      const move=ev=>{
        if(!tracking) return;
        const adx=ev.clientX-startX, ady=ev.clientY-startY;
        if(!horizontal){
          if(Math.abs(adx)<6 && Math.abs(ady)<6) return;
          if(Math.abs(ady)>Math.abs(adx)){ tracking=false; return; }
          horizontal=true; closeOthers();
        }
        dx=Math.min(0, Math.max(-ACTION_W, adx));
        setX(dx);
      };
      const up=()=>{
        document.removeEventListener('mousemove',move);
        document.removeEventListener('mouseup',up);
        if(!tracking && !horizontal) return;
        tracking=false;
        const open=dx<-ACTION_W*0.4;
        setX(open?-ACTION_W:0);
        item.dataset.open=open?'1':'0';
      };
      document.addEventListener('mousemove',move);
      document.addEventListener('mouseup',up);
    });
  });
  document.querySelectorAll('#orders-list .swipe-start').forEach(btn=>{
    btn.onclick=()=>beginAssigned(btn.dataset.id, true);
  });
}
function driverHistoryDayBundles(){
  if(!state.driverHistOpen || typeof state.driverHistOpen!=='object') state.driverHistOpen={};
  const shifts=(state.shifts||[])
    .filter(s=>(typeof shiftBelongsToDriver==='function'&&shiftBelongsToDriver(s)) || (!s.driverId && DRIVER_COMPANY_ID && s.ownCompanyId===DRIVER_COMPANY_ID))
    .slice()
    .sort((a,b)=>new Date(b.startedAt||0)-new Date(a.startedAt||0));
  const byDay=new Map();
  shifts.forEach(s=>{
    const key=dayKeyFromIso(s.startedAt)||dayKeyFromIso(s.endedAt)||'без-даты';
    if(!byDay.has(key)) byDay.set(key,{dayKey:key, shifts:[], orders:[]});
    byDay.get(key).shifts.push(s);
    (s.orders||[]).forEach(o=>{
      const full=(state.orders||[]).find(x=>x.id===o.id)||o;
      if(!full) return;
      if(typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(full)) return;
      const closeKey=full.closedAt?dayKeyFromIso(full.closedAt):null;
      if(closeKey && closeKey!==key) return;
      const b=byDay.get(key);
      if(!b.orders.some(x=>x.id===full.id)) b.orders.push(full);
    });
  });
  // заказы водителя без смены — в день закрытия / создания
  (state.orders||[]).filter(o=>driverHistoryDisplayEligible(o)).forEach(o=>{
    const key=dayKeyFromIso(o.closedAt||o.cancelledAt||o.createdAt)||'без-даты';
    if(!byDay.has(key)) byDay.set(key,{dayKey:key, shifts:[], orders:[]});
    const b=byDay.get(key);
    if(!b.orders.some(x=>x.id===o.id)) b.orders.push(o);
  });
  return [...byDay.values()].map(b=>{
    const orders=b.orders.filter(o=>driverHistoryDisplayEligible(o)).slice().sort((a,c)=>(a.sequentialNumber||0)-(c.sequentialNumber||0));
    let pay=0;
    const openShift=b.shifts.find(s=>!s.endedAt);
    const shiftForKm=openShift||b.shifts[0]||null;
    const kmDisp=typeof driverDayKmDisplay==='function'?driverDayKmDisplay(shiftForKm, orders):{km:0,hint:''};
    const payIds=new Set();
    orders.forEach(o=>{
      if(payIds.has(o.id)) return;
      payIds.add(o.id);
      const p=effectivePay(o); if(p!=null) pay+=p;
    });
    const label=b.shifts[0]?dayOnly(b.shifts[0].startedAt):(orders[0]?dayOnly(orders[0].closedAt||orders[0].createdAt):b.dayKey);
    const plate=(b.shifts.find(s=>s.vehiclePlate)||{}).vehiclePlate||(orders[0]&&orders[0].vehiclePlate)||'—';
    return {
      id:b.dayKey, dayKey:b.dayKey, label, plate, openShift:!!openShift,
      shifts:b.shifts, orders, km:kmDisp.km, kmHint:kmDisp.hint, pay, count:orders.length
    };
  }).sort((a,b)=>String(b.dayKey).localeCompare(String(a.dayKey)));
}
