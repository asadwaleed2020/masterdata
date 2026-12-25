// Optional analytics; failure must never prevent the site shell or tools from loading.
void import('./ir-analytics-consent.v1.mjs').catch(() => {});
import './uae-tools/home-weather.v2.mjs';
const strip=document.querySelector('.ir-uae-strip');
const fmt={timeZone:'Asia/Dubai',day:'numeric',month:'short',year:'numeric'};
const civil=new Intl.DateTimeFormat('en-GB',fmt);
const lunar=new Intl.DateTimeFormat('en-GB',{...fmt,calendar:'islamic-umalqura'});
function refresh(){
 const now=new Date();
 strip.querySelector('time').textContent=civil.format(now);
 if(lunar.resolvedOptions().calendar==='islamic-umalqura')
  strip.querySelector(':scope > span').textContent=lunar.format(now);
}
if (strip) { refresh(); setInterval(refresh,60000); }

// Add the shared article finish only on true editorial articles; leave tools and hubs alone.
if (document.querySelector('meta[property="og:type"][content="article"]')) void import('./ir-article-rollout.v1.mjs').catch(() => {});

// Shared reader navigation for newsroom, legacy and compact headers.
void import('./ir-account-nav.v1.mjs').catch(() => {});

// Brand follow links, separate from per-article share buttons.
void import('./ir-follow.v1.mjs').catch(() => {});
