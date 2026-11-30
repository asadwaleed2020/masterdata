import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {validateLink} from './validation.mjs';
const exec=promisify(execFile);
// Only use a uniquely named row with a uniquely labelled Copy link control.
export async function copyMatchingLink(page,name){
 if(new URL(page.url()).hostname!=='affiliates.noon.partners')throw Error('Unexpected dashboard domain.');
 const label=page.getByText(name,{exact:true});
 await label.first().waitFor({state:'visible',timeout:20000});
 if(await label.count()!==1)throw Error('Product label not unique; copy manually.');
 // Walk outward from the exact label to the smallest enclosing card/row.
 // Never choose a control from the whole page or a multi-product container.
 let scope=label;
 let button;
 for(let depth=0;depth<7;depth++){
  const candidate=scope.getByRole('button',{name:/^copy link$/i})
   .or(scope.getByRole('link',{name:/^copy link$/i}))
   .or(scope.getByText('Copy link',{exact:true}));
  const count=await candidate.count();
  if(count>1)throw Error('Multiple copy controls in matching container.');
  if(count===1 && await candidate.isVisible()){
   const safe=await scope.evaluate(el=>!['BODY','HTML','MAIN'].includes(el.tagName)&&el.getBoundingClientRect().height<600);
   if(!safe)throw Error('Matching container too broad.');
   button=candidate;break;
  }
  scope=scope.locator('..');
 }
 if(!button)throw Error('Matching copy control not found; copy manually.');
 // Read only clipboard content produced by the selected button; do not clear existing clipboard.
 const before=(await exec('pbpaste',[],{maxBuffer:65536})).stdout.trim();
 await page.bringToFront();
 await button.click({timeout:10000});
 for(let i=0;i<10;i++){
  await new Promise(r=>setTimeout(r,200));
  const value=(await exec('pbpaste',[],{maxBuffer:65536})).stdout.trim();
  if(value&&value!==before){
   const link=validateLink(value,'affiliate');
   if(!/^https:\/\/s\.noon\.com\/[A-Za-z0-9_-]+\/?$/.test(link)){
    const u=new URL(link);
    if(u.searchParams.get('utm_medium')!=='AFF8ae891f8dcf1'||u.searchParams.get('utm_campaign')!=='CMP2ce0b63a6a1anoon')throw Error('Unexpected tracking parameters.');
   }
   return link;
  }
 }
 throw Error('Clipboard did not change. Copy manually.');
}
