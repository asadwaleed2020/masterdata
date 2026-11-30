import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {validateLink} from './validation.mjs';
const exec=promisify(execFile);
// Only use a uniquely named row with a uniquely labelled Copy link control.
export async function copyMatchingLink(page,name){
 if(new URL(page.url()).hostname!=='affiliates.noon.partners')throw Error('Unexpected dashboard domain.');
 const row=page.locator('tr, [role="row"]').filter({has:page.getByText(name,{exact:true})});
 await row.first().waitFor({state:'visible',timeout:12000});
 if(await row.count()!==1)throw Error('Matching row not unique.');
 const button=row.getByRole('button',{name:/^copy link$/i}).or(row.getByRole('link',{name:/^copy link$/i}));
 if(await button.count()!==1)throw Error('Copy control not unique.');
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
