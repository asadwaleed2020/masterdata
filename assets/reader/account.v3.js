(() => {
const KEY='ionicride.saved-guides.v1';
const q=id=>document.getElementById(id);
const status=text=>{q('state').textContent=text;};
let signedIn=false;
function readerPath(pathname) {
  try {
    const decoded=decodeURIComponent(pathname);
    if(!/^\/(?:[\p{L}\p{N}][\p{L}\p{M}\p{N}._-]*\/){1,6}$/u.test(decoded) ||
      /^\/(?:api|account|install|authors)\//i.test(decoded) ||
      (decoded.match(/\//g)||[]).length!==(pathname.match(/\//g)||[]).length) return null;
    return decoded.split('/').map(encodeURIComponent).join('/');
  } catch {return null;}
}
const path=raw=>{try{const u=new URL(raw,location.origin);return [location.origin,'https://ionicride.com'].includes(u.origin)&&!u.username&&!u.password?readerPath(u.pathname):null;}catch{return null;}};
const local=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(i=>typeof i?.url==='string'&&path(i.url)&&typeof i.title==='string').slice(0,200):[];}catch{return [];}};
const api=async (action,data)=>{
  const r=await fetch('/api/reader/'+action,{cache:'no-store',credentials:'same-origin',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
  const result=await r.json(); if(!r.ok) throw Error(result.error||'Please try again.');return result;
};
function render(list,empty,items,remove){
  const out=q(list);out.replaceChildren();
  for(const item of items){const href=path(item.url);if(!href) continue;const li=document.createElement('li'),link=document.createElement('a'),btn=document.createElement('button');link.href=href;link.textContent=item.title;btn.type='button';btn.textContent='Remove';btn.setAttribute('aria-label','Remove '+item.title);btn.addEventListener('click',async()=>{btn.disabled=true;try{await remove(item);}catch(e){status(e.message);btn.disabled=false;}});li.append(link,btn);out.append(li);}
  q(empty).hidden=out.childElementCount>0;
}
function renderLocal(){const items=local();render('local','local-empty',items,i=>{localStorage.setItem(KEY,JSON.stringify(items.filter(x=>path(x.url)!==path(i.url))));renderLocal();});q('import').disabled=items.length===0;}
async function renderCloud(){const r=await api('saved');render('cloud','cloud-empty',r.items||[],async i=>{await api('saved',{...i,saved:false});await renderCloud();status('Guide removed from your synced list.');});}
async function loadGoogle(){
  if(window.google?.accounts?.id)return;
  await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>no(Error('Google sign-in did not load. Try a supported browser.'));document.head.append(s);});
}
let attempt = 0;
let expiryTimer;
function retryState(message) {
  clearTimeout(expiryTimer);
  q('google-button').replaceChildren();
  q('one-tap').disabled=true;
  q('google-retry').hidden=false;
  q('google-retry').disabled=false;
  status(message);
}
async function setupLogin(){
  const current = ++attempt;
  q('login').hidden=false; q('one-tap').disabled=true;
  q('google-retry').hidden=true; q('google-retry').disabled=true;
  q('google-button').replaceChildren();
  status('Preparing Google sign-in…');
  const started=Date.now();
  try {
    const [cfg]=await Promise.all([api('prepare',{}),loadGoogle()]);
    const identity=window.google.accounts.id;
    identity.initialize({client_id:cfg.clientId,nonce:cfg.nonce,auto_select:false,
      use_fedcm_for_button:true,callback:async g=>{
        if(current!==attempt || !g?.credential)return;
        try{await api('login',{credential:g.credential});clearTimeout(expiryTimer);await start();}
        catch(e){if(current===attempt)retryState(e.message+' Start a new sign-in attempt below.');}
      }});
    identity.renderButton(q('google-button'),{type:'standard',size:'large',text:'continue_with',theme:'outline'});
    q('one-tap').disabled=false;
    q('one-tap').onclick=()=>{
      identity.prompt();
      status('If One Tap is unavailable, use Continue with Google above.');
    };
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(()=>{
      if(!signedIn && current===attempt) retryState('This sign-in has expired. Start a new attempt below.');
    }, Math.max(0,300000-(Date.now()-started)));
    status('Optional: connect Google to keep the same list across devices.');
  } catch(e) {
    retryState(e.message+' You can try again, or keep using on-device saves.');
  }
}
async function start(){
  renderLocal();
  let s;try{s=await api('session');}catch{status('Sync is unavailable here. On-device saves still work.');return;}
  signedIn=Boolean(s.signedIn);q('login').hidden=true;q('synced').hidden=!signedIn;
  if(!s.available){status('Google sign-in is not available here. On-device saves still work.');return;}
  if(!signedIn){await setupLogin();return;}
  status('Google sync is connected.');
  try{await renderCloud();}catch(e){status(e.message);}
}
q('import').onclick=async()=>{q('import').disabled=true;try{const items=local();for(let i=0;i<items.length;i+=50)await api('saved',{items:items.slice(i,i+50)});await renderCloud();status('Sync complete. Your account can hold up to 200 guides.');}catch(e){status(e.message);}finally{renderLocal();}};
async function end(action){try{await api(action,{});window.google?.accounts?.id?.disableAutoSelect();location.reload();}catch(e){status(e.message);}}
q('google-retry').onclick=()=>{void setupLogin();};
q('logout').onclick=()=>end('logout');
q('erase').onclick=()=>{if(confirm('Delete all synced guides and sign out on every device?'))end('erase');};
addEventListener('storage',e=>{if(e.key===KEY)renderLocal();});
start();
})();
