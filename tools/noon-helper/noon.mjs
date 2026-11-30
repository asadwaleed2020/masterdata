import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {validateLink} from './validation.mjs';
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
 await page.goto('https://affiliates.noon.com/en',{waitUntil:'domcontentloaded'});
 console.log('Sign in in the browser. Open Campaigns > Everyday Campaign > Links. Do not share your password or OTP.');
 await rl.question('Press Enter when the Links tab is ready: ');
 console.log('For each product, use the official Noon form in the browser. Paste only public destination and generated link into Terminal. Enter a blank product name to finish.');
 while(true){
  const name=(await rl.question('Product name and exact variant: ')).trim();if(!name)break;
  try{
   const destination=validateLink(await rl.question('Noon UAE product URL: '),'product');
   const affiliateUrl=validateLink(await rl.question('Generated Noon affiliate URL: '),'affiliate');
   if(destination===affiliateUrl)throw Error('Destination and affiliate link are identical; inspect tracking.');
   const ok=(await rl.question('Did you confirm the official link points to this exact variant? [y/N] ')).toLowerCase()==='y';
   if(!ok){console.log('Skipped.');continue;}
   if(rows.some(r=>r.destination===destination||r.affiliateUrl===affiliateUrl)){console.log('Duplicate skipped.');continue;}
   rows.push({merchant:'noon',name,destination,affiliateUrl,recordedAt:new Date().toISOString(),variantConfirmedByOperator:true,trackingTested:false});
   await writeFile(output,JSON.stringify(rows,null,2)+'\n',{mode:0o600});console.log('Saved '+rows.length+' links to '+output);
  }catch(e){console.log('Not saved: '+e.message);}
 }
 console.log('Export: '+output+' (contains product URLs only; no cookies or credentials).');
}finally{rl.close();if(context)await context.close();}
