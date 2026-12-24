/* kontur-secure.js — вынесено из kontur-secure.html (CSP script-src 'self') */
const PUB = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsO2LEFNdFeUWY1RE6X0d
o+hCT3yEdGoNuQDtwtmsy9Bkp/y4wTj+mmcoUCWSH9fnPn0YFydo4ollr+WjXhn7
C9cTfwsIpOKbSGXYCAQx7koXucxt0C50WcQBYMzPxh0MtY+XM+5ucFJO6XRT7IgC
+bFaMU6EPWaGhnORbEawi6G7h+BjAJnwCDzIW+ZOOaEo+xR2kzTCvgxPm203Qq5f
LuB9p/Dw3fymNK4R5fX1U4u5+q1SqBkLWG8p5Mn4fzOy+rd2270AfPjq3tn2ujzV
1A6ko5r7FczgJfQ5vfgHGGQkox/c0MAYnaUdWgCPQENnU+W18UPlaGGa+sPif6SY
jwIDAQAB
-----END PUBLIC KEY-----
`;
const b64=(buf)=>btoa(String.fromCharCode(...new Uint8Array(buf)));
document.getElementById('go').onclick=async()=>{
  const msg=document.getElementById('msg'); msg.textContent='';
  try{
    const cid=document.getElementById('f-cid').value.trim();
    const csec=document.getElementById('f-csec').value.trim();
    const key=document.getElementById('f-key').value.trim();
    if(!cid&&!csec&&!key){ msg.innerHTML='<div class="err">Заполни хотя бы одно поле</div>'; return; }
    const payload=JSON.stringify({clientId:cid,clientSecret:csec,apiKey:key});
    const aesKey=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},aesKey,new TextEncoder().encode(payload));
    const der=Uint8Array.from(atob(PUB.replace(/-----[^-]+-----/g,'').replace(/\s+/g,'')),c=>c.charCodeAt(0));
    const rsa=await crypto.subtle.importKey('spki',der,{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
    const raw=await crypto.subtle.exportKey('raw',aesKey);
    const ek=await crypto.subtle.encrypt({name:'RSA-OAEP'},rsa,raw);
    document.getElementById('out').value=btoa(JSON.stringify({v:1,k:b64(ek),iv:b64(iv),d:b64(ct)}));
    msg.innerHTML='<div class="ok">Готово: шифротекст ниже.</div>';
  }catch(e){ msg.innerHTML='<div class="err">Ошибка: '+String(e.message||e)+'</div>'; }
};
document.getElementById('copy').onclick=async()=>{ const t=document.getElementById('out'); t.select(); try{ await navigator.clipboard.writeText(t.value); }catch(_){ document.execCommand('copy'); } };
