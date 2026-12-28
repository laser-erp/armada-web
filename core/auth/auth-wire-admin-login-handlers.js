/* Функции из auth.js (wireAdminLoginHandlers, armadaApiVerifyAdmin) — перенесено без изменений, фаза 7.4. Грузится ДО auth.js. */
function wireAdminLoginHandlers(){
  if(typeof loginAdmin!=='function') return;
  const ok=$('pin-ok');
  if(ok){
    ok.type='button';
    ok.onclick=()=>loginAdmin();
  }
  const pin=$('pin-input');
  if(pin){
    pin.onkeydown=e=>{
      if(e.key==='Enter'){ e.preventDefault(); loginAdmin(); }
    };
  }
  const pinReveal=$('pin-input-reveal');
  if(pin&&pinReveal&&!pinReveal.dataset.wired){
    pinReveal.dataset.wired='1';
    pinReveal.onclick=()=>{
      const masked=pin.type==='password'||pin.classList.contains('auth-pin-masked');
      if(pin.type==='password') pin.type='text';
      pin.classList.toggle('auth-pin-masked', !masked);
      pinReveal.textContent=masked?'Скрыть':'Показать';
      pinReveal.setAttribute('aria-pressed', masked?'true':'false');
      pinReveal.setAttribute('aria-label', masked?'Скрыть PIN':'Показать PIN');
    };
  }
  const inn=$('admin-login-inn');
  if(inn){
    inn.onkeydown=e=>{
      if(e.key==='Enter'){ e.preventDefault(); loginAdmin(); }
    };
  }
  const back=$('pin-back');
  if(back && typeof backFromEntryLogin==='function'){
    back.type='button';
    back.onclick=()=>backFromEntryLogin();
  }
}

async function armadaApiVerifyAdmin(login, pin){
  if(!API_BASE || !login || !pin) return null;
  try{
    const res=await fetchWithTimeout(`${API_BASE}/auth/verify-admin`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify({ login, pin })
    }, 25000);
    const data=await res.json().catch(()=>({}));
    if(res.status===401) return { invalidCredentials:true, error:data.error||'invalid_credentials' };
    if(res.status===429) return { rateLimited:true, error:'rate_limited' };
    if(res.ok && data.token){
      setArmadaApiToken(data.token);
      return data;
    }
    return { unavailable:true, status:res.status };
  }catch(err){
    console.warn('armada-api verify-admin', err);
    return { unavailable:true };
  }
}
