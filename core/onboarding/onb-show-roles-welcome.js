/* Функции из onboarding.js (showRolesWelcome, maybeAdmin, maybeDriver, maybeCustomer …) — перенесено без изменений, фаза 7.4. Грузится ДО onboarding.js. */

function showRolesWelcome(){
  if(done(KEYS.rolesWelcome)) return;
  if(welcomeEl) return;
  let idx=0;
  welcomeEl=document.createElement('div');
  welcomeEl.className='onboard-welcome';
  welcomeEl.setAttribute('role','dialog');
  welcomeEl.setAttribute('aria-modal','true');
  document.body.appendChild(welcomeEl);
  document.body.classList.add('onboard-active');

  function paint(){
    const slide=ROLES_WELCOME[idx];
    const isLast=idx>=ROLES_WELCOME.length-1;
    welcomeEl.innerHTML=`
        <div class="onboard-welcome-card">
          <div class="onboard-welcome-brand armada-wordmark">
            <span class="armada-wordmark-icon" aria-hidden="true"><img src="/brand/armada-mark.svg" alt="" width="22" height="22" decoding="async" /></span>
            <span class="armada-wordmark-name">АРМАДА</span>
          </div>
          <div class="onboard-meta">${idx+1} из ${ROLES_WELCOME.length}</div>
          <h2>${onbEsc(slide.title)}</h2>
          <div class="onboard-welcome-body">${slide.body}</div>
          <div class="onboard-welcome-dots">${ROLES_WELCOME.map((_,i)=>`<span class="${i===idx?'on':''}"></span>`).join('')}</div>
          <div class="onboard-welcome-actions">
            <button type="button" class="ghost onboard-welcome-skip">Пропустить</button>
            <div class="onboard-nav">
              ${idx>0?'<button type="button" class="secondary onboard-welcome-prev">Назад</button>':''}
              <button type="button" class="primary onboard-welcome-next">${isLast?'Выбрать роль':'Далее'}</button>
            </div>
          </div>
          <p class="hint onboard-welcome-foot"><a href="help.html" target="_blank" rel="noopener">Полная инструкция</a> · <a href="kp.html">О пилоте</a></p>
        </div>`;
    welcomeEl.querySelector('.onboard-welcome-skip').onclick=()=>{
      mark(KEYS.rolesWelcome);
      destroyWelcome();
    };
    const prev=welcomeEl.querySelector('.onboard-welcome-prev');
    if(prev) prev.onclick=()=>{ idx--; paint(); };
    welcomeEl.querySelector('.onboard-welcome-next').onclick=()=>{
      if(isLast){
        mark(KEYS.rolesWelcome);
        destroyWelcome();
      } else { idx++; paint(); }
    };
  }
  paint();
}

function maybeAdmin(){
  if(tourDisabled() || done(KEYS.admin)) return;
  setTimeout(()=>startTour(KEYS.admin, TOURS.admin), 450);
}
function maybeDriver(){
  setTimeout(()=>{
    if(!document.querySelector('#driver.show')) return;
    if(typeof isOwnerDriverCabinetMode==='function'&&isOwnerDriverCabinetMode()) return;
    if(done(KEYS.driver)) return;
    if(tourKey===KEYS.driver && tooltipEl) return;
    startTour(KEYS.driver, TOURS.driver);
  }, 550);
}
function maybeCustomer(){
  if(tourDisabled()||done(KEYS.customer)) return;
  setTimeout(()=>startTour(KEYS.customer, TOURS.customer), 400);
}

function replay(which){
  const map={admin:KEYS.admin, driver:KEYS.driver, customer:KEYS.customer};
  const key=map[which];
  if(!key || !TOURS[which]) return;
  startTour(key, TOURS[which], {force:true});
}

function openHelp(){
  var role='carrier';
  try{
    var p=(location.pathname||'').toLowerCase();
    if(/\/(v)(\/|$)/.test(p)) role='driver';
    else if(/\/(z)(\/|$)/.test(p)) role='customer';
    else if(/\/(a)(\/|$)/.test(p)) role='admin';
  }catch(_){}
  window.open('help.html?role='+role,'_blank','noopener');
}

function openRoleHelpMenu(role){
  const tourRole=role==='driver'?'driver':role==='customer'?'customer':'admin';
  const menu=document.createElement('div');
  menu.className='onboard-help-menu';
  menu.setAttribute('role','dialog');
  menu.innerHTML=`
      <div class="onboard-help-menu-card">
        <h3>Помощь</h3>
        <button type="button" class="primary" data-help-act="guide">Справка в новой вкладке</button>
        <button type="button" class="secondary" data-help-act="tour">Пройти обучение заново</button>
        <button type="button" class="ghost" data-help-act="close">Закрыть</button>
      </div>`;
  const close=()=>{ menu.remove(); document.body.classList.remove('onboard-active'); };
  menu.onclick=e=>{ if(e.target===menu) close(); };
  menu.querySelector('[data-help-act="guide"]').onclick=()=>{ window.open('help.html?role='+tourRole,'_blank','noopener'); close(); };
  menu.querySelector('[data-help-act="tour"]').onclick=()=>{ close(); replay(tourRole); };
  menu.querySelector('[data-help-act="close"]').onclick=close;
  document.body.appendChild(menu);
  document.body.classList.add('onboard-active');
}
