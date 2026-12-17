const d=document;
const articleMeta=d.querySelector('meta[property="og:type"][content="article"]');
const canonical=d.querySelector('link[rel="canonical"]');
const h1=d.querySelector('main h1, [role="main"] h1, article h1');
const main=h1?.closest('main,[role="main"],article');
function node(tag,className,text){
  const x=d.createElement(tag);
  if(className)x.className=className;
  if(text)x.textContent=text;
  return x;
}
function link(text,href){const a=node('a','',text);a.href=href;return a}
function asset(tag,attr,path){
  if(d.querySelector(tag+'['+attr+'="'+path+'"]'))return;
  const x=node(tag);x.setAttribute(attr,path);if(tag==='link')x.rel='stylesheet';d.head.append(x);
}
function escAnchor(x){try{return '#'+encodeURIComponent(x)}catch{return ''}}
function getTranslation(arabic){
 return arabic
   ? {home:'الرئيسية',contents:'في هذه الصفحة',share:'واتساب',copy:'نسخ الرابط',save:'حفظ',account:'الحساب',correct:'اقتراح تصحيح',keep:'اقرأ أيضاً',latest:'أدلة وأدوات من آيونيك رايد',services:['أدلة المواصلات','الأدوات اليومية','أدلة التسوق'],updated:'آخر تحديث',published:'تاريخ النشر',disclosure:'قد نحصل على عمولة عند الشراء من خلال بعض الروابط في هذه الصفحة.',learn:'الإفصاح عن الروابط',author:'بقلم',bio:'يعمل أسعد وليد في الإمارات منذ نحو عشر سنوات. كتب لعدة مواقع بصفته كاتباً مستقلاً، ويبحث ويكتب أدلة عملية لموقع آيونيك رايد.'}
   : {home:'Home',contents:'On this page',share:'WhatsApp',copy:'Copy link',save:'Save',account:'Account',correct:'Suggest a correction',keep:'Keep reading',latest:'IonicRide guides and tools',services:['Getting Around','UAE tools','Shopping guides'],updated:'Updated',published:'Published',disclosure:'We may earn a commission from qualifying purchases through links on this page.',learn:'Affiliate disclosure',author:'By',bio:'Asad Waleed has worked in the UAE for about 10 years and has written freelance for several websites. At IonicRide, he researches and writes practical guides to everyday life in the UAE.'}
}
function date(lang,t){
  const changed=d.querySelector('meta[property="article:modified_time"]')?.content;
  const published=d.querySelector('meta[property="article:published_time"]')?.content;
  const stamp=changed||published;if(!stamp)return;
  const date=new Date(stamp);if(!Number.isFinite(date.getTime()))return;
  const time=node('time','',new Intl.DateTimeFormat(lang,{timeZone:'Asia/Dubai',day:'numeric',month:'long',year:'numeric'}).format(date));time.dateTime=stamp;
  const p=node('p','ir-article-rollout-date',changed?t.updated+' ':t.published+' ');
  p.append(time);return p;
}
function addFeedback(parent,t){
 const box=node('section','ir-article-rollout-feedback');
 box.append(link(t.correct,'/contact-us/'));parent.append(box);
}
function addCommentsHook(parent){
 if(parent.querySelector('[data-ir-comments]')||d.querySelector('[data-ir-comments]'))return;
 const comments=node('section');comments.hidden=true;comments.setAttribute('data-ir-comments','');parent.append(comments);
}
function addNewsletter(parent,arabic){
 if(d.querySelector('#ionicride-weekly,[data-beehiiv-form]'))return;
 const card=node('section','ir-newsletter'); card.id='ionicride-weekly'; card.setAttribute('aria-labelledby','ir-rollout-newsletter-heading');
 const kicker=node('p','ir-newsletter-kicker',arabic?'نشرة آيونيك رايد الأسبوعية':'IONICRIDE WEEKLY');
 const h=node('h2','',arabic?'أخبار الإمارات وأدلتها وعروضها في بريدك':'Get UAE news, guides and deals in your inbox');h.id='ir-rollout-newsletter-heading';
 const copy=node('p','',arabic?'اشترك لتصلك آخر أخبار الإمارات وأفكار لعطلة نهاية الأسبوع وعروض تستحق الاطلاع. لا تحتاج إلى حساب.':'Subscribe to IonicRide Weekly for the latest UAE updates, weekend ideas, and discounts worth checking. One email a week, no account needed.');
 const mount=node('div','ir-newsletter-form');
 const foot=node('p','ir-newsletter-note',arabic?'الاشتراك مجاني ويمكنك الإلغاء في أي وقت.':'Free to subscribe. Unsubscribe anytime.');
 card.append(kicker,h,copy,mount,foot);parent.append(card);
 asset('link','href','/assets/ir-newsletter.v1.css');
 const form=node('script'); form.async=true;form.setAttribute('data-beehiiv-form','a4fc4005-f567-41f3-8e08-1470932ab046');form.src='https://subscribe-forms.beehiiv.com/v3/loader.js';mount.append(form);
}
function articleScope(title){
 const post=title.closest('article');
 if(post&&!post.classList.contains('loop-entry'))return post;
 return title.closest('main,[role="main"]');
}
function enhance(home){
 const arabic=home.pathname.startsWith('/ar/') || /^ar(?:-|$)/i.test(d.documentElement.lang) || d.documentElement.dir==='rtl';
 const t=getTranslation(arabic);const lang=arabic?'ar-AE':d.documentElement.lang||'en-AE';
 const root=articleScope(h1); if(!root||root.classList.contains('ir-article-rollout'))return;
 if(arabic){root.setAttribute('dir','rtl');root.setAttribute('lang','ar-AE');}
 const core=root.querySelector('.entry-content,.ir-decision-guide,[itemprop="articleBody"]')||root;
 const hero=root.querySelector('figure.ir-lead,figure.ir-guide-cover,figure.post-thumbnail,figure.featured-figure')||
   [...core.querySelectorAll('figure')].find(f=>f.querySelector('img')&&!f.closest('aside,.related,.related-posts,.loop-entry'));
 const postHeader=h1.closest('.entry-header,header');
 const hasCrumb=d.querySelector('nav[aria-label="Breadcrumb"],[aria-label="Breadcrumb"],.crumb,.breadcrumbs,.kadence-breadcrumbs,.rank-math-breadcrumb,.yoast-breadcrumb')||
   d.querySelector('nav[aria-label="Breadcrumbs"]');
 if(!hasCrumb){
   const nav=node('nav','ir-article-rollout-crumb');nav.setAttribute('aria-label',t.home);
   const path=home.pathname.split('/').filter(Boolean);const category=d.querySelector('meta[property="article:section"]')?.content;
   const taxonomy=root.querySelector('.entry-taxonomies a[href], a[rel="tag"]');
   nav.append(link(t.home,'/'),' › ');
   if(taxonomy)nav.append(link(taxonomy.textContent.trim(),taxonomy.href),' › ');
   else if(category&&path.length>1)nav.append(link(category,'/'+path[0]+'/'),' › ');
   const current=node('span','',h1.textContent.trim());current.setAttribute('aria-current','page');nav.append(current);
   (postHeader||h1).before(nav);
 }
 if(core.querySelector('a[href*="tag=ionicride-21"],a[href*="s.noon.com/"],a[rel~="sponsored"]')&&!core.querySelector('.disclosure,.affiliate-disclosure,.ir-article-disclosure,[data-affiliate-disclosure]')){
   const line=node('p','ir-article-rollout-disclosure',t.disclosure+' ');line.append(link(t.learn,'/affiliate-disclosure/'));
   (postHeader||h1).before(line);
 }
 h1.classList.add('ir-article-rollout-title');
 const existingDate=root.querySelector('.byline,.entry-meta,.article-meta,.meta time,[itemprop="datePublished"]');
 let after=postHeader||h1;
 if(!postHeader){
   const intro=h1.nextElementSibling;
   if(intro?.matches('.dek,.byline,.meta'))after=intro;
   if(after.nextElementSibling?.matches('.byline,.meta'))after=after.nextElementSibling;
 }
 if(!existingDate){const p=date(lang,t);if(p){after.after(p);after=p}}
 const actions=node('div','ir-article-actions');actions.setAttribute('aria-label',t.contents);
 const sms=link(t.share,'https://wa.me/?text='+encodeURIComponent(home.origin+home.pathname));sms.className='ir-article-whatsapp';sms.target='_blank';sms.rel='noopener noreferrer';
 const copy=node('button','',t.copy);copy.type='button';copy.hidden=true;copy.setAttribute('data-ir-copy','');
 const save=node('button','',t.save);save.type='button';save.hidden=true;save.setAttribute('data-ir-save','');save.setAttribute('aria-pressed','false');
 const account=link(t.account,'/account/');account.className='ir-article-account';
 const status=node('span');status.setAttribute('role','status');status.setAttribute('data-ir-status','');
 const page=encodeURIComponent(home.origin+home.pathname);
 const shares=[
  ['Facebook','https://www.facebook.com/sharer/sharer.php?u='+page],
  ['LinkedIn','https://www.linkedin.com/sharing/share-offsite/?url='+page],
  ['X','https://twitter.com/intent/tweet?url='+page],
  ['Reddit','https://www.reddit.com/submit?url='+page]
 ].map(([label,url])=>{const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';return a});
 actions.append(sms,...shares,copy,save,account,status);after.after(actions);
 if(hero&&!hero.classList.contains('ir-article-rollout-cover'))hero.classList.add('ir-article-rollout-cover');
 const credited=root.querySelector('a[href$="/authors/asad-waleed/"]')?.textContent.trim()||root.querySelector('.byline,.posted-by')?.textContent.trim()||'';
 if(/Asad Waleed|أسعد وليد/i.test(credited)){
   const bio=node('div','ir-article-rollout-author');
   const avatar=link('AW','/authors/asad-waleed/');avatar.className='ir-article-avatar';avatar.setAttribute('aria-label','Asad Waleed');
   const body=node('div');const person=link(lang.slice(0,2)==='ar'?'أسعد وليد':'Asad Waleed','/authors/asad-waleed/');person.rel='author';const strong=node('strong','',t.author+' ');strong.append(person);body.append(strong,node('p','',t.bio));bio.append(avatar,body);
   if(hero&&core.contains(hero))hero.after(bio);else actions.after(bio);
 }
 const existingToc=[...root.querySelectorAll('.toc,.ir-article-toc,nav[aria-label="On this page"],nav.toc')].find(x=>x.querySelectorAll('a[href^="#"]').length>=2);
 const headings=[...core.querySelectorAll('h2')].filter(x=>x.textContent.trim()&&!x.closest('aside,.box,.related,.related-posts,.loop-entry,.entry-related,.ir-article-rollout-feedback')).slice(0,12);
 const existingIds=new Set([...d.querySelectorAll('[id]')].map(x=>x.id));
 if(existingToc){existingToc.classList.add('ir-article-rollout-toc'); const answer=[...core.querySelectorAll('h2,h3')].find(x=>/^(quick answer|الإجابة السريعة)/i.test(x.textContent.trim()));const box=answer?.closest('.box,.callout,.quick-answer');if(box&&box.parentNode===existingToc.parentNode&&box.nextElementSibling!==existingToc)box.after(existingToc)}
 else if(headings.length>=3){
   const jump=node('nav','ir-article-rollout-toc');jump.setAttribute('aria-label',t.contents);jump.append(node('strong','',t.contents));const list=node('ul');
   for (const [i,h] of headings.entries()){
    if(!h.id){let id='ir-section-'+(i+1);while(existingIds.has(id))id+='-';h.id=id;existingIds.add(id)}
    const li=node('li');li.append(link(h.textContent.trim(),escAnchor(h.id)));list.append(li);h.classList.add('ir-article-rollout-h2');
   }
   jump.append(list);const top=headings[0];top.before(jump);
 }
 for(const h of headings)h.classList.add('ir-article-rollout-h2');
 const related=root.querySelector('.related,.related-posts,.entry-related');
 const useful=[...new Map([...core.querySelectorAll('a[href]')].filter(a=>{
   let u;try{u=new URL(a.href)}catch{return false}
   return u.origin===home.origin&&u.pathname!==home.pathname&&u.pathname.split('/').filter(Boolean).length>=2&&a.textContent.trim().length>12&&!/^\/(authors|assets|cdn-cgi)\//.test(u.pathname);
 }).map(a=>[a.pathname,a])).values()].slice(0,3);
 if(useful.length>=2){
   const side=node('aside','ir-article-rollout-rail');side.hidden=true;side.setAttribute('aria-label',t.keep);
   side.append(node('h2','',t.keep));const ul=node('ul');
   for(const a of useful){const li=node('li');li.append(link(a.textContent.trim(),a.href));ul.append(li)}
   side.append(ul);root.append(side);
   function position(){
     const box=root.getBoundingClientRect(),rtl=getComputedStyle(root).direction==='rtl';
     const gap=rtl?box.left:d.documentElement.clientWidth-box.right;
     side.hidden=gap<225 || d.documentElement.clientWidth<1100;
     root.classList.toggle('ir-article-rollout-rail-space',!side.hidden);
   }
   position();if(typeof ResizeObserver==='function')new ResizeObserver(position).observe(d.documentElement);else window.addEventListener('resize',position,{passive:true});
 }
 const more=node('aside','ir-article-rollout-more');more.setAttribute('aria-label',t.latest);
 more.append(node('h2','',t.latest));const list=node('ul');
 for(const [i,href] of ['/getting-around/','/tools/','/shopping/'].entries()){const li=node('li');li.append(link(t.services[i],href));list.append(li)}
 more.append(list);(related||core).after?.(more);
 if(!root.contains(more))root.append(more);
 if(!root.querySelector('a[href*="/contact-us/"]'))addFeedback(root,t);
 addNewsletter(root,arabic);
 addCommentsHook(root);
 root.classList.add('ir-article-rollout');
}
const home=canonical?new URL(canonical.href):null;
if(articleMeta&&home?.origin==='https://ionicride.com'&&home.pathname!=='/'&&h1&&main){
 if(!d.querySelector('.ir-article-edition'))enhance(home);
 else {
   const pilot=d.querySelector('.ir-article-edition');
   if(pilot?.tagName==='ARTICLE')addCommentsHook(pilot);
 }
 if(d.querySelector('.ir-article-actions')){
   asset('link','href','/assets/ir-article-finish.v1.css');
   asset('link','href','/assets/ir-article-rollout.v1.css');
   asset('script','src','/assets/ir-article-finish.v1.js');
   if(d.querySelector('[data-ir-comments]')){
     asset('link','href','/assets/article-comments.v1.css');
     asset('script','src','/assets/article-comments.v1.js');
   }
 }
}
