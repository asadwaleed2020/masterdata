import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn,execFile} from 'node:child_process';
import {chromium} from 'playwright';
import {parseBatch,productKey} from './batch.mjs';
import {validateLink} from './validation.mjs';
import {fillNoonForm,submitNoonForm} from './form.mjs';
import {copyMatchingLink} from './copy.mjs';
import {readClipboard} from './diagnose.mjs';
import {checkCandidate,recoverCandidates} from './recovery.mjs';
let recoveryOnly=true;
const cwd=dirname(fileURLToPath(import.meta.url)),dir=join(homedir(),'.ionicride-noon');
await mkdir(dir,{recursive:true,mode:0o700});
const token=randomBytes(32).toString('hex');
let batch=[],context,active=null,busy=false,message='Import a batch to begin.',clipboardBefore='',paused=false;
const load=async(name)=>{try{return JSON.parse(await readFile(join(dir,name),'utf8'));}catch(e){if(e.code==='ENOENT')return [];throw e;}};
const save=async(name,data)=>{const tmp=join(dir,name+'.tmp');await writeFile(tmp,JSON.stringify(data,null,2)+'\n',{mode:0o600});await rename(tmp,join(dir,name));};
const key=p=>productKey(p.destination);
async function dashboardPage(){if(!context){context=await chromium.launchPersistentContext(join(dir,'browser'),{headless:false});context.on('close',()=>{context=null;});const p=context.pages()[0]||await context.newPage();await p.goto('https://affiliates.noon.partners/',{waitUntil:'domcontentloaded'});}
 const pages=context.pages().filter(p=>{try{return new URL(p.url()).hostname==='affiliates.noon.partners';}catch{return false;}});
 const matches=[];for(const p of pages)if(await p.getByPlaceholder('Enter Link Name',{exact:true}).isVisible()||await p.getByRole('button',{name:'Generate Custom Link',exact:true}).isVisible())matches.push(p);
 if(matches.length!==1)throw Error('Open exactly one Everyday Campaign > Links tab in Chromium, then click Process batch again.');
 return matches[0];}
async function store(link){
 const item=active;if(!item)throw Error('No active product');
 const report=await checkCandidate(item,link);
 const rows=await load('links.json');
 if(rows.some(r=>r.affiliateUrl===link&&key(r)!==key(item)))throw Error('Link already associated with another product');
 const next=rows.filter(r=>key(r)!==key(item));
 next.push({merchant:'noon',...item,affiliateUrl:report.affiliateUrl,recordedAt:new Date().toISOString(),variantConfirmedByOperator:true,trackingTested:true});
 await save('links.json',next);
 const reports=await load('verification.json');await save('verification.json',[...reports.filter(r=>key(r)!==key(item)),report]);
 await save('hub-pending.json',null);active=null;candidate='';message='Verified link saved. Continuing batch.';
}
let recoveryIssues=[];
async function runRecovery(){
 if(busy)return;busy=true;recoveryOnly=true;recoveryIssues=[];
 try{
  const page=await dashboardPage();
  active=null;candidate='';await save('hub-pending.json',null);
  for(const item of batch){
   const rows=await load('links.json'),reports=await load('verification.json');
   if(rows.some(r=>key(r)===key(item)&&reports.some(v=>v.destination===r.destination&&v.affiliateUrl===r.affiliateUrl&&v.redirectVerified===true)))continue;
   active=item;candidate='';await save('hub-pending.json',item);message='Recovering '+item.name;
   let lastError='No matching copy control found',found=false;
   try{found=await recoverCandidates(page,item,async link=>{try{await store(link);return true;}catch(e){lastError=e.message;return false;}});}catch(e){lastError=e.message;}
   if(!found){recoveryIssues.push({name:item.name,error:lastError});active=null;candidate='';await save('hub-pending.json',null);}
  }
  const remaining=batch.filter(p=>recoveryIssues.some(i=>i.name===p.name));
  if(remaining.length){active=remaining[0];await save('hub-pending.json',active);clipboardBefore=await readClipboard();message='Scan finished. '+remaining.length+' need review. Select any unresolved product below; copy its existing Noon link and confirm.';}
  else message='Recovery complete. Download verification report.';
 }catch(e){message=e.message;}finally{busy=false;}
}
async function runBatch(){if(busy||active)return;busy=true;paused=false;try{const page=await dashboardPage();for(const p of batch){if(paused)break;const rows=await load('links.json');if(rows.some(r=>key(r)===key(p)))continue;
 active=p;await save('hub-pending.json',p);message='Inspecting '+p.name;
 if(await page.getByText(p.name,{exact:true}).count()) {message='Existing dashboard entry may exist. Copy the correct link or stop; no new submission.';return;}
 await fillNoonForm(page,p.name,p.destination);await submitNoonForm(page);message='Submitted '+p.name;
 try{const link=await copyMatchingLink(page,p.name);message='Copied candidate. Confirm exact variant in dashboard.';clipboardBefore='';candidate=link;return;}catch{clipboardBefore=await readClipboard();message='Click Copy link for this product in Noon, then click Capture clipboard here.';return;}
 }message=paused?'Paused.':'Batch complete. Click Verify saved links.';}catch(e){message=e.message;}finally{busy=false;}}
let candidate='';
try{const pending=await load('hub-pending.json');if(pending&&pending.destination){active=pending;message='Recovered unresolved submission. Copy its existing link; do not generate again.';}}catch(e){message=e.message;}
const pageHtml=await readFile(join(cwd,'hub.html'),'utf8');
const host='127.0.0.1';let origin;
const json=(res,data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(data.length>250000)throw Error('Input too large');}return JSON.parse(data||'{}');}
const server=http.createServer(async(req,res)=>{try{
 if(req.headers.host!==new URL(origin).host)return json(res,{error:'Invalid host'},403);
 const path=new URL(req.url,origin).pathname;
 if(req.method==='GET'&&path==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"});return res.end(pageHtml.replace('__TOKEN__',token));}
 if(req.headers['x-hub-token']!==token|| (req.method==='POST'&&req.headers.origin!==origin))return json(res,{error:'Unauthorized'},403);
 if(req.method==='GET'&&path==='/state'){const rows=await load('links.json'),report=await load('verification.json');return json(res,{batch,active,busy,message,candidate,recoveryOnly,recoveryIssues,saved:rows.length,report:report.map(r=>({destination:r.destination,affiliateUrl:r.affiliateUrl,redirectVerified:r.redirectVerified,error:r.error})),savedKeys:rows.map(key)});}
 if(req.method==='GET'&&path==='/export'){const report=await load('verification.json');res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="verification.json"','Cache-Control':'no-store'});return res.end(JSON.stringify(report,null,2));}
 if(req.method!=='POST')return json(res,{error:'Not found'},404);
 const input=await body(req);
 if(path==='/import'){if(busy||(!recoveryOnly&&active))throw Error('Resolve active product first');batch=parseBatch(JSON.stringify(input));await save('hub-batch.json',batch);message='Batch loaded. Review before approving.';}
 else if(path==='/robot'){if(busy||active)throw Error('Resolve active product first');batch=parseBatch(await readFile(join(cwd,'robot-vacuums-uae.json'),'utf8'));await save('hub-batch.json',batch);message='Robot vacuum batch loaded.';}
 else if(path==='/recover'){if(busy||!batch.length)throw Error('Load a batch first');recoveryOnly=true;void runRecovery();}
 else if(path==='/select'){if(busy)throw Error('Wait for current operation to finish');const item=batch.find(p=>p.name===input.name);if(!item)throw Error('Unknown product');recoveryOnly=true;active=item;candidate='';clipboardBefore='';await save('hub-pending.json',item);message='Selected '+item.name+'. Copy the existing Noon link, paste it in the box, then verify and save.';}
 else if(path==='/run'){if(busy||active||!batch.length)throw Error('Resolve active item or import batch first');recoveryOnly=false;void runBatch();}
 else if(path==='/capture'){if(busy||!active)throw Error('No active product');const link=await readClipboard();if(!link)throw Error('Clipboard empty. Copy again or paste link manually.');candidate=validateLink(link,'affiliate');message='Review candidate against exact product before saving.';}
 else if(path==='/confirm'){if(busy||!active)throw Error('No active item');if(input.name!==active.name)throw Error('Product selection changed; select the correct product again');busy=true;try{await store(input.link||candidate);}finally{busy=false;}if(recoveryOnly){message='Verified link saved. Select another unresolved item or import existing links again.';}else void runBatch();}
 else if(path==='/hold'){if(busy)throw Error('Wait for current browser operation');paused=true;message='Paused. Unresolved item retained; recover by copying its link.';}
 else if(path==='/verify'){if(busy||(!recoveryOnly&&active))throw Error('Resolve active item before verification');busy=true;message='Verifying saved links…';const child=spawn(process.execPath,[join(cwd,'verify.mjs')],{stdio:'ignore'});child.on('error',e=>{busy=false;message=e.message;});child.on('exit',code=>{busy=false;message=code===0?'Verification complete. Download results.':'Verification failed; existing report may be stale.';});}
 else return json(res,{error:'Not found'},404);
 return json(res,{ok:true});
 }catch(e){return json(res,{error:e.message},400);}});
try{const stored=await load('hub-batch.json');if(Array.isArray(stored)&&stored.length)batch=parseBatch(JSON.stringify(stored));}catch{}
server.listen(0,host,()=>{origin='http://'+host+':'+server.address().port;console.log('IonicRide Hub: '+origin);execFile('open',[origin],()=>{});});
process.on('SIGINT',async()=>{if(context)await context.close();server.close();process.exit(0);});
