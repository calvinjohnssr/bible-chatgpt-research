// Provisional operationalizations of the immutable Round 6 register.
// No results from these adapters are evidence until actually executed.
export function buildAdapters({pageRun,go,screenshot,save,check,pages,originOf,deadline}){
 const rect=async(p,selector)=>p.locator(selector).first().evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}});
 const checked=p=>p.locator('#bp-menu').isChecked();
 const menu=p=>p.locator('label.menubtn[for="bp-menu"]');
 const close=p=>p.locator('label.drawer-close[for="bp-menu"]');
 const waitState=async(p,want)=>{await p.waitForFunction(x=>document.querySelector('#bp-menu')?.checked===x,want,{timeout:2000}).catch(()=>{});await p.waitForFunction(x=>{const d=document.querySelector('.drawer');if(!d)return false;const r=d.getBoundingClientRect();return x?(r.left>=-1&&r.right<=innerWidth+1):(r.right<=1||r.left>=innerWidth-1||getComputedStyle(d).visibility==='hidden')},want,{timeout:2000}).catch(()=>{});return await state(p)};
 const state=p=>p.evaluate(()=>{const d=document.querySelector('.drawer'),b=document.querySelector('#bp-menu'),r=d?.getBoundingClientRect(),m=document.querySelector('main')?.getBoundingClientRect(),h=document.querySelector('main h1,main h2,main h3')?.getBoundingClientRect();return {checked:b?.checked??null,drawer:r?{left:r.left,right:r.right,width:r.width,top:r.top,bottom:r.bottom}:null,hidden:!!r&&(r.right<=1||r.left>=innerWidth-1||getComputedStyle(d).visibility==='hidden'),onCanvas:!!r&&r.left>=-1&&r.right<=innerWidth+1&&getComputedStyle(d).visibility!=='hidden',main:m?{left:m.left,width:m.width,top:m.top}:null,firstHeadingTop:h?.top??null,height:innerHeight,scrollY,position:d?getComputedStyle(d).position:null,active:document.activeElement?.outerHTML.slice(0,180),activeInDrawer:!!document.activeElement?.closest('.drawer'),activeMenu:document.activeElement===b||document.activeElement===document.querySelector('label.menubtn')}});
 const open=async p=>{await menu(p).click();return waitState(p,true)};
 const focusStyle=p=>p.evaluate(()=>{const b=document.querySelector('#bp-menu'),m=document.querySelector('.menubtn'),s=getComputedStyle(m);return {active:document.activeElement?.outerHTML.slice(0,180),isMenu:document.activeElement===b||document.activeElement===m,outline:s.outlineStyle,outlineWidth:parseFloat(s.outlineWidth),shadow:s.boxShadow}});
 const fkey=async p=>{const order=[];for(let n=1;n<=6;n++){await p.keyboard.press('Tab');const f=await focusStyle(p);order.push(f);if(f.isMenu)break}return order};
 const allTarget=item=>Array.isArray(item.target_pages)?item.target_pages:pages;
 const slug=s=>s.replace(/[^A-Za-z0-9_.-]/g,'_');
 async function test(item,fn,opts={}){
  const assertions=[],measurements=[];
  for(const width of item.viewports_css_px||[1440])for(const rel of allTarget(item)){
   if(deadline())throw Error('partial time budget');
   await pageRun(width,async(p,logs)=>{
    await go(p,rel);let m=await fn(p,width,rel);
    const evidence=[...(m.evidence||[]),await screenshot(p,item.id,width,slug(rel)+'__final')];
    for(let j=0;j<m.checks.length;j++){const x=m.checks[j];assertions.push(check(x[0],x[1],{page:rel,width,...(x[2]||{})},evidence))}
    if(item.id==='TEST-D56')assertions.push(check(item.pass_criteria[3],logs.length===0,{page:rel,width,logs}));
    measurements.push({page:rel,width,observed:m.observed,logs});
   },opts)
  }
  save('measurements/'+item.id+'.json',measurements);return assertions;
 }
 const result=(checks,observed)=>({checks,observed});
 const sameMain=(a,b)=>a?.main&&b?.main&&Math.abs(a.main.left-b.main.left)<=1&&Math.abs(a.main.width-b.main.width)<=1;
 const closed=s=>s.checked===false&&s.hidden;
 const visible=s=>s.checked===true&&s.onCanvas;
 const pagePath=p=>new URL(p.url()).pathname.slice(1);
 return {
 'TEST-SIDEBAR-01':item=>test(item,async(p,w)=>{
  const a=await state(p),b=await open(p);await close(p).click();const c=await waitState(p,false);
  return result([[item.pass_criteria[0],closed(a),a],[item.pass_criteria[1],sameMain(a,b)&&sameMain(a,c)&&(w!==390||a.firstHeadingTop!==null&&a.firstHeadingTop>=0&&a.firstHeadingTop<a.height),{a,b,c}]],{a,b,c})
 }),
 'TEST-SIDEBAR-02':item=>test(item,async p=>{
  const s=await open(p),group=await p.locator('.drawer details summary').first().isVisible();
  return result([[item.pass_criteria[0],s.checked===true,s],[item.pass_criteria[1],visible(s)&&group&&s.drawer.top>=-1&&s.drawer.bottom<=s.height+1,{s,group}]],{s,group})
 }),
 'TEST-SIDEBAR-03':item=>test(item,async p=>{
  const a=await state(p);await open(p);await close(p).click();const b=await waitState(p,false);await open(p);
  // The register explicitly requires the Menu toggle as a distinct close path.
  // An obstructed Menu is measured as a failure, not bypassed with force-click.
  let toggleError=null;try{await menu(p).click({timeout:1800})}catch(e){toggleError=String(e)}
  const c=await waitState(p,false);
  return result([[item.pass_criteria[0],closed(b)&&closed(c)&&!toggleError,{b,c,toggleError}],[item.pass_criteria[1],sameMain(a,b)&&sameMain(a,c)&&a.scrollY===b.scrollY&&a.scrollY===c.scrollY,{a,b,c}]],{a,b,c,toggleError})
 }),
 'TEST-SIDEBAR-04':item=>test(item,async(p,w,rel)=>{
  const opened=await open(p),shot=await screenshot(p,item.id,w,slug(rel)+'__nojs-open'),g=p.locator('.drawer details').filter({has:p.locator('summary').filter({hasText:/^Biblical Studies$/})}).first();
  await g.locator('summary').click();const expanded=await g.evaluate(e=>e.open);const link=g.locator('a[href]').filter({hasText:'Document Library'}).first();
  const dest=await link.evaluate(e=>new URL(e.href).pathname);await link.click();await p.waitForLoadState('domcontentloaded');
  const navigated=new URL(p.url()).pathname===dest;const again=await open(p);await close(p).click();const shut=await waitState(p,false);
  return {...result([[item.pass_criteria[0],visible(opened)&&expanded&&navigated&&visible(again)&&closed(shut),{opened,expanded,navigated,again,shut,dest}]],{rel,opened,expanded,navigated,again,shut}),evidence:[shot]}
 },{javaScriptEnabled:false}),
 'TEST-SIDEBAR-05':item=>test(item,async p=>{
  const before=await focusStyle(p),order=await fkey(p),f=order.at(-1),first=order[0]?.active?.includes('skip-link'),found=!!f?.isMenu;
  const focusShot=await screenshot(p,item.id,1440,'menu-focus');if(found)await p.keyboard.press('Space');const s=await state(p);
  const indicator=found&&((f.outline!=='none'&&f.outlineWidth>0&&(f.outline!==before.outline||f.outlineWidth!==before.outlineWidth))||(f.shadow!=='none'&&f.shadow!==before.shadow));
  return {...result([[item.pass_criteria[0],first&&found&&order.length<=6,{order}],[item.pass_criteria[1],indicator,{before,f}],[item.pass_criteria[2],s.checked===true,{s}]],{order,s}),evidence:[focusShot]}
 }),
 'TEST-SIDEBAR-06':item=>test(item,async p=>{const a=await open(p);await p.keyboard.press('Escape');const b=await waitState(p,false);return result([[item.pass_criteria[0],visible(a)&&closed(b),{a,b}]],{a,b})}),
 'TEST-SIDEBAR-07':item=>test(item,async p=>{
  const order=await fkey(p);if(order.at(-1)?.isMenu)await p.keyboard.press('Space');const a=await waitState(p,true);
  await p.keyboard.press('Escape');const b=await waitState(p,false);
  return result([[item.pass_criteria[0],visible(a)&&a.activeInDrawer&&closed(b)&&b.activeMenu,{order,a,b}]],{order,a,b})
 }),
 'TEST-SIDEBAR-08':item=>test(item,async p=>{
  await open(p);const groups=p.locator('.drawer .dgroup');const before=await groups.evaluateAll(es=>es.map(e=>({tag:e.tagName,open:e.open})));
  const g=groups.filter({has:p.locator('summary').filter({hasText:/^Biblical Studies$/})}).first();await g.locator('summary').click();
  const expandedShot=await screenshot(p,item.id,390,'expanded-group');const link=g.locator('a[href]').filter({hasText:'Document Library'}).first(),shown=await link.isVisible(),expanded=await g.evaluate(e=>e.open),dest=await link.evaluate(e=>new URL(e.href).pathname);
  await link.click();await p.waitForLoadState('domcontentloaded');const landed=new URL(p.url()).pathname;
  return {...result([[item.pass_criteria[0],before.length>0&&before.every(x=>x.tag==='DETAILS'&&!x.open),{before}],[item.pass_criteria[1],expanded&&shown&&landed===dest,{expanded,shown,dest,landed}]],{before,landed}),evidence:[expandedShot]}
 }),
 'TEST-SIDEBAR-09':item=>test(item,async(p,w,rel)=>{
  await open(p);const links=await p.locator('.drawer a[aria-current="page"]').evaluateAll(es=>es.map(e=>({href:e.href,path:new URL(e.href).pathname})));
  return result([[item.pass_criteria[0],links.length===1&&links[0].path==='/'+rel,{links,expected:'/'+rel}]],{links})
 }),
 'TEST-SIDEBAR-10':item=>test(item,async p=>{
  await open(p);const measures=await p.locator('.menubtn,.drawer-close,.drawer summary').evaluateAll(es=>es.map(e=>({text:e.textContent.trim(),height:e.getBoundingClientRect().height})));
  const scroll=await p.evaluate(()=>{const d=document.querySelector('.drawer'),last=d.querySelector('details:last-of-type summary'),before=scrollY;d.scrollTop=d.scrollHeight;const r=last?.getBoundingClientRect(),dr=d.getBoundingClientRect();return {before,after:scrollY,drawerTop:d.scrollTop,scrollHeight:d.scrollHeight,clientHeight:d.clientHeight,lastVisible:!!r&&r.top>=dr.top-1&&r.bottom<=dr.bottom+1}});
  const links=await p.locator('.drawer a[href]').evaluateAll(es=>es.map(e=>new URL(e.href).pathname.slice(1))),missing=pages.filter(x=>!links.includes(x)&&x!=='404.html');
  // The error document is a server response, not a navigation destination.
  return result([[item.pass_criteria[0],measures.length>0&&measures.every(x=>x.height>=44),{measures}],[item.pass_criteria[1],scroll.before===scroll.after&&scroll.lastVisible,scroll],[item.pass_criteria[2],missing.length===0,{links,missing,excluded:['404.html (error document)']}]],{measures,scroll,links,missing})
 }),
 'TEST-S9-NAV':item=>test(item,async(p,w,rel)=>{
  const data=await p.evaluate(()=>({links:[...document.querySelectorAll('a[href]')].map(e=>({href:e.href,local:new URL(e.href).origin===location.origin})),quick:[...document.querySelectorAll('.topbar .quick a')].map(e=>({text:e.textContent.trim(),href:e.href}))}));
  const distinct=[...new Set(data.links.filter(x=>x.local).map(x=>x.href))],bad=[];
  for(const href of distinct){const u=new URL(href);u.hash='';try{const resp=await p.request.get(u.href,{maxRedirects:0,timeout:5000});if(resp.status()!==200)bad.push({href,status:resp.status()});await resp.dispose()}catch(e){bad.push({href,error:String(e)})}}
  const names=['Home','Book of Giants','Studies','Search','Progress'];
  const quickOK=names.every(n=>data.quick.some(x=>x.text===n&&!bad.some(b=>b.href===x.href)));
  return result([[item.pass_criteria[0],bad.length===0,{links:distinct.length,bad}],[item.pass_criteria[1],quickOK,{quick:data.quick}]],{rel,bad,quick:data.quick})
 }),
 'TEST-D56':item=>test(item,async(p,w)=>{
  const m=await p.evaluate(()=>{const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};const top=document.querySelectorAll('.topbar'),main=document.querySelector('main'),cards=[...document.querySelectorAll('.fcard')],giants=cards.find(x=>x.querySelector('a[href="giants.html"]')),latest=cards.filter(x=>x.querySelector('a[href^="studies/"]')).sort((a,b)=>b.querySelector('a').getAttribute('href').localeCompare(a.querySelector('a').getAttribute('href')))[0];const p=giants?.querySelector('h3+p'),range=document.createRange();if(p)range.selectNodeContents(p);const first=range.getClientRects()[0];return {topbars:top.length,topBefore:!!(top[0]&&main&&(top[0].compareDocumentPosition(main)&Node.DOCUMENT_POSITION_FOLLOWING)),line:R(document.querySelector('.fd-line')),giants:R(giants?.querySelector('h3')),giantsFirstLine:first?{top:first.top,bottom:first.bottom}:null,latest:R(latest?.querySelector('h3')),height:innerHeight,width:innerWidth,scrollWidth:document.documentElement.scrollWidth}});
  const inside=x=>x&&x.top>=0&&x.bottom<=m.height,phone=[320,375,390].includes(w);
  // Logs are checked explicitly by the wrapper below, not inferred from page load.
  const shots=[390,1440].includes(w)?[await screenshot(p,item.id,w,'full-page',true)]:[];
  return {...result([[item.pass_criteria[0],m.topbars===1&&m.topBefore&&inside(m.line),m],[item.pass_criteria[1],!phone||inside(m.giants)&&inside(m.giantsFirstLine)&&m.latest&&m.latest.top<m.height,m],[item.pass_criteria[2],m.scrollWidth<=m.width+1,m]],m),evidence:shots}
 }),
 'TEST-D57-B':item=>test(item,async(p,w,rel)=>{
  const m=await p.evaluate(()=>{const d={};for(const e of document.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]'))d[e.getAttribute('property')||e.name]=e.content;return {meta:d,canonical:document.querySelector('link[rel="canonical"]')?.href||null}});
  const keys=['og:title','og:description','og:image','og:url','twitter:card'];let image=null,canonical=false;
  try{const u=new URL(m.meta['og:image']);const canonicalURL=new URL(m.canonical),ogURL=new URL(m.meta['og:url']);const expected=rel==='index.html'?'/':'/'+rel.replace(/\.html$/,'');canonical=canonicalURL.origin==='https://bible-project-ahh.pages.dev'&&ogURL.href===canonicalURL.href&&(canonicalURL.pathname===expected||canonicalURL.pathname===('/'+rel));
   if(u.origin==='https://bible-project-ahh.pages.dev'&&u.pathname==='/og-image.png'){
    const local=originOf()+u.pathname;image=await p.evaluate(async url=>{const resp=await fetch(url);const i=new Image();i.src=url;await i.decode();return {status:resp.status,w:i.naturalWidth,h:i.naturalHeight}},local)
   }
  }catch(e){image={error:String(e)}}
  return result([[item.pass_criteria[0],keys.every(k=>typeof m.meta[k]==='string'&&m.meta[k].trim())&&Object.values(m.meta).every(x=>x.trim()),{...m}],[item.pass_criteria[1],image?.status===200&&image.w===1200&&image.h===630,{image}],['Register step 3: og:url present and canonical matches the published page path',canonical,{canonical,rel,urls:[m.canonical,m.meta['og:url']]}]],{m,image})
 })
 };
}
