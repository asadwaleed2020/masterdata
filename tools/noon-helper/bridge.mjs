import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';import {join,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';import {createInterface} from 'node:readline/promises';
import {parseBatch,productKey} from './batch.mjs';import {buildResult} from './exchange.mjs';
const cwd=dirname(fileURLToPath(import.meta.url)),dir=join(homedir(),'.ionicride-noon');
const id=process.argv[2]||'gold-pilot';
if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id))throw Error('Invalid batch ID');
function run(cmd,args,capture=false){
 const r=spawnSync(cmd,args,{cwd,encoding:'utf8',stdio:capture?['ignore','pipe','inherit']:'inherit'});
 if(r.error||r.status!==0)throw Error(cmd+' failed; inspect output before retrying.');
 return capture?r.stdout.trim():'';
}
async function rows(){try{return JSON.parse(await readFile(join(dir,'links.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return [];throw e;}}
const branch='feature/ionicride-shopping-v1';
if(run('git',['branch','--show-current'],true)!==branch)throw Error('Switch to the shopping feature branch first.');
const batchPath=join(cwd,'exchange','inbox',id+'.json');
const batch=parseBatch(await readFile(batchPath,'utf8'));
const existing=await rows();
const missing=batch.filter(i=>!existing.some(r=>{try{return productKey(r.destination)===productKey(i.destination);}catch{return false;}}));
console.log('Batch '+id+': '+batch.length+' products; '+missing.length+' new.');
if(missing.length)run(process.execPath,[join(cwd,'noon.mjs'),batchPath]);
run(process.execPath,[join(cwd,'verify.mjs')]);
const report=JSON.parse(await readFile(join(dir,'verification.json'),'utf8'));
const result={batchId:id,...buildResult(batch,await rows(),report)};
const rel='exchange/outbox/'+id+'.json',path=join(cwd,rel);
console.log(JSON.stringify(result,null,2));
console.log('Only product names, public product URLs, affiliate links and verification metadata will be shared with GitHub. No credentials, browser profile or full local export.');
const rl=createInterface({input:process.stdin,output:process.stdout});
let answer;try{answer=await rl.question('Write this batch result to the repository for sharing? [y/N] ');}finally{rl.close();}
if(answer.trim().toLowerCase()!=='y'){console.log('No repository file written.');process.exit(0);}
await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(result,null,2)+'\n');
console.log('Result ready: '+rel);
console.log('To share, run: git add -- '+rel+' && git commit --only -m "Return Noon batch '+id+'" -- '+rel+' && git push origin '+branch);
