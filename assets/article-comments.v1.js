(() => {
 const root=document.querySelector('[data-ir-comments]'), canonical=document.querySelector('link[rel=canonical]');
 if(!root||!canonical)return;
 const article=new URL(canonical.href).pathname, base='/api/comments';
 let challenge, gis;
 const node=(tag,text,attrs={})=>{const el=document.createElement(tag); if(text)el.textContent=text; for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v); return el;};
 const button=(text,fn)=>{const b=node('button',text,{type:'button'}); b.addEventListener('click',()=>run(fn,b));return b;};
 const status=node('p','',{role:'status'});
 const run=async(fn,b)=>{if(b)b.disabled=true;try{await fn();}catch(e){status.textContent=e.message||'Comments are temporarily unavailable.';}finally{if(b)b.disabled=false;}};
 async function reader(action,data){
  const r=await fetch('/api/reader/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const x=await r.json();if(!r.ok)throw Error(x.error||'Account request failed');return x;
 }
 async function api(action,b){
  const u=base+'?action='+action+(b===undefined?'&article='+encodeURIComponent(article):'');
  const r=await fetch(u,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
  if(r.status===404&&action==='list')return {enabled:false};
  const x=await r.json();if(!r.ok)throw Error(x.error||'Request failed');return x;
 }
 function loadGIS(){
  return gis??=new Promise((resolve,reject)=>{
   const s=node('script','',{src:'https://accounts.google.com/gsi/client',async:''});
   s.addEventListener('load',()=>window.google?.accounts?.id?resolve():reject(Error('Google sign-in did not load.')));
   s.addEventListener('error',()=>{gis=null;s.remove();reject(Error('Google sign-in did not load.'));});document.head.append(s);
  });
 }
 async function signIn(slot){
  const ch=await reader('prepare',{});
  await loadGIS();
  challenge=ch;
  window.google.accounts.id.initialize({client_id:challenge.clientId,nonce:challenge.nonce,auto_select:false,
    callback:r=>run(async()=>{try{await reader('login',{credential:r.credential});status.textContent='Signed in.';await paint();}
    catch(e){slot.replaceChildren(button('Try sign-in again',()=>signIn(slot)));throw e;} })});
  slot.replaceChildren();
  window.google.accounts.id.renderButton(slot,{type:'standard',theme:'outline',text:'signin_with'});
 }
 function label(title,input){const l=node('label',title);l.append(input);return l;}
 function comment(c){
  const row=node('li','');row.append(node('h4',c.name),node('p',c.body));return row;
 }
 async function paint(){
  const data=await api('list');
  if(!data.enabled){root.hidden=true;return;}
  root.hidden=false;
  const session=await api('status',{}), title=node('h2','Comments'), privacy=node('p',
   'Comments are reviewed before publication. Only your chosen display name and approved comment are public. We do not save your Google email with comments. Don’t include contact details or links. You can remove your own comments when signed in.');
  const privacyLink=node('a','Privacy policy',{href:'/privacy-policy/'});
  privacy.append(' ',privacyLink);
  const list=node('ul'); if(!data.comments.length)list.append(node('li','No approved comments yet.'));
  for(const c of data.comments){
   const row=comment(c);
   if(session.signedIn)row.append(button('Report comment',async()=>{await api('report',{id:c.id});status.textContent='Report sent.';}));
   list.append(row);
  }
  root.replaceChildren(title,privacy,status,list);
  if(!session.signedIn){const slot=node('div');slot.append(button('Continue with Google',()=>signIn(slot)));root.append(slot);return;}
  const form=node('form'), name=node('input','',{required:'',maxlength:'50',autocomplete:'nickname'}), body=node('textarea','',{required:'',maxlength:'1500',rows:'4'});
  const submit=node('button','Send for review',{type:'submit'});
  form.append(label('Display name',name),label('Your comment',body),submit);
  form.addEventListener('submit',e=>{e.preventDefault();run(async()=>{await api('submit',{article,name:name.value,body:body.value});status.textContent='Comment sent for review.';await paint();},submit);});
  root.append(form,button('Sign out',async()=>{await reader('logout',{});window.google?.accounts?.id?.disableAutoSelect();status.textContent='Signed out.';await paint();}));
  const mine=await api('mine',{article});
  if(mine.comments.length){
   const details=node('details');details.append(node('summary','My submissions'));
   const own=node('ul');for(const c of mine.comments){const row=comment(c);row.append(node('p','Status: '+c.state),button('Remove my comment',async()=>{await api('remove',{id:c.id});status.textContent='Comment removed.';await paint();}));own.append(row);}details.append(own);root.append(details);
  }
  if(session.moderator){
   const admin=node('details');admin.append(node('summary','Moderation queue'));
   admin.append(button('Load queue',async()=>{
    const result=await api('queue',{}), queue=node('ul');
    if(!result.comments.length)queue.append(node('li','Queue is empty.'));
    for(const c of result.comments){
     const row=comment(c);row.append(node('p',c.article+' • '+c.state+' • '+c.reports+' report(s)'));
     const control=(name,state)=>button(name,async()=>{await api('moderate',{id:c.id,state});row.remove();status.textContent='Moderation saved.';});
     if(c.state==='pending')row.append(control('Approve and publish','approved'));
     row.append(control('Reject / unpublish','rejected'));
     if(c.reports)row.append(control('Dismiss reports','dismiss'));
     queue.append(row);
    }
    admin.querySelector('ul')?.remove();admin.append(queue);
   }));
   root.append(admin);
  }
 }
 root.hidden=true;
 paint().catch(()=>{root.hidden=true;});
})();