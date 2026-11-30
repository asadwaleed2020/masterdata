import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {validateLink} from './validation.mjs';
import {fillNoonForm,submitNoonForm} from './form.mjs';
import {copyMatchingLink} from './copy.mjs';
import {readClipboard,inspectLinkView} from './diagnose.mjs';
import {parseBatch,productKey} from './batch.mjs';
const batch=process.argv[2]?parseBatch(await readFile(process.argv[2],'utf8')):null;
let index=0;
const sameProduct=(a,b)=>{try{return productKey(a)===productKey(b);}catch{return false;}};
const dir=join(homedir(),'.ionicride-noon');
await mkdir(dir,{recursive:true,mode:0o700});
const output=join(dir,'links.json');
let rows=[];
try{rows=JSON.parse(await readFile(output,'utf8'));if(!Array.isArray(rows))throw Error('Invalid export');}catch(e){if(e.code!=='ENOENT')throw e;}
const rl=createInterface({input:process.stdin,output:process.stdout});
let context;
try{
 context=await chromium.launchPersistentContext(join(dir,'browser'),{headless:false});
 const page=context.pages()[0]||await context.newPage();
 await page.goto('https://affiliates.noon.partners/',{waitUntil:'domcontentloaded'});
 console.log('Sign in in the browser. Open Campaigns > Everyday Campaign > Links. Do not share your password or OTP.');
 await rl.question('Press Enter when the Links tab is ready: ');
 console.log('For each product, enter name and public Noon product URL. The helper fills the official form and asks before creating the link. Enter a blank product name to finish.');
 while(true){
  if(batch&&index>=batch.length)break;
  const item=batch?batch[index++]:null;
  const name=item?item.name:(await rl.question('Product name and exact variant: ')).trim();if(!name)break;
  if(item)console.log('Batch '+index+'/'+batch.length+': '+name+'\n'+item.destination);
  try{
   if(/^npm\s|^git\s|^cd\s/i.test(name))throw Error('Enter a product name, not a terminal command.');
   const destination=validateLink(item?item.destination:await rl.question('Noon UAE product URL: '),'product');
   if(rows.some(r=>sameProduct(r.destination,destination))){console.log('Already exported; skipped.');continue;}
   const candidates=context.pages().filter(p=>{try{return new URL(p.url()).hostname==='affiliates.noon.partners';}catch{return false;}});
   let active;
   for(const p of candidates){if(await p.getByPlaceholder('Enter Link Name',{exact:true}).isVisible()||await p.getByRole('button',{name:'Generate Custom Link',exact:true}).isVisible()){if(active)throw Error('Multiple Links tabs open. Close extra tabs.');active=p;}}
   if(!active)throw Error('Open Everyday Campaign > Links in the helper browser first.');
   let submitted=false;
   try{
    if(await active.getByText(name,{exact:true}).count())throw Error('This link name already exists on the page; use a unique descriptive name or copy existing link manually.');
    await fillNoonForm(active,name,destination);
    const confirm=(await rl.question('Review the filled browser form. Generate link now? [y/N] ')).trim().toLowerCase();
    if(confirm!=='y'){console.log('Not submitted. Close or clear the form before continuing.');continue;}
    await submitNoonForm(active);
    submitted=true;
    console.log('Submission clicked once. Check the dashboard for success and the matching row. Do not resubmit if uncertain.');
   }catch(e){console.log('Browser step incomplete: '+e.message);console.log('Inspect the dashboard before any retry. If the link exists, copy it; otherwise leave the prompt blank.');}
   let copied='';
   if(submitted){
    try{copied=await copyMatchingLink(active,name);console.log('Automatically copied: '+copied);}
    catch(e){console.log('Automatic copy unavailable: '+e.message);
     try{console.log('Dashboard diagnostic (review before sharing): '+JSON.stringify(await inspectLinkView(active,name),null,2));}catch(d){console.log('Diagnostic unavailable: '+d.message);}
     try{const before=await readClipboard();const action=await rl.question('In Noon click Copy link for THIS product, then press Enter here (or type skip): ');if(action.trim().toLowerCase()!=='skip'){const after=await readClipboard();if(after!==before&&after){copied=validateLink(after,'affiliate');console.log('Clipboard captured: '+copied);}else console.log('Clipboard unchanged; paste manually below.');}}catch(d){console.log('Clipboard capture unavailable: '+d.message);}
    }
   }
   if(!copied)copied=(await rl.question('Copy the generated link from the matching Noon row and paste here (blank to skip): ')).trim();
   if(!copied){if(batch){console.log('Batch paused: unresolved link. Check dashboard before restarting to avoid duplicate submissions.');break;}continue;}
   const affiliateUrl=validateLink(copied,'affiliate');
   if(destination===affiliateUrl)throw Error('Destination and affiliate link are identical; inspect tracking.');
   const ok=(await rl.question('Did you confirm the official link points to this exact variant? [y/N] ')).toLowerCase()==='y';
   if(!ok){console.log('Skipped.');continue;}
   if(rows.some(r=>sameProduct(r.destination,destination)||r.affiliateUrl===affiliateUrl)){console.log('Duplicate skipped.');continue;}
   rows.push({merchant:'noon',name,destination,affiliateUrl,recordedAt:new Date().toISOString(),variantConfirmedByOperator:true,trackingTested:false});
   await writeFile(output,JSON.stringify(rows,null,2)+'\n',{mode:0o600});console.log('Saved '+rows.length+' links to '+output);
  }catch(e){console.log('Not saved: '+e.message);}
 }
 console.log('Export: '+output+' (contains product URLs only; no cookies or credentials).');
}catch(e){if(e.code==='ERR_USE_AFTER_CLOSE')console.log('Input closed; saved links retained.');else throw e;}finally{rl.close();if(context)await context.close();}
