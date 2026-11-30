import {compareRedirect} from './batch.mjs';
import {validateLink} from './validation.mjs';
import {readClipboard} from './diagnose.mjs';
export async function checkCandidate(item,link){
 link=validateLink(link,'affiliate');
 if(!/^https:\/\/s\.noon\.com\/[A-Za-z0-9_-]+\/?$/.test(link))throw Error('Expected an official Noon short link');
 let url=link,res;
 for(let i=0;i<8;i++){
  res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  const location=res.headers.get('location');
  if(res.status>=300&&res.status<400&&location){await res.body?.cancel();url=validateLink(new URL(location,url).href,'affiliate');continue;}
  break;
 }
 await res.body?.cancel();
 const checks=compareRedirect(item.destination,url);
 if(!res.ok||!Object.values(checks).every(Boolean))throw Error('Candidate does not match expected product, offer or affiliate tracking');
 return {name:item.name,destination:item.destination,affiliateUrl:link,checkedAt:new Date().toISOString(),redirectVerified:true,commissionVerified:false,status:res.status,finalUrl:url,...checks};
}
export async function recoverCandidates(page,item,onCandidate){
 if(new URL(page.url()).hostname!=='affiliates.noon.partners')throw Error('Wrong dashboard');
 const labels=page.getByText(item.name,{exact:true});
 const count=Math.min(await labels.count(),12);
 for(let i=0;i<count;i++){
  let scope=labels.nth(i);
  if(!await scope.isVisible())continue;
  for(let depth=0;depth<7;depth++){
   const control=scope.getByRole('button',{name:/^copy link$/i}).or(scope.getByText('Copy link',{exact:true}));
   const n=await control.count();
   if(n>1)break;
   if(n===1&&await control.isVisible()){
    const safe=await scope.evaluate(el=>!['BODY','HTML','MAIN'].includes(el.tagName)&&el.getBoundingClientRect().height<450);
    if(!safe)break;
    try{await page.bringToFront();await control.click({timeout:3000});await new Promise(r=>setTimeout(r,350));const link=await readClipboard();if(await onCandidate(link))return true;}catch{}
    break;
   }
   scope=scope.locator('..');
  }
 }
 return false;
}
