// IonicRide optional audience measurement. No Google Analytics request before explicit consent.
const MEASUREMENT_ID = 'G-R5G396GDZX';
const STORE_KEY = 'ir.analytics.choice.v1';
const DISABLE_KEY = 'ga-disable-' + MEASUREMENT_ID;
const PRODUCTION = location.protocol === 'https:' && location.hostname === 'ionicride.com';
const CHOICE_TTL = 180 * 24 * 60 * 60 * 1000;
const SOURCE = new Set(['google','bing','instagram','facebook','threads','tiktok','youtube','linkedin','x','twitter','reddit','pinterest','whatsapp','telegram','newsletter','beehiiv','email','direct']);
const MEDIUM = new Set(['organic','social','referral','email','newsletter','reel','short','story','carousel','bio','post']);
const CONTENT = new Set(['reel','short','story','carousel','bio','post','video','link']);
let loaded = false;
let calculatorCounted = false;
let loader = null;
let panel, preferenceButton, status;
let choice = readChoice();
window[DISABLE_KEY] = true;

function readChoice() {
  try {
    const value = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (value && ['allowed','denied'].includes(value.choice) &&
        Number.isFinite(value.time) && value.time <= Date.now() &&
        Date.now() - value.time < CHOICE_TTL) return value.choice;
  } catch {}
  return null;
}

function persist(value) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({choice:value,time:Date.now()}));
    return readChoice() === value;
  } catch { return false; }
}

// Only anonymous public canonical pages. Never include account/search/forms, query
// values other than deliberately enumerated campaign parameters, or URL fragments.
function publicPage() {
  if (!PRODUCTION) return null;
  if (/(^|,|\s)noindex(,|\s|$)/i.test(document.querySelector('meta[name="robots"]')?.content || '')) return null;
  let url;
  try { url = new URL(document.querySelector('link[rel="canonical"]')?.href || ''); }
  catch { return null; }
  if (url.origin !== location.origin || url.search || url.hash || url.username || url.password) return null;
  const path = url.pathname;
  let decoded, current;
  try { decoded=decodeURIComponent(path); current=decodeURIComponent(location.pathname); }
  catch { return null; }
  if (!/^\/(?:[a-z0-9\u0600-\u06ff][a-z0-9\u0600-\u06ff-]*\/)*$/i.test(decoded) ||
      /^\/(?:account|api|auth|login|signin|sign-in|search|contact-us)(?:\/|$)/i.test(path) ||
      (current !== decoded && current !== decoded + 'index.html')) return null;
  // Hashes can hold OAuth credentials or form results; never track a page with one.
  if (location.hash && !/^#[a-z][a-z-]{0,60}$/i.test(location.hash)) return null;
  const query = new URLSearchParams(location.search);
  const safe = new URLSearchParams();
  const leaf = decoded.split('/').filter(Boolean).at(-1) || 'home';
  for (const [key, value] of query) {
    if (safe.has(key)) return null;
    let valid = false;
    if (key === 'utm_source') valid = SOURCE.has(value);
    if (key === 'utm_medium') valid = MEDIUM.has(value);
    if (key === 'utm_content') valid = CONTENT.has(value);
    if (key === 'utm_campaign') valid = value === leaf || value === leaf.replaceAll('-', '_');
    // Unfamiliar parameters may contain private values: skip this page completely.
    if (!valid) return null;
    safe.set(key,value);
  }
  if (safe.size) url.search = safe.toString();
  return {
    page_location: url.toString(),
    page_title: leaf === 'home' ? 'IonicRide home' : leaf.replaceAll('-', ' '),
    page_referrer: safeReferrer()
  };
}

function safeReferrer() {
  try {
    const refer = new URL(document.referrer);
    if (!['https:','http:'].includes(refer.protocol)) return '';
    const host = refer.hostname.toLowerCase();
    if (host === 'ionicride.com') return 'https://ionicride.com/';
    const known = ['google.com','google.ae','bing.com','instagram.com','facebook.com','threads.com','threads.net','tiktok.com','youtube.com','linkedin.com','x.com','twitter.com','reddit.com','pinterest.com','whatsapp.com','t.me','beehiiv.com'];
    return known.some(domain => host === domain || host.endsWith('.' + domain))
      ? refer.origin + '/' : '';
  } catch { return ''; }
}

function clearMeasurementCookies() {
  try {
    const names = document.cookie.split(';').map(pair => pair.split('=')[0].trim())
      .filter(name => /^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(name));
    const paths = new Set(['/']);
    const parts = location.pathname.split('/').filter(Boolean);
    for (let i=1; i<=parts.length; i++) {
      const path = '/' + parts.slice(0,i).join('/');
      paths.add(path); paths.add(path+'/');
    }
    for (const name of names) for (const path of paths) {
      for (const domain of ['', '; Domain=' + location.hostname, '; Domain=ionicride.com', '; Domain=.ionicride.com']) {
        document.cookie = name + '=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=' + path + domain + '; SameSite=Lax; Secure';
      }
    }
  } catch {}
}

function startAnalytics() {
  const page = publicPage();
  if (loaded || choice !== 'allowed' || !page) return;
  // Re-read stored consent, including the expiration date; fail closed.
  if (readChoice() !== 'allowed') return;
  window[DISABLE_KEY] = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('consent','default',{
    analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'
  });
  window.gtag('set','ads_data_redaction',true);
  window.gtag('set','url_passthrough',false);
  window.gtag('consent','update',{
    analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'
  });
  window.gtag('js',new Date());
  // Keep config and the explicit pageview on the same sanitized URL; the
  // stream is configured for page views and scrolls only.
  window.gtag('config',MEASUREMENT_ID,{
    ...page,send_page_view:false,allow_google_signals:false,
    allow_ad_personalization_signals:false,cookie_flags:'SameSite=Lax;Secure',
    cookie_expires: 60*24*60*60,cookie_update:false
  });
  window.gtag('event','page_view',page);
  loader = document.createElement('script');
  loader.async = true;
  loader.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
  loader.referrerPolicy = 'no-referrer';
  loader.id = 'ir-ga4-loader';
  loaded = true;
  document.head.append(loader);
}

// Only count genuine link activation for IonicRide's sponsored merchant links.
function affiliateMerchant(link) {
  if (!link || !String(link.rel || '').toLowerCase().split(/\s+/).includes('sponsored')) return null;
  let url;
  try { url = new URL(link.href); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if (['amzn.to','link.amazon'].includes(url.hostname)) return 'amazon';
  if (['amazon.ae','www.amazon.ae'].includes(url.hostname) &&
      url.searchParams.get('tag') === 'ionicride-21') return 'amazon';
  if (url.hostname === 's.noon.com') return 'noon';
  return null;
}
const CALCULATORS = new Set([
  '/finance/car-loan/',
  '/transport/dubai-taxi-calculator/',
  '/transport/abu-dhabi-taxi-calculator/',
  '/transport/nol-fare-calculator/',
  '/transport/nol-monthly-pass/',
  '/transport/dubai-bus/',
  '/transport/dubai-tram/',
  '/transport/dubai-metro/',
  '/transport/abu-dhabi-bus/',
  '/transport/intercity-bus/',
  '/transport/commute-calculator/',
  '/transport/dubai-to-abu-dhabi/'
]);
// The only event dimensions beyond the existing sanitized page data are fixed
// names chosen in code. Never serialize link URLs, form values or event detail.
function measurementEvent(name, params = {}) {
  if (!loaded || choice !== 'allowed' || readChoice() !== 'allowed' ||
      window[DISABLE_KEY] || typeof window.gtag !== 'function') return false;
  const page = publicPage();
  if (!page) return false;
  window.gtag('event',name,{...page,...params,send_to:MEASUREMENT_ID});
  return true;
}
function affiliateClick(event) {
  if (!event.isTrusted || event.defaultPrevented ||
      (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0)) return;
  const link = event.target?.closest?.('a[href]');
  const merchant = affiliateMerchant(link);
  if (merchant) measurementEvent('ir_affiliate_click',{merchant});
}
document.addEventListener('click',affiliateClick);
document.addEventListener('auxclick',affiliateClick);
// Calculators explicitly dispatch this event only after a successful calculation
// initiated by a trusted input/change/submit. No default/preset/invalid runs.
// One per page visit: avoid treating every keystroke as a new conversion.
window.addEventListener('ir:calculator-complete',() => {
  if (calculatorCounted) return;
  const page = publicPage();
  if (!page || !CALCULATORS.has(new URL(page.page_location).pathname)) return;
  calculatorCounted = measurementEvent('ir_calculator_complete');
});

function stopAnalytics(reloadIfRunning) {
  // Google's per-property opt-out flag stops new hits, even if gtag was loaded.
  window[DISABLE_KEY] = true;
  loader?.remove();
  loader = null;
  clearMeasurementCookies();
  // A reload destroys the previously loaded analytics runtime rather than leaving
  // it on a revoked page. Only a formerly active page is reloaded.
  if (loaded && reloadIfRunning) {
    loaded = false;
    location.reload();
  }
}

const isArabic = /^ar(?:-|$)/i.test(document.documentElement.lang || '');
const t = isArabic ? {
  title:'خيارات التحليلات', text:'هل تسمح لنا بقياس استخدام الصفحات والنقر على الروابط التسويقية وإتمام استخدام الحاسبات لتحسين IonicRide؟ التحليلات اختيارية. لا إعلانات مخصصة، ولا نرسل عناوين الروابط أو البيانات التي تدخلها في الأدوات أو النماذج.',
  allow:'السماح بالتحليلات', deny:'رفض التحليلات', privacy:'سياسة الخصوصية',
  settings:'إعدادات التحليلات', allowed:'التحليلات مسموح بها', denied:'التحليلات متوقفة', none:'لم يتم تحديد خيار التحليلات',
  unavailable:'التخزين غير متاح؛ التحليلات متوقفة.', reload:'عند إيقاف التحليلات بعد السماح بها، قد يتم تحديث الصفحة.'
} : {
  title:'Your analytics choice', text:'May we use Google Analytics to measure page use, affiliate-link clicks and completed calculations to improve IonicRide? It’s optional. We do not send the destination links or the data entered in forms and calculators, and we do not personalize advertising.',
  allow:'Allow analytics', deny:'Decline analytics', privacy:'Privacy policy',
  settings:'Analytics settings', allowed:'Analytics allowed', denied:'Analytics off', none:'No analytics choice yet',
  unavailable:'Browser storage is unavailable; analytics is off.', reload:'Turning analytics off after allowing it may refresh this page.'
};
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function updateStatus(message) {
  if (status) status.textContent = message || (choice === 'allowed' ? t.allowed : choice === 'denied' ? t.denied : t.none);
}
function makeChoice(value) {
  const saved = persist(value);
  choice = saved ? value : 'denied';
  if (panel) panel.hidden = true;
  updateStatus(saved ? '' : t.unavailable);
  if (choice === 'allowed') startAnalytics();
  else stopAnalytics(true);
}
function buildUI() {
  if (!document.body || document.getElementById('ir-analytics-preferences')) return;
  const css = element('style');
  css.textContent = `
#ir-analytics-preferences{display:flex;gap:.55rem;align-items:center;justify-content:center;flex-wrap:wrap;padding:.8rem 1rem;font:inherit;font-size:.88rem;text-align:center;color:inherit}
#ir-analytics-preferences button{cursor:pointer;background:none;color:inherit;border:0;box-shadow:none;text-decoration:underline;font:inherit;padding:.4rem .2rem;min-height:44px}
#ir-analytics-preferences span{opacity:.85}
#ir-analytics-panel{position:fixed;inset:auto 1rem 1rem auto;z-index:2147483000;box-sizing:border-box;width:min(25rem,calc(100% - 2rem));max-height:calc(100dvh - 2rem);overflow:auto;padding:1rem 1.1rem;background:#fff;color:#15233a;border:1px solid #c9d3de;border-radius:.85rem;box-shadow:0 .5rem 2rem #14233a38;font:inherit;font-size:.94rem;line-height:1.45;text-align:start}
#ir-analytics-panel[hidden]{display:none!important}
#ir-analytics-panel[dir="rtl"]{inset:auto auto 1rem 1rem}
#ir-analytics-panel h2{font:inherit;font-size:1.08rem;font-weight:700;line-height:1.3;margin:0 0 .45rem;color:inherit}
#ir-analytics-panel p{font:inherit;font-size:.92rem;margin:0 0 .65rem;color:inherit}
#ir-analytics-panel .ir-analytics-actions{display:flex;gap:.5rem;flex-wrap:wrap;margin:.75rem 0}
#ir-analytics-panel button{flex:1 1 9rem;cursor:pointer;border:1px solid #243b58;border-radius:.45rem;background:#fff;color:#15233a;padding:.65rem .5rem;min-height:44px;font:inherit;font-size:.9rem;font-weight:650;white-space:normal;box-shadow:none;text-transform:none}
#ir-analytics-panel button:hover{background:#eaf0f6}
#ir-analytics-panel a{color:#124b79;text-decoration:underline;font-size:.84rem}
#ir-analytics-panel button:focus-visible,#ir-analytics-panel a:focus-visible,#ir-analytics-preferences button:focus-visible{outline:3px solid #2287bf;outline-offset:2px}
#ir-analytics-panel .ir-analytics-note{font-size:.78rem;color:#425773;margin:.25rem 0}
@media(max-width:480px){#ir-analytics-panel{inset:auto .5rem .5rem .5rem!important;width:calc(100% - 1rem);padding:.8rem;max-height:70dvh}#ir-analytics-panel .ir-analytics-actions{margin:.5rem 0}}
`;
  document.head.append(css);
  const prefs = element('div');
  prefs.id = 'ir-analytics-preferences';
  preferenceButton = element('button',t.settings);
  preferenceButton.type = 'button';
  preferenceButton.setAttribute('aria-controls','ir-analytics-panel');
  status = element('span');
  status.setAttribute('role','status');
  prefs.append(preferenceButton,status);
  const footer = document.querySelector('footer, [role="contentinfo"]');
  (footer || document.body).append(prefs);
  panel = element('section');
  panel.id='ir-analytics-panel';
  panel.dir = isArabic ? 'rtl' : 'ltr';
  panel.setAttribute('role','region');
  panel.setAttribute('aria-labelledby','ir-analytics-title');
  const title = element('h2',t.title);
  title.id = 'ir-analytics-title';
  title.tabIndex = -1;
  const description = element('p',t.text);
  const actions = element('div',null,'ir-analytics-actions');
  const allow = element('button',t.allow); allow.type = 'button';
  const deny = element('button',t.deny); deny.type = 'button';
  const privacy = element('a',t.privacy); privacy.href = '/privacy-policy/';
  const note = element('p',t.reload,'ir-analytics-note');
  actions.append(allow,deny);
  panel.append(title,description,actions,privacy,note);
  panel.hidden = choice !== null;
  document.body.append(panel);
  preferenceButton.setAttribute('aria-expanded',String(!panel.hidden));
  preferenceButton.addEventListener('click',() => {
    panel.hidden = !panel.hidden;
    preferenceButton.setAttribute('aria-expanded',String(!panel.hidden));
    if (!panel.hidden) title.focus();
  });
  allow.addEventListener('click',() => { makeChoice('allowed'); preferenceButton.setAttribute('aria-expanded','false'); });
  deny.addEventListener('click',() => { makeChoice('denied'); preferenceButton.setAttribute('aria-expanded','false'); });
  updateStatus();
}

if (choice !== 'allowed') clearMeasurementCookies();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',buildUI,{once:true});
else buildUI();
startAnalytics();
window.addEventListener('storage',event=>{
  if (event.key !== STORE_KEY && event.key !== null) return;
  choice = readChoice();
  if (choice === 'allowed') startAnalytics();
  else stopAnalytics(true);
  if (panel) {
    panel.hidden = choice !== null;
    preferenceButton.setAttribute('aria-expanded',String(!panel.hidden));
    updateStatus();
  }
});
