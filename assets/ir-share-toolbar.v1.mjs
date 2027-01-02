const NS = 'http://www.w3.org/2000/svg';
const paths = {
 google: '<path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.65-.35-3.91H24v7.41h11.03c-.48 2.58-1.94 4.77-4.13 6.23v5.18h6.68c3.91-3.61 6.03-8.93 6.03-14.91z"/><path fill="#34A853" d="M24 44c5.58 0 10.26-1.85 13.68-5.01L31 33.81c-1.85 1.24-4.22 1.98-7 1.98-5.38 0-9.94-3.63-11.57-8.52H5.55v5.34C8.96 39.38 15.93 44 24 44z"/><path fill="#FBBC05" d="M12.43 27.27a12.06 12.06 0 0 1 0-7.54v-5.34H5.55a20.06 20.06 0 0 0 0 18.22z"/><path fill="#EA4335" d="M24 9.5c3.04 0 5.75 1.05 7.9 3.12l5.92-5.92C34.24 3.37 29.58 2 24 2 15.93 2 8.96 6.62 5.55 13.33l6.88 5.34C14.06 13.78 18.62 9.5 24 9.5z"/>',
 whatsapp: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M21 11.7a9 9 0 0 1-13.4 7.8L3 21l1.5-4.5A9 9 0 1 1 21 11.7Z"/><path fill="currentColor" d="M8.4 7.8c.3-.2.7-.2.9.2l1.3 2.5c.2.4.1.7-.2 1l-.7.8c.9 1.8 2.2 3.1 4 4l.9-1.1c.3-.3.6-.4 1-.2l2.4 1.2c.4.2.5.5.4.9-.3 1.2-1.3 2-2.5 2-4.7-.5-9.7-5.2-10-9.7 0-.7.9-1.4 2.5-1.6z"/>',
 facebook: '<path fill="currentColor" d="M14.2 22v-9h3l.45-3.5H14.2V7.3c0-1 .3-1.7 1.8-1.7h1.9V2.4A24 24 0 0 0 15 2c-3 0-5 1.8-5 5.2v2.3H6.8V13H10v9z"/>',
 x: '<path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.4L5.5 22H2.3l7.2-8.4L1.8 2h6.5l4.5 6.8L18.9 2zm-1.1 18h1.7L7.3 3.8H5.5z"/>',
 linkedin: '<path fill="currentColor" d="M4 8.5h3.5V21H4zM5.8 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4M10 8.5h3.4v1.7h.1c.5-.9 1.7-2 3.5-2 3.7 0 4.4 2.4 4.4 5.5V21h-3.6v-6.5c0-1.7 0-3.8-2.3-3.8s-2.7 1.8-2.7 3.7V21H10z"/>'
};
function el(tag,cls,text) {
 const e=document.createElement(tag); if(cls)e.className=cls;if(text)e.textContent=text;return e;
}
function icon(name) {
 const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox',name==='google'?'0 0 48 48':'0 0 24 24');
 s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');s.innerHTML=paths[name];return s;
}
function anchor(href,cls,label) {
 const a=el('a',cls);a.href=href;a.target='_blank';a.rel='noopener noreferrer';
 if(label){a.setAttribute('aria-label',label);a.title=label;}return a;
}
export function unifyArticleActions(root,home,arabic=false) {
 const existing=root.querySelector('[data-ir-unified-share]');if(existing)return existing;
 const url=home.origin+home.pathname, enc=encodeURIComponent(url);
 const title=root.querySelector('h1')?.textContent.trim()||'';
 const actions=el('div','ir-article-actions ir-share-toolbar');
 actions.setAttribute('data-ir-unified-share','');actions.setAttribute('role','group');
 actions.setAttribute('aria-label',arabic?'مشاركة الدليل':'Share and save guide');
 const google=anchor('https://www.google.com/preferences/favorites?q=ionicride.com','ir-google-article-favorite',arabic?'إضافة آيونيك رايد إلى مفضلة Google':'Add IonicRide to your Google Search favorites');
 google.append(icon('google'),el('span','',arabic?'أضف إلى مفضلة Google':'Add to favorites on Google'));
 const socials=el('div','ir-share-socials');
 const shareLinks=[
  ['whatsapp','WhatsApp','https://wa.me/?text='+encodeURIComponent(title+' '+url)],
  ['facebook','Facebook','https://www.facebook.com/sharer/sharer.php?u='+enc],
  ['x','X','https://twitter.com/intent/tweet?url='+enc],
  ['linkedin','LinkedIn','https://www.linkedin.com/sharing/share-offsite/?url='+enc]
 ];
 for(const [name,label,href] of shareLinks){
  const a=anchor(href,'ir-share-icon ir-share-'+name,arabic?'مشاركة عبر '+label:'Share on '+label);
  a.append(icon(name));socials.append(a);
 }
 const more=el('details','ir-share-more'),summary=el('summary','',arabic?'المزيد':'More'),menu=el('div','ir-share-menu');
 more.append(summary,menu);
 const reddit=anchor('https://www.reddit.com/submit?url='+enc,'',null);reddit.textContent=arabic?'مشاركة على Reddit':'Share on Reddit';
 const copy=el('button','',arabic?'نسخ الرابط':'Copy link');copy.type='button';copy.hidden=true;copy.setAttribute('data-ir-copy','');
 const save=el('button','',arabic?'حفظ في آيونيك رايد':'Save to IonicRide');save.type='button';save.hidden=true;save.setAttribute('data-ir-save','');save.setAttribute('aria-pressed','false');
 const account=el('a','',arabic?'الحساب':'My account');account.href='/account/';
 menu.append(reddit,copy,save,account);socials.append(more);
 const status=el('span','ir-share-status');status.setAttribute('role','status');status.setAttribute('data-ir-status','');
 actions.append(google,socials,status);
 const place=root.querySelector('.byline, .ir-article-date, .entry-meta, .article-meta')||root.querySelector('h1');
 if(!place)return null;
 // Replace only known sharing controls, never article content or unrelated widgets.
 for(const old of root.querySelectorAll('.ir-article-actions, .ir-google-article-favorite'))old.remove();
 for(const old of root.querySelectorAll('.share')){
  if(old.querySelector('a[href*="wa.me"],a[href*="facebook.com/sharer"],a[href*="twitter.com/intent"],a[href*="linkedin.com/sharing"],a[href*="reddit.com/submit"]'))old.remove();
 }
 place.after(actions);
 const cleanFooter=()=>document.querySelectorAll('footer .ir-google-favorite, .ir-news-footer .ir-google-favorite').forEach(x=>x.remove());
 cleanFooter();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',cleanFooter,{once:true});
 if(document.readyState!=='complete')window.addEventListener('load',cleanFooter,{once:true});
 return actions;
}
