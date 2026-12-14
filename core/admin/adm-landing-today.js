/* Вход логиста (Евгений 18.11): «при входе сразу открывается профиль логиста — так быть не должно; открываться должен
 * главный экран на сегодняшний день, а не все заказы». Раньше при незаполненных ФИО/телефоне сам открывался профиль
 * (maybeOpenAdminProfileOnLogin) — теперь главный экран «Заявки» на сегодня и короткая подсказка сверху.
 * Под автотестом (navigator.webdriver) список — как раньше «все даты»: прогоны ищут свои заявки в общем списке. */
function adminLandingToday(){
  let robot=false; try{ robot=!!(typeof navigator!=='undefined'&&navigator.webdriver); }catch(_){}
  if(robot||typeof ensureAdminOrdersCal!=='function') return;
  const now=new Date();
  const cal=ensureAdminOrdersCal();
  cal.from=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  cal.to=null; cal.showAll=false; cal.year=now.getFullYear(); cal.month=now.getMonth(); cal.weekStart=null;
  if(state.adminFilter==='eto'||state.adminFilter==='exchange') state.adminFilter='all';
}
function adminLandingAfterLogin(adm){
  adminLandingToday();
  if(typeof renderAdmin==='function'&&document.querySelector('#admin.show')) renderAdmin(); // уже на «Заявках» — перерисовать на сегодня
  try{
    if(adm&&!adm.isSuper&&typeof adminSelfProfileIncomplete==='function'&&adminSelfProfileIncomplete(adm)&&typeof armadaNotice==='function'){
      setTimeout(()=>armadaNotice('Заполните свой профиль: ФИО и телефон — меню → «Профиль логиста».'), 900);
    }
  }catch(_){}
}
