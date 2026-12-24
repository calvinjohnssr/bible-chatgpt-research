import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from 'playwright';
import axe from 'axe-core';
import {buildAdapters} from './adapters.mjs';
import {remainingAdapters} from './remaining-adapters.mjs';
import {createRequire} from 'node:module';
import {H,atomic,packHashes,packIdentity,intake} from './common.mjs';
const require=createRequire(import.meta.url);
const [rootArg,pin,outArg]=process.argv.slice(2),root=path.resolve(rootArg),out=path.resolve(outArg);
const {reg,snap,all}=intake(root,pin,out);
const known=new Set(all.map(x=>x.path));
const pages=all.map(x=>x.path).filter(x=>/^(?:[^/]+|studies\/[^/]+|evidence\/[^/]+|investigations\/[^/]+)\.html$/.test(x));
const start=Date.now(),utc=()=>new Date().toISOString();
const result={pack:{...packIdentity,name:reg.pack,version:reg.pack_version,file_hashes:packHashes},run:{started_utc:utc(),runner:process.env.RUNNER_NAME||'local',dispatch:'manual',snapshot_run_id:process.env.SNAPSHOT_RUN_ID||null,snapshot_artifact_id:process.env.SNAPSHOT_ARTIFACT_ID||null},toolchain:{node:process.versions.node,playwright:require('playwright/package.json').version,axe_core:require('axe-core/package.json').version,chromium:null},snapshot:snap,intake:{pin_match:true,ai_subtree_match:true,mismatches:[]},controls:[],items:[],summary:{}};
const history=[];
const provisionalAdapterIds=new Set(['TEST-D58-T1','TEST-D58-T2','TEST-D58-T3','TEST-D58-T4','TEST-D58-T5','TEST-S9-READ','TEST-S9-IMG','TEST-S9-KBD','TEST-S9-RM','TEST-S9-NOJS','TEST-D56','TEST-D57-B','TEST-S9-NAV',...Array.from({length:10},(_,j)=>'TEST-SIDEBAR-'+String(j+1).padStart(2,'0'))]);
const pending=(item,reason)=>({id:item.id,class:item.class,outcome:'NOT_EXECUTED',reason,viewports_css_px:item.viewports_css_px||[],pages:Array.isArray(item.target_pages)?item.target_pages:pages,assertions:[],...(item.id.startsWith('TEST-SIDEBAR-')?{attribution:'DERIVED',derivation_note:item.derivation_note||item.source}:{})});
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.md':'text/plain; charset=utf-8'};
const fixture='__cg_gr_overflow_fixture__.html';
if(known.has(fixture)||known.has('__control_no_such_page__.html'))throw Error('fixture path collision');
const server=http.createServer((req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
  const raw=req.url.split('?')[0],rel=decodeURIComponent(raw).replace(/^\/+/,'');
  if(rel.split('/').some(x=>x==='..'||x==='.')||rel.includes('\\')||rel.includes('\0')){res.writeHead(400);return res.end()}
  if(rel===fixture){res.writeHead(200,{'Content-Type':'text/html'});return res.end(req.method==='HEAD'?undefined:'<!doctype html><meta name="viewport" content="width=device-width"><div style="width:1200px">overflow negative control</div>')}
  const exists=known.has(rel),f=exists?rel:'404.html';
  const body=known.has(f)?fs.readFileSync(path.join(root,f)):Buffer.from('Not found');
  res.writeHead(exists?200:404,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
  return res.end(req.method==='HEAD'?undefined:body)
 }catch{res.writeHead(400);res.end()}
});
let browser,origin;
const save=(f,x)=>atomic(path.join(out,f),x);
const check=(criterion,ok,measured,evidence=[])=>({criterion,outcome:ok?'PASS':'FAIL',measured,evidence});
async function pageRun(width,fn,opts={}){
 const ctx=await browser.newContext({viewport:{width,height:width>=768?800:844},deviceScaleFactor:1,serviceWorkers:'block',...opts});
 await ctx.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin?route.continue():route.abort()});
 const page=await ctx.newPage(),logs=[];
 page.on('console',m=>{if(m.type()==='error')logs.push({type:'console',text:m.text()})});
 page.on('pageerror',e=>logs.push({type:'pageerror',text:String(e)}));
 page.on('requestfailed',r=>{if(r.url().startsWith(origin+'/'))logs.push({type:'requestfailed',url:r.url(),failure:r.failure()})});
 page.on('response',r=>{if(r.url().startsWith(origin+'/')&&r.status()>=400)logs.push({type:'http',url:r.url(),status:r.status()})});
 page.setDefaultTimeout(5000);
 try{return await fn(page,logs)}finally{await ctx.close()}
}
const go=async(page,rel)=>{const r=await page.goto(origin+'/'+rel,{waitUntil:'networkidle',timeout:15000});if(!r||r.status()!==200)throw Error('page not 200 '+rel+' '+r?.status());return r};
async function screenshot(page,id,width,step,fullPage=false){
 const rel='screenshots/'+id+'__'+width+'__'+step+'.png';fs.mkdirSync(path.dirname(path.join(out,rel)),{recursive:true});await page.screenshot({path:path.join(out,rel),fullPage});return rel
}
async function overflow(page){return page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].map(e=>({selector:e.tagName+'#'+e.id+'.'+(typeof e.className==='string'?e.className:''),right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width})).filter(e=>e.right>innerWidth+1||e.width>innerWidth+1).sort((a,b)=>b.right-a.right).slice(0,20)}))}
async function controls(){
 const pos=await pageRun(1440,async(page,logs)=>{
  await go(page,'index.html');await page.keyboard.press('Tab');
  const m=await page.evaluate(()=>{const top=document.querySelectorAll('.topbar'),main=document.querySelector('main'),drawer=document.querySelector('.drawer'),box=document.querySelector('#bp-menu'),line=document.querySelector('.fd-line');return {top:top.length,before:!!(top[0]&&main&&(top[0].compareDocumentPosition(main)&Node.DOCUMENT_POSITION_FOLLOWING)),brand:top[0]?.innerText.includes('The Bible Project')||false,firstFocus:document.activeElement?.getAttribute('href'),drawer:!!drawer,closed:!!box&&!box.checked,oneLiner:line?.textContent.trim()||''}});
  const shot=await screenshot(page,'CTRL-POS-SMOKE',1440,'home');
  return {id:'CTRL-POS-SMOKE',outcome:m.top===1&&m.before&&m.brand&&m.firstFocus==='#content'&&m.drawer&&m.closed&&m.oneLiner==="This project checks what the Bible's oldest manuscripts actually say — and grades every popular claim about them against that record."?'PASS':'FAIL',measured:m,evidence:[shot],logs}
 });
 result.controls.push(pos);
 const neg=await pageRun(390,async(page,logs)=>{await go(page,fixture);const m=await overflow(page);return {id:'CTRL-NEG-OVERFLOW',outcome:m.scrollWidth>m.width+1?'DETECTED':'FAIL',measured:m,evidence:[await screenshot(page,'CTRL-NEG-OVERFLOW',390,'negative')],logs}});
 result.controls.push(neg);
 const response=await fetch(origin+'/__control_no_such_page__.html',{redirect:'manual'});
 const missing={id:'CTRL-NEG-404',outcome:response.status===404?'DETECTED':'FAIL',status:response.status,treated_as_page:false};
 result.controls.push(missing);
 save('controls.json',result.controls);
 return pos.outcome==='PASS'&&neg.outcome==='DETECTED'&&missing.outcome==='DETECTED'
}
const adapters={
 ...remainingAdapters({pageRun,go,screenshot,save,check,pages,originOf:()=>origin,deadline:()=>Date.now()-start>23*60*1000,root}),
 ...buildAdapters({pageRun,go,screenshot,save,check,pages,originOf:()=>origin,deadline:()=>Date.now()-start>23*60*1000}),
 'TEST-S9-OVERFLOW':async(item)=>{
  const assertions=[],measurements=[];
  for(const width of item.viewports_css_px)for(const rel of pages){
   if(Date.now()-start>23*60*1000)throw Error('partial time budget');
   await pageRun(width,async(page,logs)=>{await go(page,rel);const m=await overflow(page);const ok=m.scrollWidth<=m.width+1;const evidence=ok?[]:[await screenshot(page,item.id,width,rel.replaceAll('/','_'))];measurements.push({page:rel,viewport:width,...m,logs});assertions.push(check(item.pass_criteria[0],ok,{page:rel,viewport:width,scrollWidth:m.scrollWidth,innerWidth:m.width},evidence))})
  } save('measurements/'+item.id+'.json',measurements);return assertions
 },
 'TEST-S9-AXE':async(item)=>{
  const assertions=[];
  for(const width of item.viewports_css_px)for(const rel of pages){
   if(Date.now()-start>23*60*1000)throw Error('partial time budget');
   await pageRun(width,async(page,logs)=>{await go(page,rel);await page.evaluate(axe.source);const m=await page.evaluate(async()=>await globalThis.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));const f='axe/'+item.id+'__'+width+'__'+rel.replaceAll('/','_')+'.json';save(f,{result:m,logs});const bad=m.violations.filter(x=>['critical','serious'].includes(x.impact));assertions.push(check(item.pass_criteria[0],bad.length===0,{page:rel,viewport:width,violations:m.violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.length})),incomplete:m.incomplete.map(x=>({id:x.id,nodes:x.nodes.length}))},[f]))})
  }return assertions
 }
};
let valid=false,infra=null;
try{
 if(result.toolchain.node!=='24.22.1'||result.toolchain.playwright!=='1.57.0'||result.toolchain.axe_core!=='4.10.3')throw Error('toolchain pin mismatch');
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,chromiumSandbox:true});result.toolchain.chromium=browser.version();
 valid=await controls();
 if(!valid)throw Error('control gate failed');
 for(const item of reg.items){
  let row;
  if(!item.executable_in_runner)row=pending(item,item.not_executable_reason);
  else if(!adapters[item.id])row=pending(item,'Skeleton: full criterion adapter not implemented; no browser verdict');
  else if(Date.now()-start>23*60*1000)row=pending(item,'Wall-clock checkpoint cutoff');
  else try{const assertions=await adapters[item.id](item);if(!assertions.length)throw Error('empty assertions');row={...pending(item,''),outcome:assertions.every(a=>a.outcome==='PASS')?'PASS':'FAIL',assertions,adapter_status:provisionalAdapterIds.has(item.id)?'PROVISIONAL_UNVALIDATED':'IMPLEMENTED_UNVALIDATED'};delete row.reason}
  catch(e){row=pending(item,'Incomplete adapter execution: '+String(e))}
  result.items.push(row);history.push({id:item.id,completed_utc:utc(),outcome:row.outcome});save('results.partial.json',{pack:result.pack,snapshot:snap,items:result.items,history})
 }
}catch(e){infra=String(e)}
finally{
 if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));
 const seen=new Set(result.items.map(x=>x.id));for(const item of reg.items)if(!seen.has(item.id))result.items.push(pending(item,item.not_executable_reason||infra||'Not executed'));
 const counts=Object.fromEntries(['PASS','FAIL','NOT_EXECUTED'].map(k=>[k,result.items.filter(i=>i.outcome===k).length]));
 result.run.finished_utc=utc();result.summary={items_total:29,executed:counts.PASS+counts.FAIL,pass:counts.PASS,fail:counts.FAIL,not_executed:counts.NOT_EXECUTED,run_valid:valid,complete:valid&&counts.NOT_EXECUTED===4&&provisionalAdapterIds.size===0,infra_error:infra,adapter_coverage:Object.keys(adapters),provisional_adapter_ids:[...provisionalAdapterIds]};
 save('results.json',result);save('results.partial.json',{pack:result.pack,snapshot:snap,items:result.items,history});
 if(!result.summary.complete||counts.FAIL||infra)process.exitCode=1;
}
