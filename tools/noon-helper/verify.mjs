import {readFile,writeFile} from 'node:fs/promises';import {homedir} from 'node:os';import {join} from 'node:path';import {validateLink} from './validation.mjs';import {compareRedirect} from './batch.mjs';
const dir=join(homedir(),'.ionicride-noon');
const rows=JSON.parse(await readFile(join(dir,'links.json'),'utf8'));
const report=[];
for(const row of rows){
 let entry={name:row.name,destination:row.destination,affiliateUrl:row.affiliateUrl,checkedAt:new Date().toISOString(),redirectVerified:false,commissionVerified:false};
 try{
  let url=validateLink(row.affiliateUrl,'affiliate'),res;
  for(let n=0;n<8;n++){
   res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000)});
   if(res.status>=300&&res.status<400&&res.headers.get('location')){
    url=validateLink(new URL(res.headers.get('location'),url).href,'affiliate');await res.body?.cancel();continue;
   }break;
  }
  entry={...entry,status:res.status,finalUrl:url,...compareRedirect(row.destination,url)};
  entry.redirectVerified=res.ok&&['productMatch','offerMatch','storeMatch','affiliateMatch','campaignMatch','sourceMatch'].every(k=>entry[k]);
  await res.body?.cancel();
 }catch(e){entry.error=e.message;}
 report.push(entry);console.log(entry.redirectVerified?'PASS':'REVIEW',entry.name,entry.status||'',entry.error||'');
 await new Promise(r=>setTimeout(r,700));
}
await writeFile(join(dir,'verification.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
console.log('Report saved: '+join(dir,'verification.json')+'; commission attribution not tested.');
