// Provisional browser adapters for the remaining register identities.
// These operationalizations are not verified results and require review.
import fs from 'node:fs';
import path from 'node:path';
import {H,packIdentity} from './common.mjs';
import {recentOrderEvidence} from './recent-order.mjs';
export function remainingAdapters({pageRun,go,screenshot,save,check,pages,originOf,deadline,root}){
 const slug=s=>s.replace(/[^A-Za-z0-9_.-]/g,'_');
 const torah='studies/014-torah-five-books-witnesses.html';
 const firstJohn='evidence/1john5-explorer.html';
 const mark='evidence/mark16-explorer.html';
 const current=p=>new URL(p.url()).pathname.replace(/^\//,'');
 const out=(criterion,ok,measured)=>({criterion,ok:!!ok,measured});
 const collect=async(item,targets,fn,opts={})=>{
  const assertions=[],measurements=[];
  for(const width of item.viewports_css_px||[1440])for(const rel of targets){
   if(deadline())throw Error('partial time budget');
   await pageRun(width,async(p,logs)=>{
    await go(p,rel);
    const rows=await fn(p,width,rel,logs);
    const shot=await screenshot(p,item.id,width,slug(rel)+'__final');
    measurements.push({page:rel,width,rows,logs});
    for(const x of rows)assertions.push(check(x.criterion,x.ok,{page:rel,width,...x.measured},[shot]));
   },opts);
  }
  save('measurements/'+item.id+'.json',measurements);return assertions;
 };
 // Playwright activates a rendered anchor. No direct destination URL or hidden drawer shortcut.
 const visibleLink=async(p,target)=>{
  const links=p.locator('main a[href], .topbar a[href]');
  for(let i=0;i<await links.count();i++){
   const a=links.nth(i);
   if(!await a.isVisible())continue;
   // URL objects do not serialize reliably across the browser boundary; get pathname explicitly.
   const match=await a.evaluate((e,t)=>new URL(e.href).origin===location.origin&&new URL(e.href).pathname.replace(/^\//,'')===t,target);
   if(match)return a;
  }
  return null;
 };
 const reach=async(p,target,via=[])=>{
  let count=0,visited=['index.html'],error=null;
  let a=await visibleLink(p,target);
  if(!a)for(const v of via){const b=await visibleLink(p,v);if(b){await b.click();await p.waitForLoadState('networkidle');count++;visited.push(current(p));a=await visibleLink(p,target);break}}
  if(a){await a.click();await p.waitForLoadState('networkidle');count++;visited.push(current(p))}else error='No rendered link found within the tested route';
  return {reached:current(p)===target&&count>0&&count<=2,count,visited,error};
 };
 const journal=(item,fn)=>collect(item,['index.html'],fn);
 const routeCheck=(item,r)=>out(item.pass_criteria[0],r.reached,r);
 const errors=(item,logs)=>out(item.pass_criteria[2],!logs.some(x=>x.type==='console'||x.type==='pageerror'),{logs});
 return {
 'TEST-D58-T1':item=>journal(item,async(p,w,rel,logs)=>{
  const r=await reach(p,'giants.html');let m={};
  if(r.reached)m=await p.evaluate(()=>{
   const hs=[...document.querySelectorAll('h1,h2')].map(e=>e.innerText);
   const statement=document.querySelector('main .pending');const text=statement?.innerText||'';
   const walker=statement&&document.createTreeWalker(statement,NodeFilter.SHOW_TEXT);let phrase=null,n;
   while(walker&&(n=walker.nextNode())){if(/not yet built/i.test(n.textContent)){const rg=document.createRange();rg.selectNodeContents(n);const rect=rg.getBoundingClientRect();phrase={top:rect.top,bottom:rect.bottom};break}}
   const links=[...document.querySelectorAll('main a[href]')].filter(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}).map(e=>({text:e.innerText,href:e.getAttribute('href')}));
   return {headings:hs,statement:text,phrase,viewport:innerHeight,firstScreenLinks:links};
  });
  const heading=m.headings?.some(x=>/book of giants/i.test(x)),pending=/reading edition/i.test(m.statement||'')&&/not yet built/i.test(m.statement||'');
  const first=m.phrase&&m.phrase.top>=0&&m.phrase.bottom<=m.viewport;
  const linked=m.firstScreenLinks?.some(x=>/reading edition|read.*giants/i.test(x.text));
  return [routeCheck(item,r),out(item.pass_criteria[1],heading&&pending&&(w!==390||first||linked),m),errors(item,logs)];
 }),
 'TEST-D58-T2':item=>journal(item,async(p,w,rel,logs)=>{
  const r=await reach(p,torah,['docs.html']);let m={};
  if(r.reached)m=await p.evaluate(()=>({title:document.querySelector('main h1')?.innerText||'',claims:[...document.querySelectorAll('main table [data-claim^="S014-"]')].map(e=>e.getAttribute('data-claim'))}));
  return [routeCheck(item,r),out(item.pass_criteria[1],/Torah|Five Books/i.test(m.title||'')&&m.claims?.length>0,m),errors(item,logs)];
 }),
 'TEST-D58-T3':item=>journal(item,async(p)=>{
  const r=await reach(p,torah,['docs.html']);let m={anchor:false};
  if(r.reached){
   const anchor=p.locator('main a[href="#4-2-the-aleppo-codex-and-its-lost-torah"]').first();
   if(await anchor.count()&&await anchor.isVisible()){await anchor.click();m.anchor=new URL(p.url()).hash==='#4-2-the-aleppo-codex-and-its-lost-torah'}
   const section=await p.evaluate(()=>{const h=document.getElementById('4-2-the-aleppo-codex-and-its-lost-torah');let text='',labels=[];for(let e=h?.nextElementSibling;e&&!/^H[1-3]$/.test(e.tagName);e=e.nextElementSibling){text+=' '+e.innerText;labels.push(...[...e.querySelectorAll('strong')].map(x=>x.innerText))}return {heading:h?.innerText||'',text,labels}});
   m={...m,...section};
  }
  const labels=m.labels||[],txt=m.text||'';
  const cats=[/Missing leaves/i,/Recovered physical fragments/i,/Historical photographic evidence/i,/Modern scholarly reconstruction/i].map(re=>labels.some(x=>re.test(x)));
  return [out(item.pass_criteria[0],r.reached&&m.anchor,{...r,anchor:m.anchor,heading:m.heading}),out(item.pass_criteria[1],cats.every(Boolean)&&/294\s+of\s+its\s+estimated\s+487/i.test(txt)&&/295\s+surviving\s+of\s+491/i.test(txt),{categories:cats,text:txt,labels})];
 }),
 'TEST-D58-T4':item=>journal(item,async(p)=>{
  const r=await reach(p,firstJohn);let m={};
  if(r.reached){
   m=await p.evaluate(()=>({witnesses:[...document.querySelectorAll('main table tbody tr')].map(x=>x.innerText),claims:[...document.querySelectorAll('main [data-claim][data-verdict]')].map(x=>({id:x.getAttribute('data-claim'),verdict:x.getAttribute('data-verdict'),text:x.innerText})),controls:[...document.querySelectorAll('main button,main summary,main input,main select,[role="button"]')].filter(e=>e.closest('main')&&e.getClientRects().length).map(e=>({tag:e.tagName,text:e.innerText||e.getAttribute('aria-label')||'',type:e.getAttribute('type')}))}));
   const controls=p.locator('main button:visible, main summary:visible, main input:visible, main select:visible, main [role="button"]:visible');
   const n=await controls.count();let changed=false,control=null,error=null;
   if(n){const c=controls.first();control=await c.evaluate(e=>({tag:e.tagName,text:e.innerText,outer:e.outerHTML.slice(0,300)}));const before=await p.locator('main').innerText();try{if(control.tag==='SELECT'){const opts=await c.locator('option').count();if(opts>1)await c.selectOption({index:1})}else await c.click();const after=await p.locator('main').innerText();changed=before!==after}catch(e){error=String(e)}}
   m={...m,changed,control,error};
  }
  const named=m.witnesses?.some(x=>/Codex Sinaiticus/.test(x))&&m.witnesses?.some(x=>/Codex Vaticanus/.test(x));
  return [routeCheck(item,r),out(item.pass_criteria[1],named&&m.claims?.length>0&&m.changed,m)];
 }),
 'TEST-D58-T5':async(item)=>{
  if(packIdentity.generation!==2)throw Error('T5 requires pack generation 2');
  const bytes=fs.readFileSync(path.join(root,'recent.json'));
  let selection;
  try{selection=recentOrderEvidence(JSON.parse(bytes))}
  catch(error){save('measurements/'+item.id+'__selection.json',{pack_generation:2,source_path:'recent.json',source_sha256:H(bytes),status:'REJECTED',reason:String(error)});throw error}
  const newest=selection.winner.entry;
  save('measurements/'+item.id+'__selection.json',{pack_generation:2,source_sha256:H(bytes),...selection});
  return journal(item,async(p,width)=>{
   const first=p.locator('main .wn-entry h3 a').first();
   const home=await first.innerText().catch(()=>null),homeHref=await first.getAttribute('href').catch(()=>null);
   const homeShot=await screenshot(p,item.id,width,'home-whats-new');
   const route=await reach(p,'progress.html');let progress=null,provenance=null,status=null;
   if(route.reached){const a=p.locator('main .wn-entry h3 a').first();progress=await a.innerText().catch(()=>null);provenance=await a.getAttribute('href').catch(()=>null);if(provenance){const u=new URL(provenance,p.url());if(u.origin===originOf()){const r=await p.request.get(u.href,{maxRedirects:0});status=r.status();await r.dispose()}}}
   const sameLink=href=>{try{return new URL(href,originOf()+'/index.html').href===new URL(newest.link,originOf()+'/index.html').href}catch{return false}};
   return [out(item.pass_criteria[0],home===newest.title&&sameLink(homeHref),{home,home_href:homeHref,newest,home_screenshot:homeShot,pack_generation:2}),out(item.pass_criteria[1],route.reached&&progress===newest.title&&sameLink(provenance)&&status===200,{route,progress,provenance,status,newest,pack_generation:2})];
  });
 },
 'TEST-S9-READ':item=>collect(item,item.target_pages,async(p,w,rel)=>{
  const m=await p.evaluate(()=>{
   const main=document.querySelector('main'),body=document.querySelector('.art-body'),paragraph=body?.querySelector(':scope > p')||main?.querySelector('.fd-line')||main?.querySelector('p');
   const width=e=>{if(!e)return null;const s=getComputedStyle(e);return e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)};
   if(!paragraph)return {present:false};
   const s=getComputedStyle(paragraph),r=parseFloat(getComputedStyle(document.documentElement).fontSize);
   return {present:true,selector:body?'.art-body > p':'main first reading paragraph (homepage surrogate)',fontPx:parseFloat(s.fontSize),lineHeightPx:parseFloat(s.lineHeight),ratio:parseFloat(s.lineHeight)/parseFloat(s.fontSize),measure:width(paragraph),column:width(body||paragraph.parentElement),rootPx:r};
  });
  const ok=m.present&&m.fontPx>=16.7&&m.ratio>=1.7&&(w===1440?m.measure<=40*m.rootPx+1:Math.abs(m.measure-m.column)<=1);
  return [out(item.pass_criteria[0],ok,m)];
 }),
 'TEST-S9-IMG':item=>collect(item,item.target_pages,async(p,w)=>{
  const images=p.locator('main img');
  for(let i=0;i<await images.count();i++){const im=images.nth(i);await im.scrollIntoViewIfNeeded().catch(()=>{});await im.evaluate(e=>e.decode().catch(()=>{})).catch(()=>{})}
  const m=await p.evaluate(()=>{
   const column=e=>{const c=e.closest('.art-body')||e.closest('main');if(!c)return null;const s=getComputedStyle(c);return c.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)};
   const svgs=[...document.querySelectorAll('main svg')].map(e=>{const r=e.getBoundingClientRect();const sizes=[...e.querySelectorAll('text,tspan')].map(t=>{const s=t.getScreenCTM();return parseFloat(getComputedStyle(t).fontSize)*(s?Math.hypot(s.c,s.d):0)});return {width:r.width,column:column(e),smallest:sizes.length?Math.min(...sizes):null,hasEquivalent:!!(e.getAttribute('aria-label')||e.querySelector('desc')?.textContent.trim()||e.closest('figure')?.querySelector('figcaption')?.innerText.trim())}});
   const imgs=[...document.querySelectorAll('main img')].map(e=>{const r=e.getBoundingClientRect(),f=e.closest('figure')||e.parentElement,s=getComputedStyle(f),available=f.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight);return {src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0,width:r.width,available,right:r.right,viewport:innerWidth,caption:e.closest('figure')?.querySelector('figcaption')?.innerText||'',layerTags:[...document.querySelectorAll('main .layer-tag')].map(x=>x.innerText),alt:e.alt}});
   return {svgs,imgs};
  });
  return [out(item.pass_criteria[0],m.svgs.every(x=>w!==320||Math.abs(x.width-x.column)<=1&&x.smallest!==null&&x.smallest>=12.5),{svgs:m.svgs,applicable:m.svgs.length>0}),out(item.pass_criteria[1],m.imgs.every(x=>x.loaded&&Math.abs(x.width-x.available)<=1&&x.right<=x.viewport+1&&(x.caption.trim()||x.layerTags.length>0)),{images:m.imgs,applicable:m.imgs.length>0}),out(item.pass_criteria[2],m.svgs.every(x=>x.hasEquivalent),{svgs:m.svgs,applicable:m.svgs.length>0})];
 }),
 'TEST-S9-KBD':item=>collect(item,item.target_pages,async(p)=>{
  const sample=()=>p.evaluate(()=>{
   const e=document.activeElement,menu=e?.id==='bp-menu',visual=menu?document.querySelector('.menubtn'):e;if(!visual)return {present:false};
   const r=visual.getBoundingClientRect(),s=getComputedStyle(visual),drawer=e?.closest('.drawer'),closed=!document.querySelector('#bp-menu')?.checked;
   const visible=r.width>0&&r.height>0&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight&&s.visibility!=='hidden'&&s.display!=='none';
   return {tag:e?.tagName,id:e?.id,href:e?.getAttribute('href'),text:e?.innerText?.slice(0,80),signature:e?.outerHTML.slice(0,180),visible,hiddenDrawer:!!drawer&&closed,outline:s.outlineStyle,outlinePx:parseFloat(s.outlineWidth),shadow:s.boxShadow,focusVisible:!!visual.matches(':focus-visible')||!!menu};
  });
  await p.keyboard.press('Tab');const first=await sample();await p.keyboard.press('Enter');const landed=await p.evaluate(()=>document.activeElement?.id==='content'&&document.activeElement?.tagName==='MAIN');
  const order=[];for(let i=0;i<25;i++){await p.keyboard.press('Tab');order.push(await sample())}
  const actionable=order.filter(x=>x.tag&&x.tag!=='BODY'&&x.tag!=='HTML');
  const focusOK=x=>x.visible&&((x.outline!=='none'&&x.outlinePx>0)||x.shadow&&x.shadow!=='none');
  const signatures=new Set(actionable.map(x=>x.signature));
  return [out(item.pass_criteria[0],first.href==='#content'&&first.visible&&landed,{first,landed}),out(item.pass_criteria[1],actionable.length>0&&signatures.size>1&&actionable.every(x=>x.visible&&!x.hiddenDrawer),{order,distinct:signatures.size}),out(item.pass_criteria[2],focusOK(first)&&actionable.every(focusOK),{order})];
 }),
 'TEST-S9-RM':async(item)=>{
  const observations=[];
  for(const mode of ['reduce','no-preference']){
   if(deadline())throw Error('partial time budget');
   await pageRun(390,async(p,logs)=>{
    await go(p,'index.html');
    const sample=()=>p.evaluate(()=>{const d=document.querySelector('.drawer'),r=d.getBoundingClientRect(),s=getComputedStyle(d);return {left:r.left,right:r.right,duration:s.transitionDuration,delay:s.transitionDelay,checked:document.querySelector('#bp-menu')?.checked,mainText:document.querySelector('main')?.innerText.length}});
    const before=await sample();await p.locator('label.menubtn[for="bp-menu"]').click();const immediately=await sample();await p.waitForTimeout(400);const open=await sample();const shot=await screenshot(p,item.id,390,mode+'__open');await p.locator('label.drawer-close[for="bp-menu"]').click();await p.waitForTimeout(400);const closed=await sample();observations.push({mode,before,immediately,open,closed,shot,logs});
   },{reducedMotion:mode});
  }
  const a=observations[0];const zero=x=>x.split(',').every(v=>parseFloat(v)===0);const usable=observations.every(x=>x.before.mainText>0&&x.open.checked===true&&x.open.left>=-1&&x.open.right<=391&&x.closed.checked===false&&(x.closed.left>=389||x.closed.right<=1)&&x.closed.mainText===x.before.mainText);
  save('measurements/'+item.id+'.json',observations);return [check(item.pass_criteria[0],zero(a.immediately.duration)&&zero(a.immediately.delay)||Math.abs(a.immediately.left-a.open.left)<=1,observations,observations.map(x=>x.shot)),check(item.pass_criteria[1],usable,observations,observations.map(x=>x.shot))];
 },
 'TEST-S9-NOJS':item=>collect(item,pages,async(p,w,rel)=>{
  const m=await p.evaluate(()=>{const main=document.querySelector('main');return {textLength:main?.innerText.trim().length||0,headings:[...main?.querySelectorAll('h1,h2,h3')||[]].map(e=>e.innerText),claims:main?.querySelectorAll('table [data-claim][data-verdict]').length||0,layers:[...main?.querySelectorAll('.layer-tag')||[]].map(e=>e.innerText),whatsNew:main?.querySelectorAll('.wn-entry').length||0,staticSearch:!!main?.querySelector('input,form'),links:main?.querySelectorAll('a[href]').length||0}});
  let ok=m.textLength>0,scope='static primary content baseline (provisional; requires page-specific review)';
  if(rel.startsWith('studies/')){ok=ok&&m.claims>0;scope='claim table'}
  else if(rel.startsWith('evidence/')&&!rel.includes('explorer')){ok=ok&&m.layers.length===10;scope='ten D-17 evidence layers'}
  else if(rel.includes('explorer')){ok=ok&&m.layers.length>=4&&m.claims>0;scope='D-21 explorer layers and claim/verdict pairs, not D-17 ten-layer pages'}
  else if(rel==='index.html'){ok=ok&&m.whatsNew>0;scope='What is new entries'}
  else if(rel==='search.html'){ok=ok&&m.headings.length>0;scope='static content only; interactive search excluded'}
  return [out(item.pass_criteria[0],ok,{...m,scope})];
 },{javaScriptEnabled:false})
 };
}
