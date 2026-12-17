const d=document;
const isAr=/^ar(?:-|$)/i.test(d.documentElement.lang)||d.documentElement.dir==='rtl';
const copy=isAr?['تسجيل الدخول','حسابي']:['Login','My Account'];
const paths=['/account/#sync-title','/account/'];
const attrs=['data-ir-login-link','data-ir-account-link'];
function links(){
  return paths.map((path,i)=>{
    const a=d.createElement('a');
    a.setAttribute('href',path);
    a.setAttribute(attrs[i],'');
    a.textContent=copy[i];
    return a;
  });
}
function appendLinks(container){
  if(!container)return false;
  let added=false;
  for(const [i,a] of links().entries()){
    if(container.querySelector('['+attrs[i]+']'))continue;
    if(i===1){
      const existing=container.querySelector('a[href="/account/"]');
      if(existing){existing.textContent=copy[i];existing.setAttribute(attrs[i],'');continue}
    }
    container.append(a);added=true;
  }
  return added;
}
const edition=d.querySelector('.ir-news-header .ir-news-edition .ir-news-wrap > div');
const panel=d.querySelector('#ir-news-menu .ir-news-dialog-body');
let added=appendLinks(edition);
if(panel){
  let row=panel.querySelector('.ir-reader-menu-row, .ir-install-menu');
  if(!row){
    row=d.createElement('p');
    const form=panel.querySelector('form');
    if(form)form.after(row);else panel.prepend(row);
  }
  row.classList.add('ir-reader-menu-row');
  added=appendLinks(row)||added;
}
let sawLegacy=false;
for(const selector of ['#site-navigation','#mobile-site-navigation']){
  const menu=d.querySelector(selector+' ul.menu, '+selector+' ul');
  if(!menu)continue;
  sawLegacy=true;
  for(const [i,a] of links().entries()){
    if(menu.querySelector('['+attrs[i]+']'))continue;
    const item=d.createElement('li');
    item.className='menu-item';
    item.append(a);menu.append(item);added=true;
  }
}
if(!edition&&!panel&&!sawLegacy&&location.pathname.replace(/\/$/,'')!=='/account'){
  const shell=d.querySelector('header.mast, header.site-header, header[role="banner"]');
  if(shell&&!shell.nextElementSibling?.classList.contains('ir-reader-compact-nav')){
    const nav=d.createElement('nav');
    nav.setAttribute('aria-label',isAr?'الحساب':'Reader account');
    nav.className='ir-reader-compact-nav';
    appendLinks(nav);shell.after(nav);added=true;
  }
}
if(added&&!d.querySelector('link[href="/assets/ir-account-nav.v1.css"]')){
  const css=d.createElement('link');
  css.rel='stylesheet';
  css.setAttribute('href','/assets/ir-account-nav.v1.css');
  d.head.append(css);
}
