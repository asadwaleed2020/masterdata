import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
export async function readClipboard(){return (await exec('pbpaste',[],{maxBuffer:65536})).stdout.trim();}
export async function inspectLinkView(page,name){
 return page.evaluate(name=>{
  const norm=s=>s.replace(/\s+/g,' ').trim().toLowerCase();
  const shown=e=>e.getClientRects().length>0;
  const prefix=norm(name).slice(0,18);
  const elements=[...document.querySelectorAll('body *')].filter(shown);
  const matching=elements.filter(e=>e.children.length===0&&norm(e.textContent||'').includes(prefix));
  const copyControls=elements.filter(e=>/copy/i.test((e.getAttribute('aria-label')||'')+' '+(e.getAttribute('title')||'')+' '+(e.children.length===0?e.textContent:'')));
  const describe=e=>({tag:e.tagName,role:e.getAttribute('role'),ariaLabel:e.getAttribute('aria-label')?.slice(0,80),title:e.getAttribute('title')?.slice(0,80),classes:typeof e.className==='string'?e.className.slice(0,120):null});
  return {exactNameMatches:matching.filter(e=>norm(e.textContent)===norm(name)).length,partialNameMatches:matching.length,matchingElements:matching.slice(0,5).map(e=>({element:describe(e),parent:describe(e.parentElement)})),copyControlCount:copyControls.length,copyControls:copyControls.slice(0,10).map(describe),visibleDialogs:document.querySelectorAll('[role="dialog"],dialog[open]').length};
 },name);
}
