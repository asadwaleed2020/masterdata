import {productKey,compareRedirect} from './batch.mjs';
import {validateLink} from './validation.mjs';
export function buildResult(batch,rows,report){
 const verified=[],pending=[];
 for(const item of batch){
  const matches=rows.filter(r=>{try{return productKey(r.destination)===productKey(item.destination);}catch{return false;}});
  if(matches.length!==1){pending.push({name:item.name,destination:item.destination,reason:matches.length?'duplicate saved variants':'not saved'});continue;}
  const row=matches[0];
  const checks=report.filter(r=>r.destination===row.destination&&r.affiliateUrl===row.affiliateUrl&&r.redirectVerified===true);
  let ok=false,check=checks.at(-1);
  try{ok=!!check&&row.variantConfirmedByOperator===true&&check.status>=200&&check.status<300&&Date.now()-Date.parse(check.checkedAt)>=0&&Date.now()-Date.parse(check.checkedAt)<3600000&&Object.values(compareRedirect(item.destination,check.finalUrl)).every(Boolean)&&validateLink(row.affiliateUrl,'affiliate')===row.affiliateUrl;}catch{}
  if(!ok){pending.push({name:item.name,destination:item.destination,reason:'fresh redirect verification required'});continue;}
  verified.push({merchant:'noon',name:item.name,destination:item.destination,affiliateUrl:row.affiliateUrl,checkedAt:check.checkedAt,redirectVerified:true,commissionVerified:false});
 }
 return {verified,pending};
}
